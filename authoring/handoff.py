"""Read the original r002 handoff or the nested r003 adjustment package."""

import json
import xml.etree.ElementTree as ET
from contextlib import nullcontext
from html import escape
from pathlib import Path
from zipfile import ZipFile

from .lesson import SVG, XLINK, checked_images, make_lesson


CANVAS = (1280, 720)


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
        frame = shapes.get(gid + "__table_frame")
        if frame is None:
            # r003 describes each table row directly instead of one enclosing frame.
            widths = [bounds(items[f"{gid}__r00_c{c:02}"])[2] for c in range(len(block["columns"]))]
            frame = {"element_id": gid + "__table_frame", "title_height_px": 0,
                     "column_ratios": [width / sum(widths) for width in widths],
                     "row_heights_px": [bounds(shapes[f"{gid}__row_{r:02}"])[3]
                                        for r in range(len(block["rows"]) + 1)]}
        lines.append(table_html(block, items, frame))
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


def diagram_svg(screen, read, assets):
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
    return ET.tostring(root, encoding="unicode")


def load_handoff(source):
    context = nullcontext(None) if source.is_dir() else ZipFile(source)
    with context as archive:
        directory = source / "builder" / "prezi" if (source / "builder" / "prezi").is_dir() else source
        names = archive.namelist() if archive else [p.name for p in directory.iterdir()]
        contract_path = next((name for name in names if name.endswith("__SLIDE_CONTRACTS.json")), None)
        if not contract_path:
            raise ValueError("The handoff has no slide contracts")
        base = str(Path(contract_path).parent)
        prefix = Path(contract_path).name.removesuffix("SLIDE_CONTRACTS.json")

        def read(name):
            if Path(name).name != name or "\\" in name:
                raise ValueError("Expected a flat handoff filename")
            return archive.read(str(Path(base) / name)) if archive else (directory / name).read_bytes()

        contract = json.loads(read(prefix + "SLIDE_CONTRACTS.json"))
        screens = contract["screens"]
        ids = [s["slide_id"] for s in screens]
        expected = [f"SPC-L01-CARRY-A{i}" for i in range(1, 4)] + [f"SLD-L02-{i:02}" for i in range(1, 19)]
        if ids != expected:
            raise ValueError("The source must contain the ordered 21 Class 2 screens")
        assets = json.loads(read(prefix + "ASSET_MANIFEST.json"))
        images = checked_images(assets, read)
        by_name = {asset["path"]: asset for asset in assets["assets"]}
        fragments = {s["slide_id"]: (slide_html(s, by_name), diagram_svg(s, read, by_name)) for s in screens}
        demo = contract["handoffs"]["visual_demo"]
        activity = contract["handoffs"]["activity"]
        manifest = {
            "sections": [{"name": "Lesson 1 carryover", "slides": ids[:3]}, {"name": "Lesson 2", "slides": ids[3:]}],
            "player": {
                "demoFrom": demo["from_slide"], "demoReturn": demo["return_slide"],
                "activityScreens": activity["from_slides"], "rounds": activity["round_minutes"],
                "closingTarget": activity["closing_target"], "run": contract["run_id"],
                "carryoverMinutes": dict(zip(ids, contract["timing"]["l01_screen_minutes"])),
            },
        }
        if contract.get("revision_scope"):
            manifest["player"]["aliases"] = {"SPC-L01-CARRY-A2-p03": "SPC-L01-CARRY-A2-p02"}
            manifest["player"]["emphasisOnlySources"] = contract["revision_scope"]["changed_screen_ids"]
        return make_lesson(manifest, fragments, images)
