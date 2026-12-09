"""Small native illustrations shared by the teaching pages."""

import copy
import xml.etree.ElementTree as ET
from html import escape


ART = {
    "inspection": ("stk_002_l02_inspection.png", "An enclosed inspection machine with a component, camera, and sensors."),
    "review": ("stk_003_shared_review.png", "Two people examine an industrial case together."),
    "component": ("stk_004_l02_component.png", "An illustrative manufactured component for a defect-image assessment."),
}


def image_html(key, images, scene, pid, shared=""):
    ending, alt = ART[key]
    name = next(name for name in images if name.endswith(ending))
    image_id = pid + "-art"
    if scene and scene["src"] == "assets/" + name:
        alt = scene["alt"]
    share = f' data-shared="{escape(shared)}"' if shared else ""
    return (f'<img id="{image_id}" class="scene story-scene" src="assets/{name}" width="1536" height="1024" '
            f'alt="{escape(alt)}"{share}>')


def flow(labels, active=-1):
    nodes = [f'<li class="{"active" if i == active else ""}"><span>{escape(label)}</span></li>'
             for i, label in enumerate(labels)]
    return '<ol class="visual-flow">' + "".join(nodes) + "</ol>"


def visual_html(spec, images, scene, pid, diagram):
    kind = spec["kind"]
    key = spec.get("image")
    image = image_html(key, images, scene, pid, spec.get("share", "")) if key else ""
    caption = spec.get("caption", "")
    if kind == "panel":
        source = ET.fromstring(diagram)
        panel = ET.Element(source.tag, {"viewBox": " ".join(map(str, spec["viewbox"])),
                                       "role": "img", "aria-label": spec["alt"]})
        selected = set(spec["elements"])
        for node in source:
            if node.get("id") in selected:
                panel.append(copy.deepcopy(node))
        if len(panel) != len(selected):
            raise ValueError(f"{pid} refers to a missing native panel element")
        for node in panel.iter():
            if node.get("id"):
                node.set("id", pid + "-visual-" + node.get("id"))
        body = ET.tostring(panel, encoding="unicode")
    elif kind == "scene":
        body = '<div class="art-wash"></div>' + image
        if "labels" in spec:
            body += '<div class="scene-labels">' + "".join(f"<span>{escape(s)}</span>" for s in spec["labels"]) + "</div>"
    elif kind == "scope":
        body = ('<div class="scope-study"><strong>Synthetic data</strong><span class="vertical-link"></span>'
                '<strong>Offline recommendation</strong></div><div class="scope-fleet">' + image +
                '<span class="scope-stop">Live fleet disconnected</span></div>')
    elif kind == "lanes":
        active = spec.get("active", [0, 1])
        body = '<ol class="lane-scale">' + "".join(
            f'<li class="{"active" if i in active else ""}"><span>{label}</span></li>'
            for i, label in enumerate(["Low", "Medium", "High", "Critical"])) + "</ol>"
        body += '<div class="lane-reading">' + "".join(
            f'<span>{escape(s)}</span>' for s in spec["labels"]) + "</div>"
    elif kind == "streams":
        labels = ["Camera", "LiDAR", "Vibration", "Maintenance notes", "Defect images"]
        body = '<div class="stream-machine">' + image + '</div><div class="stream-wires">' + "".join(
            f'<div><span class="stream-mark"></span><strong>{label}</strong></div>' for label in labels) + "</div>"
    elif kind == "flow":
        body = image + flow(spec["steps"], spec.get("active", -1))
        if "branches" in spec:
            body += '<div class="flow-branches">' + "".join(f"<span>{escape(s)}</span>" for s in spec["branches"]) + "</div>"
    elif kind == "layers":
        body = '<div class="record-stack">' + "".join(
            f'<div class="record-sheet {"active" if i in spec.get("active", []) else ""}">'
            f'<strong>{name}</strong><span>{example}</span></div>'
            for i, (name, example) in enumerate([("Raw", "Video frames"), ("Derived", "Occupancy count"),
                ("Context", "Time · line · location"), ("Output", "Proximity alert"), ("Log", "Access record")])) + "</div>"
    elif kind == "gate":
        body = image + '<div class="gate-path"><span>' + escape(spec.get("origin", "Local")) + '</span><div class="gate-bar"></div><strong>' + escape(spec["status"]) + '</strong><span>' + escape(spec.get("to", "Remote processing")) + "</span></div>"
    elif kind == "crop":
        body = '<div class="crop-frame">' + image + '<span class="crop-corner"></span></div>'
        body += flow(spec.get("steps", ["Component image", "Necessary crop", "Minimum context"]), 1)
    elif kind == "timeline":
        rounds = [("Roles", 3), ("Risk scan", 5), ("Evidence", 8), ("Decision", 6), ("Prepare", 5), ("Shareback", 3)]
        body = '<div class="clock-face"><strong>30</strong><span>minutes total</span></div><div class="round-track">' + "".join(
            f'<span style="--minutes:{minutes}" aria-label="{name}, {minutes} minutes"></span>' for name, minutes in rounds) +  '</div><div class="round-key">' + ''.join(f'<span style="--minutes:{minutes}">{minutes}</span>' for _, minutes in rounds) + '</div>'
    elif kind == "report":
        body = '<div class="clock-face"><strong>60</strong><span>seconds to defend it</span></div>' + flow(["Decision", "Risk", "Safeguard", "Evidence"])
    elif kind == "record":
        body = '<div class="decision-record"><div class="record-tab">' + escape(spec.get("title", "Telemetry triage")) + '</div>' + "".join(
            f'<div><strong>{escape(label)}</strong><span></span></div>' for label in spec.get("fields", ["Data + purpose", "Boundary + route", "Controls + owner", "Evidence + gaps"])) + "</div>"
    else:
        raise ValueError(f"Unknown storyboard visual: {kind}")
    if caption:
        body += '<figcaption>' + escape(caption) + "</figcaption>"
    variant = " vertical-flow" if spec.get("vertical") else ""
    return f'<figure class="story-art visual-{kind}{variant}" aria-label="{escape(spec["alt"])}">{body}</figure>'
