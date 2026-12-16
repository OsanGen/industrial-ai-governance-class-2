// Expected teaching copy, cue targets and diagram objects come from editable source files.
const fs = require("node:fs");
const path = require("node:path");

module.exports = async function lessonExpectations(page, root, source) {
  const read = file => fs.readFileSync(file, "utf8");
  const lesson = path.join(root, "lesson");
  const manifest = JSON.parse(read(path.join(lesson, "manifest.json")));
  const storyboard = JSON.parse(read(path.join(lesson, "storyboard.json")));
  const chapters = manifest.sections.flatMap(section => section.slides);
  const pages = chapters.flatMap(id => storyboard[id].map((spec, i) => ({
    id: i ? id + "-p" + String(i + 1).padStart(2, "0") : id, source: id
  })));
  if (source !== "--local") {
    const folder = fs.existsSync(path.join(source,"builder","prezi")) ? path.join(source,"builder","prezi") : source;
    const filename = fs.readdirSync(folder).find(name=>name.endsWith("__SLIDE_CONTRACTS.json"));
    const prefix = filename.slice(0,-"SLIDE_CONTRACTS.json".length);
    const handoff = name => JSON.parse(read(path.join(folder, prefix + name)));
    const contract = handoff("SLIDE_CONTRACTS.json");
    const {visual_demo, activity} = contract.handoffs;
    // Older handoffs also contain Lesson 1. Keep each retained chapter paired with its diagram.
    const panels = handoff("PANEL_GEOMETRY.json").panels;
    const indices = chapters.map(id => {
      const index = contract.screens.findIndex(screen => screen.slide_id === id);
      if (index < 0 || !panels[index]) throw Error("Missing handoff slide or diagram for " + id);
      return index;
    });
    return {
      pages,
      screens: indices.map(index => contract.screens[index]),
      player: {demoFrom: visual_demo.from_slide, demoReturn: visual_demo.return_slide, closingTarget: activity.closing_target},
      assets: handoff("ASSET_MANIFEST.json").assets,
      panels: indices.map(index => panels[index])
    };
  }
  const fragments = chapters.map(id => ({
    id, html: read(path.join(lesson, "slides", id + ".html")), svg: read(path.join(lesson, "diagrams", id + ".svg"))
  }));
  const expected = await page.evaluate(sources => {
    const parser = new DOMParser();
    const screens = [], panels = [];
    for (const {id, html, svg} of sources) {
      const template = document.createElement("template");
      template.innerHTML = html;
      const article = template.content.querySelector("article");
      const text_elements = [...article.querySelectorAll(".copy")].map(el => ({
        element_id: el.id, text: el.textContent, font_size: parseFloat(el.style.getPropertyValue("--fs")),
        font_family: el.classList.contains("heading") ? "Sora" : "Inter"
      }));
      const cues = JSON.parse(article.dataset.cues).map((target_ids, i) => ({target_ids, order: i + 1}));
      screens.push({slide_id: id, text_elements, animation: {cues}});
      const diagram = parser.parseFromString(svg, "image/svg+xml").documentElement;
      const elements = [...diagram.querySelectorAll("[id]")].map(el => ({element_id: el.id}));
      panels.push({native_elements: elements, raster_references: []});
    }
    return {screens, panels};
  }, fragments);
  return {...expected, pages, assets: manifest.assets, player: manifest.player};
};
