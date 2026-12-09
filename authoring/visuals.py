"""Small native illustrations shared by the teaching pages."""

import copy
import xml.etree.ElementTree as ET
from html import escape

from .mechanisms import MECHANISMS, artwork, marked_labels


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


def flow(labels, active=-1, symbols=(), boundary_at=-1):
    nodes = []
    for i, (label, icon) in enumerate(marked_labels(labels, symbols)):
        modifier = " active" if i == active else ""
        if i == boundary_at:
            modifier += " live-boundary"
        nodes.append(f'<li class="flow-step{modifier}">{icon}<span>{label}</span></li>')
    modifier = " has-symbols" if symbols else ""
    return f'<ol class="visual-flow{modifier}">' + "".join(nodes) + "</ol>"


def stream_labels():
    streams = [("camera", "Camera"), ("lidar", "LiDAR"), ("vibration", "Vibration"),
               ("notes", "Maintenance notes"), ("defects", "Defect images")]
    return '<ul class="stream-wires">' + "".join(
        f'<li>{artwork(key, "stream-sample")}<strong>{label}</strong></li>' for key, label in streams) + "</ul>"


def held_gate(spec, image):
    status = spec["status"]
    symbol = "stop" if status == "Prohibited" else "gate"
    origin = escape(spec.get("origin", "Local"))
    destination = escape(spec.get("to", "Remote processing"))
    evidence = spec.get("evidence", [])
    details = "".join(f'<li>{escape(field)}</li>' for field in evidence)
    target = f'<ul>{details}</ul>' if evidence else f'<span>{destination}</span>'
    return (f'<div class="held-gate"><div class="gate-origin">{image}<strong>{origin}</strong></div>'
            '<div class="gate-divider" aria-hidden="true"></div>'
            f'<div class="gate-review">{artwork(symbol)}<strong>{escape(status)}</strong>{target}</div></div>')


def record(spec):
    title = escape(spec.get("title", "Telemetry triage"))
    groups = "".join(f'<li><strong>{escape(label)}</strong></li>'
                     for label in spec.get("fields", ["Data + purpose", "Boundary + route", "Controls + owner", "Evidence + gaps"]))
    fields = f'<ul class="record-fields">{groups}</ul>'
    if spec.get("paired"):
        marks = "<i></i>" * 5
        fields = ('<div class="paired-record"><section><strong>Initial</strong>'
                  f'<div class="initial-fields" aria-hidden="true">{marks}</div></section>'
                  f'<section><strong>Revised</strong>{fields}</section></div>')
    return f'<div class="decision-record"><div class="record-tab">{title}</div>{fields}</div>'


def report(spec):
    rows = []
    for i, label in enumerate(("Decision", "Risk", "Safeguard", "Evidence")):
        class_name = " class=\"report-active\"" if i in spec.get("active", []) else ""
        rows.append(f'<li{class_name}><span>{label}</span></li>')
    return ('<div class="clock-face"><strong>60</strong><span>seconds to defend it</span></div>'
            '<ol class="report-parts">' + "".join(rows) + "</ol>")


def visual_html(spec, images, scene, pid, diagram):
    kind = spec["kind"]
    key = spec.get("image")
    image = image_html(key, images, scene, pid, spec.get("share", "")) if key else ""
    caption = spec.get("caption", "")
    if kind in MECHANISMS:
        body = MECHANISMS[kind](spec, image)
    elif kind == "panel":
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
        body = f'<div class="stream-machine">{image}</div>' + stream_labels()
    elif kind == "flow":
        body = image + flow(spec["steps"], spec.get("active", -1), spec.get("symbols", ()), spec.get("boundary_at", -1))
        if "branches" in spec:
            body += '<div class="flow-branches">' + "".join(f"<span>{escape(s)}</span>" for s in spec["branches"]) + "</div>"
    elif kind == "layers":
        layers = [("Raw", "Video frames", "camera"), ("Derived", "Occupancy count", "count"),
                  ("Context", "Time · line · location", "clock"), ("Output", "Proximity alert", "camera-minimum"),
                  ("Log", "Access record", "record")]
        body = '<div class="record-stack">' + "".join(
            f'<div class="record-sheet {"active" if i in spec.get("active", []) else ""}">'
            f'{artwork(symbol)}<strong>{name}</strong><span>{example}</span></div>'
            for i, (name, example, symbol) in enumerate(layers)) + "</div>"
    elif kind == "gate":
        body = held_gate(spec, image)
    elif kind == "crop":
        body = '<div class="crop-frame">' + image + '<span class="crop-corner"></span></div>'
        body += flow(spec.get("steps", ["Component image", "Necessary crop", "Minimum context"]), 1)
    elif kind == "timeline":
        rounds = [("Roles", 3), ("Risk scan", 5), ("Evidence", 8), ("Decision", 6), ("Prepare", 5), ("Shareback", 3)]
        body = ('<div class="clock-face"><strong>30</strong><span>minutes total</span></div>'
                '<ol class="round-track" aria-label="Activity rounds">' + "".join(
                    f'<li style="--minutes:{minutes}" aria-label="{name}, {minutes} minutes">'
                    f'<span>{minutes}</span></li>' for name, minutes in rounds) + "</ol>")
    elif kind == "report":
        body = report(spec)
    elif kind == "record":
        body = record(spec)
    else:
        raise ValueError(f"Unknown storyboard visual: {kind}")
    if caption:
        body += '<figcaption>' + escape(caption) + "</figcaption>"
    variant = " vertical-flow" if spec.get("vertical") else ""
    return f'<figure class="story-art visual-{kind}{variant}" aria-label="{escape(spec["alt"])}">{body}</figure>'
