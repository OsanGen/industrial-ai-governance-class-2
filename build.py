"""Build the offline Class 2 player from the flat r002 handoff or its ZIP."""

import argparse
import base64
import hashlib
import json
import struct
import xml.etree.ElementTree as ET
from contextlib import nullcontext
from html import escape
from pathlib import Path
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parent
RUN = "spc_l02_20261208_r002"
CANVAS = (1280, 720)
SVG = "http://www.w3.org/2000/svg"
XLINK = "http://www.w3.org/1999/xlink"
ET.register_namespace("", SVG)


def bounds(item):
    return tuple(round(p * CANVAS[i % 2] / 100, 2) for i, p in enumerate(item["bbox_pct"]))


def place(box, origin=(0, 0)):
    x, y, w, h = box
    return f"--x:{x-origin[0]:g}px;--y:{y-origin[1]:g}px;--w:{w:g}px;--h:{h:g}px"


def text_style(item):
    return (f"--fs:{item['font_size']:g}px;--lh:{item['line_height_px']:g}px;"
            f"--weight:{item['font_weight']};--ink:{item['color']}")


def text_node(item, tag="span", css="", style="", content=None, attrs=""):
    content = escape(item["text"]) if content is None else content
    height = bounds(item)[3]
    return (f'<{tag} id="{escape(item["element_id"])}" class="copy {css}" data-box-height="{height:g}" '
            f'style="{text_style(item)};{style}"{attrs}>{content}</{tag}>')


def table_html(block, items, frame):
    gid = block["element_id"]
    pieces = []
    if block.get("title"):
        item = items[gid + "__title"]
        pieces.append(text_node(item, "h2", "table-title",
                                f"--title-space:{frame['title_height_px']:g}px"))
        accessible_name = f'aria-labelledby="{gid}__title"'
    else:
        accessible_name = f'aria-label="{escape(" / ".join(block["columns"]))}"'
    pieces.append(f'<div id="{frame["element_id"]}" class="table-frame"><table {accessible_name}><colgroup>')
    # These two labels need a little more space in the intended Inter face.
    columns = {"SPC-L01-CARRY-A1__block_04": [0.28, 0.72],
               "SLD-L02-13__block_03": [0.25, 0.75]}.get(gid, frame["column_ratios"])
    for ratio in columns:
        pieces.append(f'<col style="--column:{ratio * 100:g}%">')
    pieces.append("</colgroup>")
    for r, cells in enumerate([block["columns"], *block["rows"]]):
        if r == 0:
            pieces.append("<thead>")
        elif r == 1:
            pieces.append("</thead><tbody>")
        pieces.append(f'<tr style="--row-height:{frame["row_heights_px"][r]:g}px">')
        for c, cell in enumerate(cells):
            item = items[f"{gid}__r{r:02}_c{c:02}"]
            assert item["text"] == cell
            tag = "th" if r == 0 or c == 0 else "td"
            scope = (' scope="col"' if r == 0 else ' scope="row"') if tag == "th" else ""
            pieces.append(f"<{tag}{scope}>{text_node(item)}</{tag}>")
        pieces.append("</tr>")
    pieces.append("</tbody></table></div>")
    return "\n".join(pieces)


def body_html(block, group, items, shapes):
    gid = block["element_id"]
    box = bounds(group)
    kind = block["kind"]
    tag = "ul" if kind == "bullets" else "div"
    lines = [f'<{tag} id="{gid}" data-group class="group placed {kind}" style="{place(box)}">']
    if kind == "table":
        lines.append(table_html(block, items, shapes[gid + "__table_frame"]))
    elif kind == "bullets":
        for i, expected in enumerate(block["items"], start=1):
            item = items[f"{gid}__item_{i:02}"]
            assert item["text"] == expected
            bullet = shapes[f"{gid}__bullet_{i:02}"]
            item_box = bounds(item)
            lines.append(f'<li class="placed" style="{place(item_box, box)}">')
            lines.append(f'<span id="{bullet["element_id"]}" aria-hidden="true" class="bullet placed" '
                         f'style="{place(bounds(bullet), item_box)}"></span>{text_node(item)}</li>')
    else:
        item = items[gid + "__text"]
        if kind == "definition":
            term = block["term"] + ":"
            assert item["text"].startswith(term)
            content = f"<strong>{escape(term)}</strong>{escape(item['text'][len(term):])}"
        else:
            assert kind == "paragraph" and item["text"] == block["text"]
            content = escape(item["text"])
        lines.append(text_node(item, "p", content=content))
    lines.append(f"</{tag}>")
    return "\n".join(lines)


def slide_html(screen, assets):
    sid = screen["slide_id"]
    items = {t["element_id"]: t for t in screen["text_elements"]}
    groups = {g["element_id"]: g for g in screen["body_groups"]}
    shapes = {s["element_id"]: s for s in screen["native_shapes"]}
    cues = [c["target_ids"] for c in screen["animation"]["cues"]]
    short = (f"Slide {screen['curriculum_number']}" if screen["curriculum_number"]
             else f"Carryover {sid.split('-')[-1]}")
    parts = [f'<article id="{sid}" class="slide" aria-labelledby="{sid}__heading" '
             f'data-short="{short}" data-cues="{escape(json.dumps(cues))}" '
             f'style="--accent:{screen["layout"]["lead_accent"]}">']
    for name, tag in [("eyebrow", "p"), ("heading", "h1")]:
        item = items[f"{sid}__{name}"]
        parts.append(text_node(item, tag, "placed " + name, place(bounds(item)),
                               attrs=' tabindex="-1"' if tag == "h1" else ""))
    accent = shapes[sid + "__accent"]
    parts.append(f'<span id="{accent["element_id"]}" class="placed accent" aria-hidden="true" '
                 f'style="{place(bounds(accent))}"></span>')
    for block in screen["copy"]["body_blocks"]:
        parts.append(body_html(block, groups[block["element_id"]], items, shapes))
    for image in screen["illustration"]["placements"]:
        asset = assets[image["path"]]
        parts.append(f'<img class="placed scene" id="{image["motion_target_id"]}" '
                     f'style="{place(bounds(image))}" src="assets/{escape(image["path"])}" '
                     f'width="{asset["width_px"]}" height="{asset["height_px"]}" alt="{escape(asset["alt"])}">')
    for name in ["decision", "source"]:
        item = items[f"{sid}__{name}"]
        parts.append(text_node(item, "p", "placed " + name, place(bounds(item))))
    parts.append("</article>")
    return "\n".join(parts)


def diagram_svg(screen, read, assets, inline=False):
    sid = screen["slide_id"]
    ref = screen["illustration"]
    root = ET.fromstring(read(ref["editable_reference_path"]))
    root.set("aria-labelledby", f"{sid}-figure-title {sid}-figure-desc")
    root.find(f"{{{SVG}}}title").set("id", sid + "-figure-title")
    desc = root.find(f"{{{SVG}}}desc")
    desc.set("id", sid + "-figure-desc")
    desc.text = ref["alt_text"]
    for node in root.iter():
        kind = node.tag.split("}")[-1]
        if "font-family" in node.attrib:
            node.set("font-family", "Sora, sans-serif" if node.get("id", "").endswith("-text-002")
                     else "Inter, sans-serif")
        if kind == "image":
            filename = node.get("href") or node.get(f"{{{XLINK}}}href")
            assert filename in assets
            node.attrib.pop(f"{{{XLINK}}}href", None)
            node.set("href", "assets/" + filename)
            node.set("preserveAspectRatio", "xMidYMid meet")
        if (kind == "polyline" or "stroke-dasharray" in node.attrib) and node.get("stroke") == "#B9C3CC":
            node.set("stroke", "#5A626D")
    if inline:
        for node in root.iter():
            if node.get("id"):
                node.set("id", "inline-" + node.get("id"))
        root.set("aria-labelledby", " ".join("inline-" + name for name in root.get("aria-labelledby").split()))
    return ET.tostring(root, encoding="unicode")


def reference_table(headers, rows):
    head = "".join(f'<th scope="col">{escape(h)}</th>' for h in headers)
    body = []
    for name, *values in rows:
        cells = "".join(f'<td data-label="{escape(h)}">{escape(v)}</td>' for h, v in zip(headers[1:], values))
        body.append(f'<tr><th scope="row">{escape(name)}</th>{cells}</tr>')
    return f'<table class="factory-matrix"><thead><tr>{head}</tr></thead><tbody>{"".join(body)}</tbody></table>'


def factory_articles(case, questions, diagrams, machine):
    streams = list(case["streams"].values())
    routes = case["routes"]
    camera = case["streams"]["camera"]
    matrix = []
    retention = []
    routing = []
    for stream in streams:
        example = stream["example"]
        route = routes[example["route"]]
        record = stream[example["form"]]["name"]
        days = example["days"]
        window = f"{days} day" if days == 1 else f"{days} days"
        matrix.append((stream["name"], record, route["name"], window, route["gate"]))
        retention.append((stream["name"], window, str(example["days"] * 24), route["copies"], route["control"]))
        routing.append((stream["name"], record, route["name"], route["movement"]))

    readouts = [
        (f'<img class="factory-machine static-machine" src="assets/{escape(machine["path"])}" '
         f'width="{machine["width_px"]}" height="{machine["height_px"]}" alt="{escape(machine["alt"])}">' +
         reference_table(["Stream", "Purpose", "Captured input", "Context"],
                         [(s["name"], s["purpose"], s["raw"]["name"], s["context"]) for s in streams])),
        reference_table(["Stream", "Original record", "Direct exposure", "Minimum data", "Remaining inference"],
                        [(s["name"], s["raw"]["name"], s["raw"]["visible"], s["minimum"]["name"],
                          s["minimum"]["inference"]) for s in streams]),
        reference_table(["Stream", "Selected record", "Boundary", "Movement"], routing),
        reference_table(["Stream", "Window", "Samples per store", "Copies", "Control"], retention),
        (reference_table(["Stream", "Representation", "Boundary", "Modeled window", "Gate"], matrix) +
         f'<h3>Camera evidence for group review</h3><p>{escape(camera["safeguard"])} {escape(camera["evidence"])}</p>'),
    ]
    articles = []
    for n, step in enumerate(case["steps"]):
        sid, tab = step["id"], escape(step["tab"])
        extra = ""
        if n in diagrams:
            caption, svg = diagrams[n]
            prompts = ('<ul class="observation-list">' + "".join(f"<li>{escape(q)}</li>" for q in questions)
                       + "</ul>") if n == 0 else ""
            extra = f'<section class="case-diagram"><h2>{caption}</h2>{prompts}{svg}</section>'
        articles.append(f'''<article id="{sid}" class="factory-step" data-step="{n + 1}" data-short="{tab}" aria-labelledby="{sid}-title">
  <div class="factory-page"><header class="factory-intro"><p>Meridian Precision Works <span>Fictional case · {tab} · {n + 1} of 5</span></p>
  <h1 id="{sid}-title" tabindex="-1">{escape(step["title"])}</h1><p class="factory-brief">{escape(step["brief"])}</p></header>
  <div class="example-story"><strong>Worked example</strong><p>{escape(step["story"])}</p></div>
  <div class="factory-slot"></div><div class="factory-static">{readouts[n]}</div>{extra}</div>
</article>''')
    return articles


def reading_navigation(pages, ids, closing_target):
    def bar(previous, following, closing=False):
        controls = []
        for label, target in (("Previous", previous), ("Next", following)):
            controls.append(f'<a href="#{target}">{label}</a>' if target else f'<span aria-disabled="true">{label}</span>')
        variant = " closing-nav" if closing else ""
        return f'<nav class="reading-nav{variant}" aria-label="Presentation controls">{"".join(controls)}</nav>'

    result = []
    route = [*ids, "closing-assignment"]
    for i, html in enumerate(pages):
        nav = bar(ids[i - 1] if i else None, route[i + 1])
        if ids[i] == closing_target:
            nav += '<span id="closing-assignment" class="closing-anchor" aria-hidden="true"></span>'
            nav += bar(ids[-1], None, closing=True)
        result.append(html.removesuffix("</article>") + nav + "</article>")
    return "\n".join(result)


def embedded_fonts():
    rules = []
    for family in ("Inter", "Sora"):
        font = (ROOT / "fonts" / f"{family}-Latin.woff2").read_bytes()
        encoded = base64.b64encode(font).decode("ascii")
        rules.append(f"@font-face{{font-family:'{family}';font-style:normal;font-weight:400 700;"
                     f"font-display:block;src:url(data:font/woff2;base64,{encoded}) format('woff2')}}")
    return "\n".join(rules)


def build(source):
    context = nullcontext(None) if source.is_dir() else ZipFile(source)
    with context as archive:
        def read(name):
            if Path(name).name != name or "\\" in name:
                raise ValueError("Expected a flat handoff filename")
            return archive.read(name) if archive else (source / name).read_bytes()

        contract = json.loads(read(RUN + "__SLIDE_CONTRACTS.json"))
        screens = contract["screens"]
        expected = [f"SPC-L01-CARRY-A{i}" for i in range(1, 4)]
        expected += [f"SLD-L02-{i:02}" for i in range(1, 19)]
        if [s["slide_id"] for s in screens] != expected:
            raise ValueError("The source must contain the ordered 21 Class 2 screens")
        manifest = json.loads(read(RUN + "__ASSET_MANIFEST.json"))
        assets = {asset["path"]: asset for asset in manifest["assets"]}
        images = {}
        for name, asset in assets.items():
            data = read(name)
            if (hashlib.sha256(data).hexdigest() != asset["sha256"] or
                    struct.unpack(">II", data[16:24]) != (asset["width_px"], asset["height_px"])):
                raise ValueError(f"Illustration failed its integrity check: {name}")
            images[name] = data

        demo = contract["handoffs"]["visual_demo"]
        activity = contract["handoffs"]["activity"]
        case = json.loads((ROOT / "factory-case.json").read_text(encoding="utf-8"))
        demo_screen = next(s for s in screens if s["slide_id"] == demo["from_slide"])
        return_screen = next(s for s in screens if s["slide_id"] == demo["return_slide"])
        questions = next(b["items"] for b in demo_screen["copy"]["body_blocks"] if b["kind"] == "bullets")
        machine = assets[demo_screen["illustration"]["placements"][0]["path"]]
        diagrams = {0: ("What to observe", diagram_svg(demo_screen, read, assets, inline=True)),
                    2: ("Compare the two routes", diagram_svg(return_screen, read, assets, inline=True))}
        pages = []
        ids = []
        options = []
        for name, subset in [("Lesson 1 carryover", screens[:3]), ("Lesson 2", screens[3:])]:
            options.append(f'<optgroup label="{name}">')
            for screen in subset:
                pages.append(slide_html(screen, assets))
                ids.append(screen["slide_id"])
                short = screen["curriculum_number"] or screen["slide_id"].split("-")[-1]
                options.append(f'<option value="{screen["slide_id"]}">{short} · {escape(screen["title"])}</option>')
                if screen is demo_screen:
                    pages.extend(factory_articles(case, questions, diagrams, machine))
                    for step in case["steps"]:
                        ids.append(step["id"])
                        options.append(f'<option value="{step["id"]}">Factory · {escape(step["tab"])}</option>')
            options.append("</optgroup>")
        options.append('<option value="closing">Closing · Assignment reminder</option>')
        config = {
            "demoFrom": demo["from_slide"], "demoReturn": demo["return_slide"],
            "activityScreens": activity["from_slides"], "rounds": activity["round_minutes"],
            "closingTarget": activity["closing_target"], "run": RUN,
            "carryoverMinutes": contract["timing"]["l01_screen_minutes"],
        }
        replacements = {
            "FONT_RULES": embedded_fonts(),
            "SLIDES": reading_navigation(pages, ids, activity["closing_target"]),
            "OPTIONS": "\n".join(options),
            "DIAGRAMS": "\n".join(f'<template id="diagram-{s["slide_id"]}">{diagram_svg(s, read, assets)}</template>'
                                  for s in screens),
            "CASE": json.dumps({"streams": case["streams"], "routes": case["routes"], "machine": machine["path"]},
                               ensure_ascii=False).replace("<", "\\u003c"),
            "CONFIG": json.dumps(config).replace("<", "\\u003c"),
        }
    result = (ROOT / "player.template.html").read_text(encoding="utf-8")
    for key, value in replacements.items():
        result = result.replace(f"@@{key}@@", value)
    (ROOT / "assets").mkdir(exist_ok=True)
    for name, data in images.items():
        (ROOT / "assets" / name).write_bytes(data)
    (ROOT / "index.html").write_text(result, encoding="utf-8")
    print(f"Built {len(screens)} screens, {sum(len(s['animation']['cues']) for s in screens)} cues and "
          f"{len(images)} original illustrations in {ROOT / 'index.html'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("handoff", type=Path, help="Original r002 ZIP or extracted flat directory")
    build(parser.parse_args().handoff.expanduser())
