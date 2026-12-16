// node qa/check-notes.cjs BASE_URL KEY_FILE private/slide_notes.json [chromium|webkit]
"use strict";

// Playwright debug output and raw failures can contain the instructor URL.
delete process.env.DEBUG;
delete process.env.PWDEBUG;
const {readFileSync} = require("node:fs");
const playwright = require("playwright");
const [base, keyFile, scriptsFile, engine = "chromium"] = process.argv.slice(2);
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
    stage = "opening notes with one click";
    let notes = await openNotes(deck);

    async function verify(n) {
      check((await deck.locator("#position-count").textContent()).trim() === n + " / 53");
      check((n === 1 && !new URL(deck.url()).hash) || new URL(deck.url()).hash === "#" + order[n - 1]);
      await notes.waitForFunction(page =>
        document.querySelector("#page-num")?.textContent === "Page " + page + " / 53" &&
        document.querySelector("#sync-state")?.textContent === "Synced to presentation", n, {polling: 50});
      check(!leaked && !notes.url().toLowerCase().includes(key));
      check(await notes.evaluate(() => scrollY === 0 && !localStorage.getItem("spc.class2.notes.browserAccess")));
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

    async function checkPublic(context) {
      context.setDefaultTimeout(15000);
      const publicDeck = await context.newPage();
      await publicDeck.goto(base);
      const cues = await openNotes(publicDeck);
      for (let n = 1; n <= 2; n++) {
        if (n === 2) await publicDeck.locator("#next").click();
        await cues.waitForFunction(page =>
          document.querySelector("#page-num")?.textContent === "Page " + page + " / 53" &&
          document.querySelector("#sync-state")?.textContent === "Synced · slide cues", n, {polling: 50});
        const cue = await cues.locator("#say").textContent();
        check(cue.trim() && !bodies.has(cue));
      }
      await verify(1);
    }
    stage = "checking independent public tab in instructor browser";
    await checkPublic(instructor);
    stage = "checking public access in a separate context";
    await checkPublic(await browser.newContext(options));
    check(!leaked);
  } finally {
    await browser.close();
  }
}

run().then(() => console.log("PASS 53 stops both ways, 43 scripts, 10 original positions, reload, reopen and public isolation"))
  .catch(() => {
    console.error("FAIL " + stage);
    process.exitCode = 1;
  });
