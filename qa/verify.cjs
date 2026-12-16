// Usage: node qa/verify.cjs --local EVIDENCE_DIRECTORY [chromium|webkit]
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const {pathToFileURL} = require("node:url");
const playwright = require("playwright");
const expectations = require("./lesson-source.cjs");
const verifyFactory = require("./factory-demo.cjs");

const [source, evidence, engine = "chromium"] = process.argv.slice(2);
if (!source || !evidence) throw Error("Pass --local or an extracted handoff, followed by an evidence directory.");
const root = path.resolve(__dirname, "..");
const entry = pathToFileURL(path.join(root, "index.html")).href;
const errors = [];
const report = {engine, entry:"index.html", screens:[], interactionChecks:[], errors};
const opening = ["welcome", "agenda"];
const render = process.env.RENDER === "1";
fs.mkdirSync(evidence, {recursive:true});
function check(pass, label) { if (!pass) errors.push(label); }
function behavioral(pass, label) { report.interactionChecks.push({check:label, pass:Boolean(pass)}); check(pass,label); }
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

// Measure the painted glyphs, including visual labels, at each supported viewport.
function layoutCheck(id) {
  const slide = document.getElementById(id), bounds = slide.getBoundingClientRect();
  const scale = bounds.width / (matchMedia("(max-width:760px)").matches ? bounds.width : 1280);
  const problems = [];
  const labels = [...slide.querySelectorAll([
    "h1", ".copy", ".story-source", ".story-eyebrow", ".story-art strong", ".story-art li span", ".story-art figcaption",
    ".story-art .scope-stop", ".story-art svg text", ".record-sheet span", ".clock-face > span",
    ".opening-eyebrow", ".opening-subtitle", ".opening-callout", ".agenda-list strong",
    ".agenda-list p", ".agenda-index"
  ].join(", "))];
  const glyphs = [];
  for (const el of labels) {
    const range = document.createRange(); range.selectNodeContents(el);
    const lines = [...range.getClientRects()].filter(r => r.width && r.height);
    if (!lines.length) { problems.push("Invisible text " + (el.id || el.textContent)); continue; }
    for (const line of lines) {
      if (line.left < bounds.left - 1 || line.right > bounds.right + 1 ||
          line.top < bounds.top - 1 || line.bottom > bounds.bottom + 1) problems.push("Clipped " + el.textContent);
    }
    glyphs.push({el, lines});
  }
  for (let i = 0; i < glyphs.length; i++) {
    for (const other of glyphs.slice(i + 1)) {
      const a = glyphs[i];
      if (a.el.contains(other.el) || other.el.contains(a.el)) continue;
      const overlaps = a.lines.some(x => other.lines.some(y => Math.min(x.right,y.right)-Math.max(x.left,y.left)>1 &&
        Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>2));
      if (overlaps) problems.push("Text overlap " + a.el.textContent + " / " + other.el.textContent);
    }
  }
  for (const img of slide.querySelectorAll("img")) {
    const r = img.getBoundingClientRect();
    if (!img.complete || img.naturalWidth !== Number(img.getAttribute("width")) || img.naturalHeight !== Number(img.getAttribute("height"))) problems.push("Missing artwork");
    if (r.left < bounds.left - 1 || r.right > bounds.right + 1 || r.bottom > bounds.bottom + 1) problems.push("Clipped artwork");
    if (getComputedStyle(img).objectFit !== "contain") problems.push("Distorted artwork");
  }
  const work = document.getElementById("workspace");
  if (work.scrollWidth > work.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1) problems.push("Horizontal overflow");
  return {id, width:Math.round(bounds.width), scale, problems:[...new Set(problems)]};
}

async function main() {
  const browser = await playwright[engine].launch();
  report.browserVersion = browser.version();
  const page = await browser.newPage({viewport:{width:1280,height:800},reducedMotion:"reduce"});
  page.setDefaultTimeout(12000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("requestfailed",r=>errors.push("Failed request " + r.url()));
  page.on("request",r=>{if (/^https?:/.test(r.url())) errors.push("External request " + r.url());});
  const shot = async (name, locator=page) => {if(render)await locator.screenshot({path:path.join(evidence,name+".png"),animations:"disabled"});};
  try {
    const expected = await expectations(page,root,source);
    await page.goto(entry);
    await page.evaluate(()=>document.fonts.ready);
    const config = await page.locator("#deck-config").evaluate(el=>JSON.parse(el.textContent));
    const ids = expected.pages.map(p=>p.id);
    const factory = JSON.parse(fs.readFileSync(path.join(root,"factory-case.json"),"utf8"));
    const demoFrom = expected.pages.filter(p=>p.source===expected.player.demoFrom).at(-1).id;
    const slideOrder = [...opening, ...ids];
    const articles = slideOrder.flatMap(id=>id===demoFrom ? [id,...factory.steps.map(step=>step.id)] : [id]);
    const closing = expected.pages.filter(p=>p.source===expected.player.closingTarget).map(p=>p.id);
    const stopCount = articles.length + closing.length;
    behavioral(expected.screens.length===18 && ids.length===44 && factory.steps.length===5 &&
      closing.length===2 && stopCount===53 && config.demoFrom===demoFrom &&
      JSON.stringify(config.closingPages)===JSON.stringify(closing),
      "Two opening pages lead to 44 teaching pages, five factory steps and two closing stops");
    behavioral(ids[0]==="SLD-L02-01" && await page.locator("#deck > article:visible").count()===1 &&
      await page.locator("#welcome").isVisible() && await page.locator("#previous").isDisabled() &&
      await page.locator("#position-count").innerText()==="1 / "+stopCount,
      "Only the cover opens at the bare URL");
    behavioral(JSON.stringify(await page.locator("#deck > article").evaluateAll(els=>els.map(el=>el.id)))===JSON.stringify(articles) &&
      JSON.stringify(await page.locator("#jump option").evaluateAll(els=>els.map(el=>el.value)))===JSON.stringify([...articles,"closing"]),
      "The menu and deck go directly from the opening to Lesson 2");
    await page.locator("#next").click();
    behavioral(await page.locator("#agenda").isVisible() &&
      (await page.locator(".agenda-index").allTextContents()).join(",")==="01,02,03" &&
      await page.locator(".agenda-station:nth-child(2) .opening-machine").isVisible() &&
      !/stop the line|robot.s route/i.test(await page.locator("#agenda").textContent()),
      "The agenda has three stations with the inspection cell in the center");
    await page.locator("#next").click();
    behavioral(await page.locator("#SLD-L02-01").isVisible() &&
      await page.locator("#position-count").innerText()==="3 / 53",
      "The agenda leads directly to the first Lesson 2 slide");
    const sourceTexts = expected.screens.flatMap(s=>s.text_elements);
    const actual = await page.locator(".story-slide .copy").evaluateAll(els=>els.map(el=>({element_id:el.id,text:el.textContent})));
    const actualIds = actual.map(x=>x.element_id);
    behavioral(actual.length === sourceTexts.length && new Set(actualIds).size === actual.length &&
      sourceTexts.every(e=>actual.some(a=>a.element_id===e.element_id && a.text===e.text)),
      "Every original teaching text is present exactly once with its complete wording");
    behavioral(JSON.stringify(await page.locator(".story-slide").evaluateAll(els=>els.map(el=>el.id)))===JSON.stringify(ids),
      "Teaching pages follow the checked-in storyboard order");
    behavioral(expected.screens.every(s=>ids.includes(s.slide_id)), "Every original slide URL opens its first teaching page");
    behavioral(expected.screens.reduce((n,s)=>n+s.animation.cues.length,0)===36, "All 36 Lesson 2 presenter cue definitions are present in the lesson source");
    const fonts=await page.evaluate(()=>[...document.fonts].map(f=>[f.family,f.status]));
    check(fonts.length===2&&fonts.every(f=>f[1]==="loaded"),"Embedded fonts load offline");
    for(const asset of expected.assets)check(hash(fs.readFileSync(path.join(root,"assets",asset.path)))===asset.sha256,"Artwork hash "+asset.path);
    const duplicateIds=await page.evaluate(()=>{
      const ids=[...document.querySelectorAll("[id]")].map(el=>el.id);
      return ids.filter((id,i)=>ids.indexOf(id)!==i);
    });
    behavioral(!duplicateIds.length,"All rendered elements have distinct IDs");
    for(const {width,height,native} of [{width:1280,height:720,native:true},{width:1280,height:800},{width:960,height:600},{width:390,height:844},{width:320,height:640}]) {
      await page.setViewportSize({width,height});
      if(native) {
        await page.keyboard.press("f");
        await page.locator("html.presenting").waitFor();
      }
      for(const id of slideOrder) {
        if(native) await page.evaluate(id=>{location.hash=id;},id);
        else await page.locator("#jump").selectOption(id);
        await page.locator("#"+id+":visible").waitFor();
        const layout=await page.evaluate(layoutCheck,id);
        layout.view=width+"x"+height;
        report.screens.push(layout);
        if(native || width===390)await shot((native?"desktop-":"phone-")+id);
        if(width<761) {
          await page.locator("#workspace").evaluate(el=>{el.scrollTop=el.scrollHeight;});
          const lastContent=opening.includes(id) ? ".opening-stage" : ".story-source";
          check(await page.locator("#"+id+" "+lastContent).evaluate(el=>el.getBoundingClientRect().bottom<=document.getElementById("workspace").getBoundingClientRect().bottom+1), "Unreachable page content "+id);
        }
      }
      if(native) await page.keyboard.press("f");
    }
    await page.setViewportSize({width:1280,height:800});
    let emphasis=0;
    for(const id of ids) {
      await page.locator("#jump").selectOption(id);
      const source=expected.pages.find(p=>p.id===id).source;
      const screenIndex=expected.screens.findIndex(s=>s.slide_id===source);
      const {cues,rendered}=await page.locator("#"+id).evaluate((el,sourceCues)=>{
        const groups=[...el.querySelectorAll("[data-group]")];
        const cues=sourceCues.map(cue=>groups.filter(g=>cue.target_ids.includes(g.dataset.originGroup||g.id)).map(g=>g.id))
          .filter(targets=>targets.length);
        return {cues,rendered:JSON.parse(el.dataset.cues)};
      },expected.screens[screenIndex].animation.cues);
      check(JSON.stringify(cues)===JSON.stringify(rendered),"Rendered cue groups match the source on "+id);
      for(const targetIds of cues) {
        await page.keyboard.press("c");
        const actual=await page.locator("#"+id+" .emphasis").evaluateAll(els=>els.map(el=>el.id).sort());
        check(JSON.stringify(actual)===JSON.stringify([...targetIds].sort()),"Cue "+id);
        emphasis++;
      }
      await page.keyboard.press("Escape");
      check(await page.locator("#"+id+" .emphasis").count()===0,"Clear cues "+id);
      await page.keyboard.press("d");
      const svg=page.locator("#figure svg");
      await svg.waitFor();
      const panel=expected.panels[screenIndex];
      const missing=await svg.evaluate((el,ids)=>ids.filter(id=>!el.querySelector("#"+id)),
        [...panel.native_elements,...panel.raster_references].map(el=>el.element_id));
      check(!missing.length,"Original diagram objects for "+id);
      await page.keyboard.press("Escape");
    }
    report.cuesChecked=emphasis;
    behavioral(emphasis===53,"All 53 page-specific Lesson 2 emphasis steps are checked");
    const factoryPage = await browser.newPage({viewport:{width:1280,height:800},reducedMotion:"reduce"});
    factoryPage.setDefaultTimeout(12000);
    factoryPage.on("pageerror",e=>errors.push(e.message));
    try {
      await factoryPage.goto(entry);
      await verifyFactory({page:factoryPage,browser,entry,root,factory,player:config,ids:slideOrder,behavioral,shot});
    } finally { await factoryPage.close(); }

    const animationPage = await browser.newPage({viewport:{width:1280,height:800},reducedMotion:"no-preference"});
    try {
      await animationPage.addInitScript(() => {
        const native = document.startViewTransition.bind(document);
        window.storyMoves = [];
        document.startViewTransition = update => {
          const from = document.querySelector("#deck > article:not([hidden]) [data-shared]");
          const before = from.getBoundingClientRect();
          const move = {name:getComputedStyle(from).viewTransitionName, before:{x:before.x,y:before.y,width:before.width,height:before.height}};
          window.storyMoves.push(move);
          const transition = native(update);
          transition.ready.then(() => {
            const to = document.querySelector("#deck > article:not([hidden]) [data-shared]");
            const after = to.getBoundingClientRect();
            move.matches = move.name === getComputedStyle(to).viewTransitionName;
            move.changed = ["x","y","width","height"].some(key=>Math.abs(move.before[key]-after[key])>5);
          });
          transition.finished.then(()=>{move.finished=true;});
          return transition;
        };
      });
      await animationPage.goto(entry+"#"+ids[0]);
      const first=animationPage.locator("#"+ids[0]);
      const initialCue=await first.evaluate(el=>JSON.parse(el.dataset.cues)[0]);
      behavioral(await first.locator(".copy").evaluateAll(els=>els.length>0&&els.every(el=>el.getClientRects().length))&&
        await animationPage.evaluate(()=>window.storyMoves.length===0),"Lesson 2 opens fully visible with no preceding transition");
      await animationPage.keyboard.press("c");
      const firstTarget=first.locator("#"+initialCue[0]);
      const emphasisStyle=await firstTarget.evaluate(el=>{
        const css=getComputedStyle(el,"::after");return [css.transitionDuration,css.transitionTimingFunction,css.borderTopWidth,css.borderTopColor];
      });
      behavioral(JSON.stringify(emphasisStyle)===JSON.stringify(["0.18s","ease-out","2px","rgb(36, 37, 42)"]),
        "Optional emphasis uses the specified 180ms ease-out charcoal border");
      await animationPage.locator("#next").click();await animationPage.locator("#previous").click();
      behavioral(await first.isVisible()&&await first.locator(".emphasis").count()===0,
        "Returning to the first page restores its complete static state");
      await animationPage.keyboard.press("r");
      behavioral(JSON.stringify(await first.locator(".emphasis").evaluateAll(els=>els.map(el=>el.id)))===JSON.stringify(initialCue),
        "Explicit replay starts the first Lesson 2 emphasis group");
      await animationPage.locator("#jump").selectOption("welcome");
      await animationPage.locator("#next").click();
      await animationPage.waitForFunction(()=>window.storyMoves.at(-1)?.finished);
      behavioral(await animationPage.locator("#agenda").isVisible() &&
        await animationPage.evaluate(()=>window.storyMoves.at(-1).matches && window.storyMoves.at(-1).changed),
        "The inspection cell travels from the cover to the center of the agenda");
      await animationPage.locator("#next").click();
      behavioral(await first.isVisible() && await first.evaluate(el=>el.getAnimations({subtree:true}).length===0),
        "The first teaching page opens in its complete static state from the agenda");
      await animationPage.locator("#jump").selectOption("SLD-L02-13");
      await animationPage.locator("#next").click();
      await animationPage.waitForFunction(()=>window.storyMoves.at(-1)?.finished);
      behavioral(await animationPage.evaluate(()=>window.storyMoves.at(-1).matches&&window.storyMoves.at(-1).changed),
        "The defect image moves from its crop into the proposed transfer gate");
      await animationPage.emulateMedia({reducedMotion:"reduce"});
      const before = await animationPage.evaluate(()=>window.storyMoves.length);
      await animationPage.locator("#next").click();
      behavioral(await animationPage.evaluate(before=>window.storyMoves.length===before,before),
        "Reduced motion makes the new shared-illustration transitions instantaneous");
      await animationPage.locator("#jump").selectOption(ids[0]);
      await animationPage.keyboard.press("c");
      behavioral(await firstTarget.evaluate(el=>getComputedStyle(el,"::after").transitionDuration)==="0s",
        "Reduced motion makes Lesson 2 emphasis instantaneous");
    } finally {await animationPage.close();}

    const handoutManifest=JSON.parse(fs.readFileSync(path.join(root,"lesson","manifest.json"),"utf8")).handouts;
    const releasePage=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
    try {
      await releasePage.goto(entry);
      const assignment="handouts/assignment.html";
      const learnerLink=releasePage.locator("#learner-handout");
      await releasePage.locator("#next").click();
      behavioral(await releasePage.locator("#agenda").isVisible() &&
        await learnerLink.evaluate(el=>el.hidden) && await releasePage.locator("#pacing").isHidden() &&
        await releasePage.locator("#agenda").evaluate(el=>el.getAnimations({subtree:true}).length===0),
        "The opening has no activity clock, handout or reduced-motion animations");
      await releasePage.locator("#next").click();
      behavioral(handoutManifest.length===1 && handoutManifest[0].id==="assignment" && handoutManifest[0].phase===4 &&
        config.handouts.length===1 && config.handouts[0].phase===4 && config.handouts[0].href===assignment &&
        await releasePage.locator("#deck > article").evaluateAll(els=>els.every(el=>el.dataset.learnerPhase===(el.matches(".opening-slide")?"0":"4"))),
        "Only the phase 4 assignment is released throughout Lesson 2");
      behavioral(await learnerLink.evaluate(el=>!el.hidden) && await learnerLink.getAttribute("href")===assignment &&
        await learnerLink.textContent()==="Learner handout" && await releasePage.locator("#pacing").isHidden(),
        "The assignment is available on the first teaching page before the group activity clock");
      await releasePage.emulateMedia({media:"print"});
      const printed=await releasePage.locator("#deck > article:visible").evaluateAll(els=>els.map(el=>el.id));
      behavioral(JSON.stringify(printed)===JSON.stringify(articles),
        "Printing from Lesson 2 includes the complete lesson and factory walkthrough in order");
      await releasePage.emulateMedia({media:"screen"});
      const item=handoutManifest[0];
      behavioral(hash(fs.readFileSync(path.join(root,"lesson","handouts",item.source)))===item.sha256,
        "The assignment matches its reviewed Markdown hash");
      await releasePage.goto(new URL(assignment,entry).href);
      await releasePage.evaluate(()=>document.fonts.ready);
      const text=await releasePage.locator("main").innerText();
      behavioral(!/instructor reasoning key|10-point triage rubric|an acceptable executive summary is/i.test(text),
        "The assignment excludes the instructor key");
      behavioral(await releasePage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"The assignment fits a phone");
      await releasePage.getByRole("link",{name:"Presentation"}).click();
      behavioral(await releasePage.locator("#"+closing[0]).isVisible() &&
        await releasePage.locator("#position-count").innerText()===(articles.indexOf(closing[0])+1)+" / "+stopCount,
        "The assignment returns to its original teaching page");
    } finally {await releasePage.close();}

    await page.setViewportSize({width:1280,height:800});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.clock.install({time:new Date("2026-12-09T17:00:00Z")});
    await page.goto(entry+"#"+factory.steps.find(step=>step.view==="routing").id);
    await page.locator("#route-restricted").check();
    await page.evaluate(()=>{
      const {run}=JSON.parse(document.getElementById("deck-config").textContent);
      sessionStorage.removeItem(run+".activityDeadline");
    });
    await page.reload();
    await page.goto(entry+"#SLD-L02-17");
    await page.reload();
    const remaining=()=>page.locator("#remaining").innerText();
    behavioral(await remaining()==="30:00","The group challenge begins one 30-minute activity");
    await page.locator("#next").click();
    behavioral(await page.locator("#SLD-L02-17-p02").isVisible()&&await remaining()==="30:00","Role assignment pages share the same activity clock");
    await page.clock.fastForward(60000);
    await page.locator("#previous").click();
    behavioral(await remaining()==="29:00","Returning within the split challenge preserves elapsed time");
    await page.locator("#jump").selectOption("SLD-L02-18");
    behavioral(await remaining()==="27:00","The timeline closes the three-minute roles round");
    await page.locator("#next").click();await page.locator("#next").click();await page.clock.fastForward(60000);
    await page.reload();
    behavioral(await remaining()==="26:00"&&await page.locator("#SLD-L02-18-p03").isVisible(),"The report page and running clock survive reload");
    await page.clock.fastForward(26*60000);
    behavioral(await remaining()==="0:00"&&await page.locator("#SLD-L02-18-p03").isVisible(),"Expiry keeps the current activity page visible");
    await page.locator("#next").click();
    behavioral(await page.locator("#SLD-L02-06").isVisible(),"The closing sequence returns to the assignment");
    await page.locator("#next").click();await page.reload();
    behavioral(await page.locator("#SLD-L02-06-p02").isVisible()&&await page.locator("#next").isDisabled(),"The closing sequence includes the company assignment and retains its position");
    await page.locator("#previous").click();await page.locator("#previous").click();
    behavioral(await page.locator("#SLD-L02-18-p03").isVisible(),"Previous retraces both closing assignment pages");

    await page.locator("#jump").selectOption("SLD-L02-17");
    const demoBeforeRestart=await page.evaluate(()=>sessionStorage.getItem("meridian.factory-demo.v2"));
    await page.locator("#restart-clock").click();
    behavioral(await remaining()==="30:00" && Boolean(demoBeforeRestart) &&
      await page.evaluate(saved=>sessionStorage.getItem("meridian.factory-demo.v2")===saved,demoBeforeRestart),
      "Restart clock on the activity opener begins a full run and leaves demo storage alone");
    await page.locator("#jump").selectOption("SLD-L02-18");
    await page.clock.fastForward(60000);
    await page.locator("#previous").click();await page.locator("#next").click();
    behavioral(await remaining()==="26:00","Revisiting the timeline preserves the capped deadline without a second deduction");

    await page.emulateMedia({media:"print"});
    behavioral(await page.locator(".story-slide:visible").count()===ids.length&&
      await page.locator(".copy:visible").count()===sourceTexts.length&&await page.locator(".factory-static:visible").count()===factory.steps.length,
      "Print includes all original teaching text, all illustrations and the five worked factory screens");
    const staticPage=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
    try {
      await staticPage.goto(entry);
      behavioral(await staticPage.locator(".copy:visible").count()===sourceTexts.length,"Script-free reading includes every teaching text");
      const nav=()=>staticPage.locator(".reading-nav:visible");
      behavioral(await nav().count()===1 && await nav().evaluate(el=>el.closest("article").id)===opening[0] &&
        await nav().getByRole("link",{name:"Previous"}).count()===0,
        "Script-free reading begins on the cover without a previous stop");
      behavioral(await staticPage.locator(".reading-nav").evaluateAll(els=>els.every(el=>
        el.closest(".opening-slide") ? !el.querySelector(".reading-handout") : el.querySelector(".reading-handout")?.getAttribute("href")==="handouts/assignment.html")),
        "All script-free Lesson 2 navigation bars offer the assignment handout");
      for(const nextId of slideOrder.slice(1,5)) {
        await nav().getByRole("link",{name:"Next"}).click();
        check(staticPage.url().endsWith("#"+nextId),"Script-free Lesson 2 link reaches "+nextId);
      }
      await staticPage.goto(entry+"#"+ids.at(-1));
      await nav().getByRole("link",{name:"Next"}).click();await nav().getByRole("link",{name:"Next"}).click();
      await nav().getByRole("link",{name:"Previous"}).click();await nav().getByRole("link",{name:"Previous"}).click();
      behavioral(staticPage.url().endsWith("#"+ids.at(-1)),"Script-free controls traverse both closing pages in both directions");
    }finally{await staticPage.close();}
  } catch(e) {errors.push(e.stack||e.message); errors.push("At "+page.url());}
  finally {
    await browser.close();
    for(const screen of report.screens)for(const problem of screen.problems)errors.push(screen.view+" "+screen.id+" "+problem);
    report.status=errors.length?"FAIL":"PASS";
    fs.writeFileSync(path.join(evidence,"results-"+engine+".json"),JSON.stringify(report,null,2)+"\n");
    console.log(JSON.stringify({status:report.status,engine,layouts:report.screens.length,cues:report.cuesChecked,checks:report.interactionChecks.length,errors:errors.length,firstErrors:errors.slice(0,18)},null,2));
    if(errors.length)process.exitCode=1;
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
