// Run with node qa/check-notes.cjs PRESENTATION_URL [chromium|webkit]
"use strict";
const playwright = require("playwright");
const [base, engine = "chromium"] = process.argv.slice(2);
let stage = "checking public URL";

function check(value) {
  if (!value) throw Error(stage);
}

async function run() {
  const url = new URL(base);
  check(!url.hash && !url.username && !url.password && !url.searchParams.has("access"));
  const browser = await playwright[engine].launch();
  try {
    const context = await browser.newContext({viewport: {width: 1366, height: 820}, reducedMotion: "reduce"});
    context.setDefaultTimeout(15000);
    const forbidden = [];
    context.on("request", request => {
      const target = new URL(request.url());
      if (/\.enc$/i.test(target.pathname) || target.searchParams.has("access")) forbidden.push(target.pathname);
    });
    const deck = await context.newPage();
    stage = "opening a fresh public presentation";
    await deck.goto(base);
    const order = await deck.evaluate(() =>
      [...document.querySelectorAll("#deck > article"), ...document.querySelectorAll("#deck .closing-anchor")].map(el => el.id));
    check(order.length === 53 && new Set(order).size === 53);

    async function openNotes() {
      const [viewer] = await Promise.all([
        deck.waitForEvent("popup"),
        deck.getByRole("link", {name: "Speaker Notes", exact: true}).click()
      ]);
      await viewer.waitForLoadState("domcontentloaded");
      const address = new URL(viewer.url());
      check(!address.hash && !address.searchParams.has("access"));
      return viewer;
    }

    stage = "opening Speaker Notes";
    let notes = await openNotes();
    const scripts = await notes.evaluate(() => JSON.parse(document.getElementById("speaker-scripts").textContent));
    check(Array.isArray(scripts) && scripts.length === 53);
    check(scripts.every((script,i) => script.navigation_key === order[i] && script.say.trim()));
    check(scripts[15].say !== scripts[51].say && scripts[16].say !== scripts[52].say);

    async function verify(n) {
      check((await deck.locator("#position-count").textContent()).trim() === n + " / 53");
      await notes.waitForFunction(page =>
        document.getElementById("page-num")?.textContent === "Page " + page + " / 53" &&
        document.getElementById("sync-state")?.textContent.startsWith("Synced"), n, {polling: 50});
      check(await notes.locator("#say").isVisible());
      check(await notes.locator("#say").textContent() === scripts[n-1].say);
      check(!forbidden.length);
    }

    await verify(1);
    for (let i = 2; i <= 53; i++) {
      stage = "Next to " + i;
      await deck.locator("#next").click();
      await verify(i);
    }
    check(await deck.locator("#next").isDisabled());
    stage = "refreshing the notes at 53";
    await notes.reload();
    await verify(53);
    stage = "refreshing the deck at 53";
    await deck.reload();
    await verify(53);
    for (let i = 52; i >= 1; i--) {
      stage = "Previous to " + i;
      await deck.locator("#previous").click();
      await verify(i);
      if (i === 52 || i === 11) {
        stage = "reopening notes at " + i;
        await notes.close();
        notes = await openNotes();
        await verify(i);
      }
    }
    check(await deck.locator("#previous").isDisabled() && !forbidden.length);
    console.log(engine + " PASS public notes, 53 stops both directions, reload, reopen, no encrypted requests");
  } finally {
    await browser.close();
  }
}
run().catch(() => {
  console.error(engine + " FAIL " + stage);
  process.exitCode = 1;
});
