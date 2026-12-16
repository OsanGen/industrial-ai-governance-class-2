// Run from the deck root: node qa/living.cjs [chromium|webkit] [published URL]
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const playwright = require("playwright");
const [engine = "chromium", url = pathToFileURL("index.html").href] = process.argv.slice(2);
const entry = new URL(url);
entry.hash = "";

async function main() {
  const browser = await playwright[engine].launch();
  const page = await browser.newPage({viewport: {width: 1280, height: 720}, reducedMotion: "no-preference"});
  try {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    await page.goto(entry.href);
    const stops = await page.evaluate(() => [
      ...Array.from(document.querySelectorAll("#deck > article"), el => el.id),
      ...JSON.parse(document.getElementById("deck-config").textContent).closingPages
    ]);
    assert.equal(stops.length, 53);
    const films = page.locator("video.living-film");

    async function checkStop(i) {
      const id = stops[i];
      await page.waitForFunction(({id, label}) => !document.getElementById(id).hidden &&
        document.getElementById("position-count").textContent === label, {id, label: (i + 1) + " / 53"});
      assert.equal(await page.locator("#deck > article:visible").count(), 1, id);
      if (i < 2) return assert.equal(await films.count(), 0, id);
      const times = await page.waitForFunction(id => {
        const videos = [...document.querySelectorAll("video.living-film")];
        if (videos.length && videos.every(v => v.closest("article")?.id === id && v.getClientRects().length &&
          v.readyState >= 2 && v.videoWidth && v.muted && v.loop && !v.paused && !v.seeking)) {
          return videos.map(v => v.currentTime);
        }
      }, id);
      await page.waitForFunction(start => start.every((t, j) => {
        const v = document.querySelectorAll("video.living-film")[j];
        return v && !v.paused && Math.abs(v.currentTime - t) > 0.05;
      }), times);
      await times.dispose();
      if (id.startsWith("VDM-")) {
        const fit = await page.locator("#" + id).evaluate(el => {
          const end = el.querySelector(".case-diagram ul") || el.querySelector(".factory-slot");
          return end.getBoundingClientRect().bottom <= document.querySelector(".controls").getBoundingClientRect().top;
        });
        assert.ok(fit, id + " worked example must fit above the Next button");
      }
      if (id === "VDM-L02-S01") assert.equal(await page.locator(".observation-list li:visible").count(), 4);
      if (id === "VDM-L02-S03") {
        assert.deepEqual(await page.locator(".camera-paths strong").allTextContents(), ["Blocked", "Evidence pending"]);
      }
      if (id === "VDM-L02-S05") {
        const rows = page.locator("#factory-panel .factory-matrix tbody tr");
        assert.deepEqual(await rows.locator(".row-source").allTextContents(), Array(5).fill("Worked example"));
        assert.doesNotMatch((await rows.allInnerTexts()).join(" "), /Unclassified|Decision required/);
      }
    }

    // No menu, cue, stream selection or timing input during either pass.
    for (let i = 0; i < stops.length; i++) {
      if (i) await page.click("#next");
      await checkStop(i);
    }
    for (let i = stops.length - 2; i >= 0; i--) {
      await page.click("#previous");
      await checkStop(i);
    }

    await page.selectOption("#jump", "VDM-L02-S03");
    await page.check("#route-cloud");
    await page.waitForSelector('.route-path[data-route="prohibited"] [data-model="lock"] video[data-ready]');
    await page.click(".segmented label:has(#form-minimum)");
    assert.equal(await page.locator(".route-destination video").count(), 0);
    await page.check("#route-cloud");
    await page.waitForSelector('.route-path[data-route="cloud"] [data-model="gate"] video[data-ready]');
    await page.selectOption("#jump", "VDM-L02-S04");
    await checkStop(stops.indexOf("VDM-L02-S04"));
    await page.locator("#retention-days").press("End");
    assert.equal(await page.innerText("#sample-total"), "720");
    assert.equal(await page.locator(".day-bars i.filled").count(), 30);
    for (const paused of [true, false]) {
      if (!await page.isVisible("#living-toggle")) await page.click("#tools summary");
      await page.click("#living-toggle");
      await page.waitForFunction(paused => {
        const videos = [...document.querySelectorAll("video.living-film")];
        return videos.length && videos.every(v => v.paused === paused);
      }, paused);
    }
    await page.emulateMedia({reducedMotion: "reduce"});
    await page.waitForFunction(() => !document.querySelector("video.living-film"));
    await page.click("#next");
    await page.waitForSelector("#VDM-L02-S05:visible");
    assert.equal(await films.count(), 0);
    assert.deepEqual(errors, []);
    console.log(engine, "passed both directions on 53 stops, worked examples, retention, pause and reduced motion.");
  } catch (error) {
    console.error(page.url(), await page.locator("video.living-film").evaluateAll(videos =>
      videos.map(v => [v.currentSrc, v.readyState, v.currentTime, v.paused, v.error?.message])));
    throw error;
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
