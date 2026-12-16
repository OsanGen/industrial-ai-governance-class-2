"""Read the published lesson's editable HTML, SVG and presentation order."""

import hashlib
import json
import re
import struct
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path


SVG = "http://www.w3.org/2000/svg"
XLINK = "http://www.w3.org/1999/xlink"
ET.register_namespace("", SVG)


class SlideMetadata(HTMLParser):
    """Read the heading, labels and observation list without reserializing the HTML."""

    def __init__(self, html):
        super().__init__()
        self.id = self.short = self.title = ""
        self.cues = []
        self.groups = set()
        self.questions = []
        self.scene = None
        self._in_questions = False
        self._capture = ""
        self._text = []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        classes = attrs.get("class", "").split()
        if "data-group" in attrs:
            self.groups.add(attrs.get("id"))
        if tag == "article":
            self.id = attrs["id"]
            self.short = attrs["data-short"]
            self.cues = json.loads(attrs["data-cues"])
        elif tag == "img" and "scene" in classes and self.scene is None:
            self.scene = attrs
        elif tag == "ul" and "bullets" in classes and not self.questions:
            self._in_questions = True
        if tag == "h1" or (tag == "li" and self._in_questions):
            self._capture = tag
            self._text = []

    def handle_data(self, text):
        if self._capture:
            self._text.append(text)

    def handle_endtag(self, tag):
        if tag == self._capture:
            text = "".join(self._text).strip()
            if tag == "h1":
                self.title = text
            else:
                self.questions.append(text)
            self._capture = ""
        if tag == "ul":
            self._in_questions = False


@dataclass
class Slide:
    html: str
    diagram: str
    meta: SlideMetadata


@dataclass
class Lesson:
    sections: list
    player: dict
    slides: dict
    images: dict


def valid_page_id(value):
    return isinstance(value, str) and value not in {"closing", "closing-assignment"} and re.fullmatch(r"[A-Za-z][\w-]*", value)


def slide_ids(manifest):
    ids = [sid for section in manifest["sections"] for sid in section["slides"]]
    if not ids or len(ids) != len(set(ids)) or not all(valid_page_id(sid) for sid in ids):
        raise ValueError("The lesson order must contain distinct slide IDs")
    config = manifest["player"]
    for ref in [config["demoFrom"], config["demoReturn"], config["closingTarget"],
                *config["activityScreens"], *config.get("emphasisOnlySources", [])]:
        if ref not in ids:
            raise ValueError(f"Unknown slide in the presentation settings: {ref}")
    return ids


def checked_images(manifest, read):
    images = {}
    for asset in manifest["assets"]:
        name = asset["path"]
        if Path(name).name != name or "\\" in name or name in images:
            raise ValueError(f"Expected a distinct asset filename: {name}")
        data = read(name)
        if (len(data) < 24 or hashlib.sha256(data).hexdigest() != asset["sha256"] or
                struct.unpack(">II", data[16:24]) != (asset["width_px"], asset["height_px"])):
            raise ValueError(f"Illustration failed its integrity check: {name}")
        images[name] = data
    return images


def make_lesson(manifest, fragments, images):
    slides = {}
    for sid in slide_ids(manifest):
        html, diagram = fragments[sid]
        meta = SlideMetadata(html)
        if meta.id != sid or not meta.title or not html.endswith("</article>"):
            raise ValueError(f"Expected a titled article with id {sid} in its slide source")
        for targets in meta.cues:
            if not targets or any(target not in meta.groups for target in targets):
                raise ValueError(f"{sid} has a cue referring to a missing group: {targets}")
        if meta.scene and meta.scene["src"] not in {"assets/" + name for name in images}:
            raise ValueError(f"{sid} refers to an unknown scene: {meta.scene['src']}")
        slides[sid] = Slide(html, diagram, meta)
    return Lesson(manifest["sections"], manifest["player"], slides, images)


def load_lesson(root):
    folder = root / "lesson"
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    images = checked_images(manifest, lambda name: (root / "assets" / name).read_bytes())
    fragments = {}
    for sid in slide_ids(manifest):
        html = (folder / "slides" / f"{sid}.html").read_text(encoding="utf-8").strip()
        path = folder / "diagrams" / f"{sid}.svg"
        try:
            svg = ET.parse(path).getroot()
        except ET.ParseError as error:
            raise ValueError(f"{path.name}: {error}") from error
        for image in svg.iter(f"{{{SVG}}}image"):
            href = image.get("href") or image.get(f"{{{XLINK}}}href", "")
            target = (path.parent / href).resolve()
            if target.name not in images or target.parent != (root / "assets").resolve():
                raise ValueError(f"{path.name} refers to an unknown illustration: {href}")
            image.attrib.pop(f"{{{XLINK}}}href", None)
            image.set("href", "assets/" + target.name)
        fragments[sid] = (html, ET.tostring(svg, encoding="unicode"))
    return make_lesson(manifest, fragments, images)


def inline_diagram(svg):
    """Give the second, visible instance its own IDs, including local SVG references."""
    tree = ET.fromstring(svg)
    ids = {node.get("id"): "inline-" + node.get("id") for node in tree.iter() if node.get("id")}
    for node in tree.iter():
        for attr, value in list(node.attrib.items()):
            if attr == "id":
                node.set(attr, ids[value])
            elif attr in ("aria-labelledby", "aria-describedby"):
                node.set(attr, " ".join(ids.get(word, word) for word in value.split()))
            elif attr in ("href", f"{{{XLINK}}}href") and value.startswith("#") and value[1:] in ids:
                node.set(attr, "#" + ids[value[1:]])
            elif "url(#" in value:
                node.set(attr, re.sub(r"url\(#([^)]+)\)", lambda m: f"url(#{ids.get(m[1], m[1])})", value))
    return ET.tostring(tree, encoding="unicode")
