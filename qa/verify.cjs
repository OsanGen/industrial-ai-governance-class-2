// Usage: node qa/verify.cjs (--local|EXTRACTED_HANDOFF) EVIDENCE_DIRECTORY [chromium|webkit]
// Playwright is a development dependency of this check only.
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {pathToFileURL} = require("node:url");
const playwright = require("playwright");
const verifyFactory = require("./factory-demo.cjs");
const lessonExpectations = require("./lesson-source.cjs");

const [source, evidence, engine = "chromium"] = process.argv.slice(2);
if (!source || !evidence) throw Error("Pass --local or a handoff directory, followed by a separate output directory.");
const root = path.resolve(__dirname, "..");
const entry = pathToFileURL(path.join(root, "index.html")).href;
const errors = [];
const report = {engine, entry: "index.html", screens: [], interactionChecks: [], errors};
const saveRenders = process.env.RENDER === "1";
fs.mkdirSync(evidence, {recursive: true});
function check(condition, message) { if (!condition) errors.push(message); }
function behavioral(condition, label) {
  report.interactionChecks.push({check: label, pass: Boolean(condition)});
  check(condition, label);
}
function hash(bytes) { return createHash("sha256").update(bytes).digest("hex"); }

// Run inside the browser. Range measurements cover glyphs rather than just CSS boxes.
function inspectLayout({id, expected, compact}) {
  const slide = document.getElementById(id);
  const area = slide.getBoundingClientRect();
  const scale = compact ? 1 : area.width / 1280;
  const problems = [];
  const rows = [];
  const fail = text => problems.push(text);
  const box = r => ({x: (r.left - area.left) / scale, y: (r.top - area.top) / scale,
    r: (r.right - area.left) / scale, b: (r.bottom - area.top) / scale});
  const rects = range => [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0).map(box);
  for (const item of expected) {
    const el = document.getElementById(item.element_id);
    if (!el || el.closest(".slide") !== slide) { fail("missing " + item.element_id); continue; }
    const short = item.element_id.slice(id.length + 2);
    if (el.textContent !== item.text) fail("copy mismatch " + short);
    const css = getComputedStyle(el);
    if (!css.fontFamily.startsWith(item.font_family)) fail("font family " + short);
    if (!compact && parseFloat(css.fontSize) !== item.font_size) fail("font size " + short);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const lines = [];
    let node;
    while ((node = walker.nextNode())) {
      const rng = document.createRange();
      rng.selectNodeContents(node);
      lines.push(...rects(rng));
      for (const word of node.textContent.matchAll(/[A-Za-z]{3,}/g)) {
        rng.setStart(node, word.index);
        rng.setEnd(node, word.index + word[0].length);
        if (rects(rng).length > 1) fail("split word “" + word[0] + "” in " + short);
      }
    }
    if (!lines.length || css.visibility === "hidden" || css.opacity === "0") fail("invisible " + short);
    const cell = el.closest("th, td");
    const within = cell ? box(cell.getBoundingClientRect()) : box(el.getBoundingClientRect());
    for (const line of lines) {
      if (line.x < within.x - 1 || line.r > within.r + 1) fail("text crosses its box " + short);
      if (cell && (line.y < within.y - 1 || line.b > within.b + 1)) fail("text crosses table cell " + short);
      if (!compact && (line.x < 75.8 || line.y < 42.2 || line.r > 1204.2 || line.b > 677.8)) fail("safe margin " + short);
      if (compact && (line.x < -1 || line.r > area.width + 1)) fail("mobile overflow " + short);
    }
    rows.push({short, lines});
  }
  for (let i = 0; i < rows.length; i++) {
    for (const other of rows.slice(i + 1)) {
      const touches = rows[i].lines.some(a => other.lines.some(b =>
        Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1));
      if (touches) fail("overlap " + rows[i].short + " / " + other.short);
    }
  }
  for (const img of slide.querySelectorAll("img")) {
    if (!img.complete || img.naturalWidth !== Number(img.getAttribute("width")) || img.naturalHeight !== Number(img.getAttribute("height"))) fail("missing scene " + img.id);
    if (getComputedStyle(img).objectFit !== "contain") fail("image containment " + img.id);
    const art = box(img.getBoundingClientRect());
    if (!compact && (art.x < 75.8 || art.y < 42.2 || art.r > 1204.2 || art.b > 677.8)) fail("illustration safe margin");
    for (const row of rows) if (row.lines.some(a => Math.min(a.r, art.r) - Math.max(a.x, art.x) > 1 &&
      Math.min(a.b, art.b) - Math.max(a.y, art.y) > 1)) fail("text intersects illustration " + row.short);
  }
  if (slide.querySelectorAll(".copy").length !== expected.length) fail("extra or missing text nodes");
  if (document.documentElement.scrollWidth > innerWidth + 1) fail("page overflows horizontally");
  return {id, textCount: rows.length, problems: [...new Set(problems)]};
}

async function main() {
  const browser = await playwright[engine].launch();
  report.browserVersion = browser.version();
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  page.on("pageerror", e => errors.push("Browser error: " + e.message));
  page.on("requestfailed", r => errors.push("Failed request: " + r.url().split("/").pop()));
  page.on("request", r => { if (/^https?:/.test(r.url())) errors.push("External request " + r.url()); });
  const activeId = () => page.locator(".slide:visible").getAttribute("id");
  const jump = async id => {
    await page.evaluate(id => { location.hash = id; }, id);
    await page.locator("#" + id).waitFor({state: "visible"});
    await page.locator("#" + id).evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  };
  const focusHeading = () => page.locator(".slide:visible h1").focus();
  const emphasized = () => page.locator(".slide:visible .emphasis").evaluateAll(nodes => nodes.map(n => n.id).sort());
  const shot = async (name, locator = page) => {
    if (saveRenders) await locator.screenshot({path: path.join(evidence, name + ".png"), animations: "disabled"});
  };
  try {
    const {screens, panels: expectedPanels, assets, player} = await lessonExpectations(page, root, source);
    const ids = screens.map(screen => screen.slide_id);
    const textCount = screens.reduce((count, screen) => count + screen.text_elements.length, 0);
    const factory = JSON.parse(fs.readFileSync(path.join(root, "factory-case.json"), "utf8"));
    await page.goto(entry);
    await page.evaluate(() => document.fonts.ready);
    behavioral(await activeId() === ids[0], "Launch opens the first carryover screen");
    check(JSON.stringify(await page.locator(".slide").evaluateAll(a => a.map(el => el.id))) === JSON.stringify(ids), "Screen order");
    report.fonts = await page.evaluate(() => [...document.fonts].map(f => [f.family, f.status]));
    check(report.fonts.length === 2 && report.fonts.every(f => f[1] === "loaded"), "Embedded fonts did not load");
    if (engine === "chromium") {
      const session = await page.context().newCDPSession(page);
      await session.send("DOM.enable"); await session.send("CSS.enable");
      const {root: doc} = await session.send("DOM.getDocument");
      report.renderedFonts = [];
      for (const [selector, family] of [[".heading", "Sora"], [".group p", "Inter"]]) {
        const {nodeId} = await session.send("DOM.querySelector", {nodeId: doc.nodeId, selector});
        const {fonts} = await session.send("CSS.getPlatformFontsForNode", {nodeId});
        report.renderedFonts.push(...fonts);
        check(fonts.some(f => f.familyName.includes(family) && f.isCustomFont && f.glyphCount > 0), family + " glyph rendering");
      }
    }
    for (const asset of assets) {
      check(hash(fs.readFileSync(path.join(root, "assets", asset.path))) === asset.sha256, "Illustration hash " + asset.path);
    }
    await page.keyboard.press("f");
    await page.locator("html.presenting").waitFor();
    behavioral(await page.locator("#next").isVisible() && await page.locator("#previous").isVisible() &&
      await page.locator(".controls").evaluate(el => getComputedStyle(el).opacity === "1"), "Fullscreen keeps both navigation controls visible");
    const frame = await page.locator("#deck").boundingBox();
    check(Math.abs(frame.width - 1280) < 1 && Math.abs(frame.height - 720) < 1, "Native presentation extent");
    for (const [index, screen] of screens.entries()) {
      const id = screen.slide_id;
      await jump(id);
      const item = await page.evaluate(inspectLayout, {id, expected: screen.text_elements, compact: false});
      item.view = "1280x720";
      report.screens.push(item);
      await shot("desktop-" + id, page.locator("#" + id));
      const checkCues = async () => {
        for (const cue of screen.animation.cues) {
          await page.keyboard.press("c");
          const targets = await emphasized();
          check(JSON.stringify(targets) === JSON.stringify([...cue.target_ids].sort()), id + " cue " + cue.order);
          const style = await page.locator("#" + cue.target_ids[0]).evaluate(el => {
            const s = getComputedStyle(el, "::after");
            return [s.transitionDuration, s.transitionTimingFunction, s.borderTopWidth, s.borderTopColor];
          });
          check(style.join(" ") === "0.18s ease-out 2px rgb(36, 37, 42)", id + " cue styling");
          check(await page.locator("#" + id + " .copy:visible").count() === screen.text_elements.length, id + " cue hides text");
        }
        await page.keyboard.press("c");
        check((await emphasized()).length === 0, id + " complete static state");
        await page.keyboard.press("r");
        check(JSON.stringify(await emphasized()) === JSON.stringify([...screen.animation.cues[0].target_ids].sort()), id + " replay");
        await page.keyboard.press("Escape");
      };
      await checkCues();
      // Escape can also release native fullscreen in some hosts. Re-enter for consistent 1:1 renders.
      if (!(await page.locator("html").evaluate(el => el.classList.contains("presenting")))) {
        await page.keyboard.press("f");
      }
      await page.keyboard.press("d");
      const figure = page.locator("#figure svg");
      await figure.waitFor();
      const panel = expectedPanels[index];
      const absent = await figure.evaluate((svg, expected) => expected.filter(id => !svg.querySelector("#" + id)),
        [...panel.native_elements, ...panel.raster_references].map(e => e.element_id));
      check(!absent.length, "Missing diagram objects " + id + ": " + absent.join(", "));
      check(await figure.locator("text").count() > 0, "Missing editable diagram labels " + id);
      const figureChecks = await figure.evaluate(svg => {
        const issues = [];
        const labels = [...svg.querySelectorAll("text")];
        const toLocal = svg.getScreenCTM().inverse();
        const boxes = labels.map(el => {
          const b = el.getBBox(), t = toLocal.multiply(el.getScreenCTM());
          const p = new DOMPoint(b.x, b.y).matrixTransform(t);
          const q = new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(t);
          return {text: el.textContent, l: p.x, t: p.y, r: q.x, b: q.y};
        });
        for (const [index, a] of boxes.entries()) {
          if (a.l < 76 || a.r > 1204 || a.t < 42 || a.b > 678) issues.push("Diagram safe margin: " + a.text);
          for (const b of boxes.slice(index + 1)) {
            if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2)
              issues.push("Diagram labels overlap: " + a.text + " / " + b.text);
          }
        }
        const label = labels[0], saved = label.textContent, width = label.getComputedTextLength();
        label.textContent = "X";
        if (label.getComputedTextLength() === width) issues.push("SVG label cannot be edited");
        label.textContent = saved;
        const rect = svg.querySelector("rect"), original = rect.getAttribute("width");
        rect.setAttribute("width", "62");
        if (rect.getBBox().width !== 62) issues.push("SVG shape cannot be edited");
        rect.setAttribute("width", original);
        return issues;
      });
      for (const issue of figureChecks) errors.push(id + " " + issue);
      await shot("diagram-" + id, figure);
      await page.keyboard.press("Escape");
    }
    report.cuesChecked = screens.reduce((sum, s) => sum + s.animation.cues.length, 0);
    if (await page.locator("html.presenting").count()) await page.keyboard.press("f");
    await page.setViewportSize({width: 960, height: 600});
    for (const screen of screens) {
      const id = screen.slide_id; await jump(id);
      const item = await page.evaluate(inspectLayout, {id, expected: screen.text_elements, compact: false});
      item.view = "960x600"; report.screens.push(item);
      await shot("laptop-" + id);
    }
    await page.setViewportSize({width: 390, height: 844});
    for (const screen of screens) {
      const id = screen.slide_id; await jump(id);
      const item = await page.evaluate(inspectLayout, {id, expected: screen.text_elements, compact: true});
      item.view = "390x844"; report.screens.push(item);
      await shot("phone-" + id);
      await page.locator("#workspace").evaluate(el => { el.scrollTop = el.scrollHeight; });
      const footerInView = await page.locator("#" + id + " .source").evaluate(el =>
        el.getBoundingClientRect().bottom <= document.getElementById("workspace").getBoundingClientRect().bottom + 1);
      check(footerInView, "Unreachable source note on phone " + id);
    }

    await page.setViewportSize({width: 1280, height: 800});
    await page.emulateMedia({reducedMotion: "reduce"});
    for (const screen of screens) {
      await jump(screen.slide_id);
      for (const cue of screen.animation.cues) {
        await page.keyboard.press("c");
        const reduced = await page.locator("#" + cue.target_ids[0]).evaluate(el => {
          const s = getComputedStyle(el, "::after"); return [s.transitionDuration, s.opacity];
        });
        check(reduced.join(" ") === "0s 1", screen.slide_id + " reduced cue " + cue.order);
      }
    }
    await page.keyboard.press("Home"); await page.keyboard.press("ArrowRight");
    await page.keyboard.press("c"); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowRight");
    behavioral(await activeId() === ids[1] && !(await emphasized()).length, "Backward and forward navigation restore static copy");
    await verifyFactory({page, browser, entry, root, factory, player, ids, behavioral, shot});

    // A new tab/session, with controlled browser time, tests the actual activity clock.
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(entry + "#SLD-L02-16"); await page.reload();
    await page.clock.install({time: new Date("2026-12-08T17:00:00Z")});
    await page.keyboard.press("ArrowRight");
    behavioral(await activeId() === "SLD-L02-17" && await page.locator("#remaining").innerText() === "30:00", "Role assignment begins the 30-minute activity");
    await page.locator("#previous").click(); await page.locator("#previous").click();
    await page.locator("#" + factory.steps.at(-1).id + ":visible").waitFor();
    await page.clock.fastForward(60000);
    await page.locator("#next").click(); await page.locator("#next").click();
    behavioral(await activeId() === "SLD-L02-17" && await page.locator("#remaining").innerText() === "29:00", "A minute spent in the demo counts toward the existing activity deadline");
    await page.clock.fastForward(120000); await page.keyboard.press("ArrowRight");
    behavioral(await activeId() === "SLD-L02-18" && await page.locator("#remaining").innerText() === "27:00", "Slide 18 continues the remaining 27 minutes");
    await page.clock.fastForward(60000); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowRight");
    behavioral(await page.locator("#remaining").innerText() === "26:00", "Returning to roles does not reset the clock");
    await page.reload();
    behavioral(await page.locator("#remaining").innerText() === "26:00", "Reload retains the running activity");
    await page.clock.fastForward(26 * 60000);
    behavioral(await page.locator("#remaining").innerText() === "0:00" && await activeId() === "SLD-L02-18", "Timer expiry leaves the activity on screen");
    await page.locator("#next").click();
    behavioral(await activeId() === "SLD-L02-06", "Closing returns to the assignment on slide 6");
    await focusHeading(); await page.keyboard.press("Tab");
    behavioral(await page.evaluate(() => {
      const e = document.activeElement; return e.matches("button, select") && e.matches(":focus-visible") &&
        (getComputedStyle(e).outlineStyle !== "none" || e.closest(".picker")?.matches(":focus-within"));
    }), "Keyboard focus is visible on the controls");
    await page.emulateMedia({media: "print"});
    behavioral(await page.locator(".slide:visible").count() === ids.length && await page.locator(".factory-static:visible").count() === factory.steps.length,
      `Print view includes all ${ids.length} teaching slides and ${factory.steps.length} worked demo screens`);

    const staticPage = await browser.newPage({javaScriptEnabled: false, viewport: {width: 1280, height: 720}});
    await staticPage.goto(entry);
    behavioral(await staticPage.locator(".slide:visible").count() === ids.length && await staticPage.locator(".factory-static:visible").count() === factory.steps.length &&
      await staticPage.locator(".copy:visible").count() === textCount, `Script-free reading includes all ${textCount} teaching texts and all ${factory.steps.length} demo screens in order`);
    await staticPage.goto(entry + "#SLD-L02-15");
    const staticNav = staticPage.locator(".reading-nav:visible");
    for (let i = 0; i <= factory.steps.length; i++) await staticNav.getByRole("link", {name: "Next"}).click();
    await staticNav.getByRole("link", {name: "Previous"}).click();
    behavioral(staticPage.url().endsWith("#" + factory.steps.at(-1).id), "Plain HTML Next and Previous also traverse the complete demo with all scripts disabled");
    await staticPage.goto(entry + "#SLD-L02-18");
    await staticNav.getByRole("link", {name: "Next"}).click();
    await staticNav.getByRole("link", {name: "Previous"}).click();
    behavioral(staticPage.url().endsWith("#SLD-L02-18"), "The script-free closing reminder also returns to slide 18");
    await staticPage.close();
  } catch (error) {
    errors.push(error.stack || error.message);
  } finally {
    await browser.close();
    for (const s of report.screens) for (const problem of s.problems) errors.push(s.view + " " + s.id + " " + problem);
    report.status = errors.length ? "FAIL" : "PASS";
    fs.writeFileSync(path.join(evidence, "results-" + engine + ".json"), JSON.stringify(report, null, 2) + "\n");
    console.log(JSON.stringify({status: report.status, engine, views: report.screens.length,
      cues: report.cuesChecked, errors: errors.length, firstErrors: errors.slice(0, 45)}, null, 2));
    if (errors.length) process.exitCode = 1;
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
