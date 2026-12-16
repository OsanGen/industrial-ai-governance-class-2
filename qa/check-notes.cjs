// node qa/check-notes.cjs BASE_URL KEY_FILE private/slide_notes.json [chromium|webkit]
"use strict";

// Playwright debug output and raw failures can contain the instructor URL.
delete process.env.DEBUG;
delete process.env.PWDEBUG;
const {readFileSync} = require("node:fs");
const playwright = require("playwright");
const [base, keyFile, scriptsFile, engine = "chromium", mode = "merge"] = process.argv.slice(2);
let stage = "checking inputs";
function check(ok) { if (!ok) throw Error(stage); }

async function openNotes(deck) {
  const before = deck.context().pages().length;
  const [notes] = await Promise.all([
    deck.waitForEvent("popup"),
    deck.getByRole("link", {name: "Speaker Notes", exact: true}).click()
  ]);
  check(deck.context().pages().length === before + 1);
  return notes;
}

async function run() {
  const url = new URL(base);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const live = url.origin === "https://osangen.github.io" &&
    /^\/industrial-ai-governance-class-2\/(index\.html)?$/.test(url.pathname);
  check((live || (local && /^https?:$/.test(url.protocol))) && !url.hash && !url.username && !url.password);
  const bytes = readFileSync(keyFile);
  const key = bytes.length === 32 ? bytes.toString("hex") : bytes.toString().trim().toLowerCase();
  check(/^[0-9a-f]{64}$/.test(key));
  const {pages} = JSON.parse(readFileSync(scriptsFile, "utf8"));
  const scripts = new Map(pages.map(p => [p.page, p]));
  const bodies = new Set(pages.map(p => p.say));
  check(pages.length === 43 && scripts.size === 43 && bodies.size === 43);
  for (let n = 1; n <= 53; n++) {
    const original = (n >= 39 && n <= 43) || (n >= 47 && n <= 51);
    check(original ? !scripts.has(n) : !!scripts.get(n)?.say.trim());
  }

  stage = "starting browser";
  const browser = await playwright[engine].launch();
  const options = {viewport: {width: 1280, height: 800}, reducedMotion: "reduce"};
  try {
    const instructor = await browser.newContext(options);
    instructor.setDefaultTimeout(15000);
    let leaked = false;
    instructor.on("request", r => {
      if ([r.url().split("#")[0], r.headers().referer || ""].some(s => s.toLowerCase().includes(key))) leaked = true;
    });
    stage = "opening instructor presentation";
    const deck = await instructor.newPage();
    await deck.goto(base + "#present-" + key);
    check(!deck.url().toLowerCase().includes(key));
    check(!(await deck.locator("#spc-speaker-notes-button").getAttribute("href")).includes(key));
    check(await deck.evaluate(() => !localStorage.getItem("spc.class2.notes.browserAccess")));
    const order = await deck.evaluate(() =>
      [...document.querySelectorAll("#deck > article"), ...document.querySelectorAll("#deck .closing-anchor")].map(el => el.id));
    check(order.length === 53 && order.slice(-2).join() === "closing-assignment,closing-assignment-2");
    for (const p of pages) check(order[p.page - 1] === p.navigation_key);
    // Literal overlap is a tripwire. Review the new reasoning on each screen separately.
    const surfaces = await deck.evaluate(() =>
      [...document.querySelectorAll("#deck > article"), ...document.querySelectorAll("#deck .closing-anchor")]
        .map(el => el.closest("article").textContent));
    const words = s => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    for (const {page, say} of pages) {
      stage = "checking repetition and completeness on screen " + page;
      const speech=words(say);
      const slide=" "+words(surfaces[page-1]).join(" ")+" ";
      const repeats=new Set();
      for (let i=0;i+4<=speech.length;i++) {
        if (slide.includes(" "+speech.slice(i,i+4).join(" ")+" ")) {
          for (let j=0;j<4;j++) repeats.add(i+j);
        }
      }
      check(speech.length>=80 && say.includes("\n\n") && repeats.size/speech.length<=.2);
    }
    stage = "opening notes with one click";
    let notes = await openNotes(deck);

    async function verify(n) {
      const preview = mode === "preview";
      const expected = preview ? (scripts.has(n) ? "Synced to presentation · preview" : "Outside slide scripts") : "Synced to presentation";
      check((await deck.locator("#position-count").textContent()).trim() === n + " / 53");
      check((n === 1 && !new URL(deck.url()).hash) || new URL(deck.url()).hash === "#" + order[n - 1]);
      await notes.waitForFunction(([page,status]) =>
        document.querySelector("#page-num")?.textContent === "Page " + page + " / 53" &&
        document.querySelector("#sync-state")?.textContent === status, [n,expected], {polling: 50});
      check(!leaked && !notes.url().toLowerCase().includes(key));
      check(await notes.evaluate(() => scrollY === 0 && !localStorage.getItem("spc.class2.notes.browserAccess")));
      if (preview && !scripts.has(n)) {
        check(await notes.locator("#read-box").isHidden() && !(await notes.locator("#say").textContent()));
        return;
      }
      check(await notes.locator("#say").isVisible());
      const say = await notes.locator("#say").textContent();
      if (scripts.has(n)) {
        check(say === scripts.get(n).say);
        check(await notes.locator("#page-title:visible, #say-head:visible, #notes-navigation:visible, main section:not(#read-box):visible, main details:visible").count() === 0);
      } else {
        check(say.trim() && !bodies.has(say) && await notes.locator("#page-title").isVisible());
      }
    }

    await verify(1);
    for (let n = 2; n <= 53; n++) {
      stage = "Next to " + n;
      await deck.locator("#next").click();
      await verify(n);
    }
    check(await deck.locator("#next").isDisabled());
    stage = "reloading notes on 53";
    await notes.reload();
    await verify(53);
    stage = "reloading presentation on 53";
    await deck.reload();
    await verify(53);
    for (let n = 52; n >= 1; n--) {
      stage = "Previous to " + n;
      await deck.locator("#previous").click();
      await verify(n);
      if (n === 52) {
        stage = "reopening notes on 52";
        await notes.close();
        notes = await openNotes(deck);
        await verify(n);
      }
    }
    check(await deck.locator("#previous").isDisabled());

    const backup = Buffer.from(pages.map(p => "## " + String(p.page).padStart(2,"0") + "\n\n" + p.say).join("\n\n") + "\n");
    async function blocked(p) {
      await p.waitForFunction(() => document.getElementById("sync-state")?.textContent === "Script unavailable");
      check(await p.locator("#recovery").isVisible());
      check((await p.locator("#say").textContent()) === "" && await p.locator("#read-box").isHidden());
      const onScreen = await p.locator("body").innerText();
      check(!/slide cues/i.test(onScreen) && ![...bodies].some(s=>onScreen.includes(s)));
    }
    async function checkPublic(context, restore) {
      context.setDefaultTimeout(15000);
      const publicDeck = await context.newPage();
      await publicDeck.goto(base);
      const reader = await openNotes(publicDeck);
      await blocked(reader);
      for (let i=1; i<11; i++) await publicDeck.locator("#next").click();
      await blocked(reader);
      await verify(1);
      if (restore) {
        stage = "rejecting incomplete file and recovering on the four-word regression screen";
        await reader.locator("#backup").setInputFiles({name:"short.md", mimeType:"text/markdown", buffer:Buffer.from("## 11\n\nThe record keeps growing.\n")});
        await reader.waitForFunction(()=>document.getElementById("page-message").textContent.includes("unedited"));
        await blocked(reader);
        const requests = [];
        reader.on("request",req=>requests.push(req.url()));
        await reader.locator("#backup").setInputFiles({name:"private.md", mimeType:"text/markdown", buffer:backup});
        async function checkRestored(n) {
          await reader.waitForFunction(data=>
            document.getElementById("sync-state").textContent==="Synced to presentation · local copy" &&
            document.getElementById("page-num").textContent==="Page "+data[0]+" / 53" &&
            document.getElementById("say").textContent === data[1], [n,scripts.get(n).say]);
        }
        await checkRestored(11);
        await publicDeck.locator("#next").click();await checkRestored(12);
        await publicDeck.locator("#previous").click();await checkRestored(11);
        check(requests.length===0);
        await reader.reload();
        await blocked(reader);
      }
      await reader.close();
      await publicDeck.close();
    }
    stage = "checking independent public tab in instructor browser";
    await checkPublic(instructor, false);
    stage = "checking public access and local recovery in a separate context";
    await checkPublic(await browser.newContext(options), true);

    stage = "verifying that a missing encrypted file blocks instead of showing slide text";
    const offline = await browser.newContext(options);
    offline.setDefaultTimeout(15000);
    const interrupted = await offline.newPage();
    await interrupted.goto(base + "#present-" + key);
    const pattern = /\/speaker-notes\.enc(?:\?|$)/;
    await offline.route(pattern, route=>route.fulfill({status:404, body:""}));
    const interruptedNotes = await openNotes(interrupted);
    await blocked(interruptedNotes);
    await offline.unroute(pattern);
    await interruptedNotes.locator("#retry").click();
    await interruptedNotes.waitForFunction(script=>document.getElementById("say").textContent===script,scripts.get(1).say);
    await offline.close();

    stage = "wrong instructor key";
    const bad = await browser.newContext(options);
    bad.setDefaultTimeout(15000);
    const wrong = await bad.newPage();
    await wrong.goto(base + "#present-" + require("node:crypto").randomBytes(32).toString("hex"));
    await blocked(await openNotes(wrong));
    await bad.close();
    check(!leaked);
  } finally {
    await browser.close();
  }
}

run().then(() => console.log("PASS V5 "+mode+" · 53 stops both ways, 43 scripts, reload, reopen, public isolation, missing file, wrong key and local recovery"))
  .catch(() => {
    console.error("FAIL " + stage);
    process.exitCode = 1;
  });
