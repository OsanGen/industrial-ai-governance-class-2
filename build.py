#!/usr/bin/env python3
"""Assemble the offline Class 2 presentation from its editable lesson files."""

import argparse
import base64
import hashlib
import json
import os
import re
import tempfile
from dataclasses import dataclass
from html import escape, unescape
from pathlib import Path
from zipfile import BadZipFile

from authoring.factory import factory_articles
from authoring.handouts import learner_handouts
from authoring.lesson import inline_diagram, load_lesson
from authoring.storyboard import teaching_pages
from authoring.miniatures import OBJECTS, STATIONS

ROOT = Path(__file__).resolve().parent


@dataclass
class Page:
    id: str
    label: str
    html: str
    phase: int = 4


def opening_pages(root, machine):
    inspection = (
        f'<img class="opening-machine" data-shared="opening-inspection" src="assets/{escape(machine["path"])}" '
        f'width="{machine["width_px"]}" height="{machine["height_px"]}" alt="{escape(machine["alt"])}">'
    )
    pages = []
    for page_id, label in (("welcome", "Welcome"), ("agenda", "Agenda")):
        template = root / "lesson" / "opening" / f"{page_id}.html"
        html = template.read_text(encoding="utf-8").strip()
        if not re.match(rf'<article\b[^>]*\sid="{page_id}"', html) or not html.endswith("</article>"):
            raise ValueError(f"{template.name} must contain the {page_id} article")
        pages.append(Page(page_id, label, html.replace("@@INSPECTION@@", inspection), phase=0))
    return pages


def ordered_sections(lesson, case, machine, chapters):
    config = lesson.player
    intro = lesson.slides[config["demoFrom"]]
    diagrams = {
        "cell": ("What to observe", inline_diagram(intro.diagram)),
        "routing": ("Compare the two routes", inline_diagram(lesson.slides[config["demoReturn"]].diagram)),
    }
    demo = factory_articles(case, intro.meta.questions, diagrams, machine)
    if not demo or demo.keys() & lesson.slides.keys():
        raise ValueError("Factory steps need their own distinct IDs")
    sections = []
    for section in lesson.sections:
        pages = []
        for sid in section["slides"]:
            slide = lesson.slides[sid]
            phase = list(config["carryoverMinutes"]).index(sid) + 1 if sid in config["carryoverMinutes"] else 4
            for page in chapters[sid]:
                html = page.html
                if sid == config["demoFrom"] and page is chapters[sid][-1]:
                    html = html.replace("<article ", "<article data-machine-source ", 1)
                label = page.label.removeprefix("Slide ").removeprefix("Carryover ")
                title = unescape(re.sub(r"</?mark>", "", re.search(r"<h1[^>]*>(.*?)</h1>", html, re.S)[1]))
                pages.append(Page(page.id, f"{label} · {title}", html, phase))
            if sid == config["demoFrom"]:
                for step in case["steps"]:
                    pages.append(Page(step["id"], "Factory · " + step["tab"], demo[step["id"]]))
        sections.append((section["name"], pages))
    return sections


def menu_options(sections):
    options = []
    for name, pages in sections:
        options.append(f'<optgroup label="{escape(name)}">')
        options.extend(f'<option value="{p.id}">{escape(p.label)}</option>' for p in pages)
        options.append("</optgroup>")
    options.append('<option value="closing">Closing · Assignment reminder</option>')
    return "\n".join(options)


def reading_navigation(pages, closing_pages, handouts, aliases):
    def bar(previous, following, phase, closing=False):
        controls = []
        handout = next((item for item in handouts if item["phase"] == phase), None)
        if handout:
            label = escape(handout.get("label", "Learner handout"))
            href = escape(handout["href"], quote=True)
            controls.append(f'<a class="reading-handout" href="{href}" target="_blank" rel="noopener">{label}</a>')
        for label, target in (("Previous", previous), ("Next", following)):
            controls.append(f'<a href="#{target}">{label}</a>' if target else f'<span aria-disabled="true">{label}</span>')
        variant = " closing-nav" if closing else ""
        return f'<nav class="reading-nav{variant}" aria-label="Presentation controls">{"".join(controls)}</nav>'

    result = []
    for i, page in enumerate(pages):
        previous = pages[i - 1].id if i else None
        following = pages[i + 1].id if i + 1 < len(pages) else "closing-assignment"
        nav = bar(previous, following, page.phase)
        for old_id, target in aliases.items():
            if target == page.id:
                nav += f'<span id="{escape(old_id)}" class="page-alias" aria-hidden="true"></span>'
        if page.id in closing_pages:
            closing_index = closing_pages.index(page.id)
            alias = "closing-assignment" + (f"-{closing_index + 1}" if closing_index else "")
            previous = pages[-1].id if not closing_index else "closing-assignment" + (f"-{closing_index}" if closing_index > 1 else "")
            following = f"closing-assignment-{closing_index + 2}" if closing_index + 1 < len(closing_pages) else None
            nav += f'<span id="{alias}" class="closing-anchor" aria-hidden="true"></span>'
            nav += bar(previous, following, page.phase, closing=True)
        html = page.html.replace('<article ', f'<article data-learner-phase="{page.phase}" ', 1)
        result.append(html.removesuffix("</article>") + nav + "</article>")
    return "\n".join(result)


def embedded_fonts(root):
    rules = []
    for family in ("Inter", "Sora"):
        font = (root / "fonts" / f"{family}-Latin.woff2").read_bytes()
        encoded = base64.b64encode(font).decode("ascii")
        rules.append(f"@font-face{{font-family:'{family}';font-style:normal;font-weight:400 700;"
                     f"font-display:block;src:url(data:font/woff2;base64,{encoded}) format('woff2')}}")
    return "\n".join(rules)


def script_json(data):
    return json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")


def render(root, lesson, handouts):
    case = json.loads((root / "factory-case.json").read_text(encoding="utf-8"))
    intro = lesson.slides[lesson.player["demoFrom"]]
    scene = intro.meta.scene
    if not scene:
        raise ValueError("The slide introducing the factory needs a scene from the asset manifest")
    machine = {"path": scene["src"].removeprefix("assets/"), "width_px": int(scene["width"]),
               "height_px": int(scene["height"]), "alt": scene["alt"]}
    chapters = teaching_pages(root, lesson)
    sections = [("Opening", opening_pages(root, machine)), *ordered_sections(lesson, case, machine, chapters)]
    config = dict(lesson.player)
    activity = config.get("carryoverActivity")
    if activity:
        handouts = [dict(activity, phase=item["phase"]) if 1 <= item["phase"] <= 3 else item for item in handouts]
    config["handouts"] = handouts
    config["demoFrom"] = chapters[config["demoFrom"]][-1].id
    config["closingPages"] = [page.id for page in chapters[config["closingTarget"]]]
    config["closingTarget"] = config["closingPages"][0]
    pages = [page for _, group in sections for page in group]
    if len({page.id for page in pages}) != len(pages):
        raise ValueError("Presentation pages must have distinct IDs")
    values = {
        "FONT_RULES": embedded_fonts(root),
        "ARTWORK": (root / "lesson" / "artwork.svg").read_text(encoding="utf-8").strip(),
        "SLIDES": reading_navigation(pages, config["closingPages"], handouts, config.get("aliases", {})),
        "OPTIONS": menu_options(sections),
        "FIRST_LABEL": escape(pages[0].label),
        "STOP_COUNT": str(len(pages) + len(config["closingPages"])),
        "DIAGRAMS": "\n".join(f'<template id="diagram-{sid}">{slide.diagram}</template>'
                             for sid, slide in lesson.slides.items()),
        "CASE": script_json({"streams": case["streams"], "routes": case["routes"], "machine": machine["path"]}),
        "CONFIG": script_json(config),
    }

    def expand(match):
        if match[1].startswith("asset:"):
            name = match[1].removeprefix("asset:")
            version = hashlib.sha256((root / name).read_bytes()).hexdigest()[:12]
            return f"{name}?v={version}"
        return values[match[1]]

    template = (root / "player.template.html").read_text(encoding="utf-8")
    return re.sub(r"@@(asset:[\w.-]+|[A-Z_]+)@@", expand, template)


def write_changed(path, data):
    path.parent.mkdir(exist_ok=True)
    temp = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as output:
            temp = Path(output.name)
            output.write(data)
        temp.chmod(0o644)
        os.replace(temp, path)
    finally:
        if temp:
            temp.unlink(missing_ok=True)


def build(root, source=None, check=False):
    if source:
        from authoring.handoff import load_handoff
        lesson = load_handoff(source.expanduser())
    else:
        lesson = load_lesson(root)
    for folder, names in (("meridian", OBJECTS), ("opening", {"osan-" + key for key in STATIONS})):
        for name in sorted(names):
            path = root / "assets" / folder / f"{name}.webp"
            if not path.is_file():
                raise ValueError(f"Missing factory artwork: {path.relative_to(root)}")
    outputs, handouts = learner_handouts(root)
    if source:
        outputs.update({root / "assets" / name: data for name, data in lesson.images.items()})
    outputs[root / "index.html"] = render(root, lesson, handouts).encode("utf-8")
    stale = [path for path, data in outputs.items() if not path.exists() or path.read_bytes() != data]
    if check and stale:
        print("Rebuild required for " + ", ".join(str(path.relative_to(root)) for path in stale))
        return False
    for path in stale:
        write_changed(path, outputs[path])
    verb = "Verified" if check else "Built"
    cues = sum(len(s.meta.cues) for s in lesson.slides.values())
    pages = outputs[root / "index.html"].count(b'class="slide story-slide')
    print(f"{verb} {pages} teaching pages from {len(lesson.slides)} lesson slides, {cues} source cues, {len(lesson.images)} source illustrations and {len(OBJECTS)} Meridian models.")
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("handoff", nargs="?", type=Path, help="Use a handoff ZIP or extracted directory")
    parser.add_argument("--check", action="store_true", help="Check that generated files are current without writing")
    args = parser.parse_args()
    try:
        raise SystemExit(0 if build(ROOT, args.handoff, args.check) else 1)
    except (OSError, ValueError, KeyError, BadZipFile) as error:
        parser.exit(1, f"Build failed: {error}\n")
