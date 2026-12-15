"""Small native illustrations shared by the teaching pages."""

import xml.etree.ElementTree as ET
from html import escape

from .mechanisms import MECHANISMS, artwork, marked_labels
from .miniatures import miniature


ART = {
    "inspection": ("inspection", "A technician and a camera at the enclosed robotic gear inspection cell."),
    "review": ("review", "Two people examine an industrial case together."),
    "bench": ("bench", "Two technicians inspect a machined gear with a measuring probe."),
    "dossier": ("dossier", "A blank matrix, case records and a component to review."),
    "component": ("defects", "A machined gear on the component inspection pad."),
}


def scene_image(key, pid, shared="", camera=False):
    name, alt = ART.get(key, (key, ""))
    image = miniature(name, "scene story-scene", alt=alt, element_id=pid + "-art", shared=shared)
    if not camera:
        return image
    # Same source and lens coordinates as the cover. No implied outbound movement.
    return ('<div class="camera-study">' + image +
            '<svg viewBox="0 0 1536 1024" aria-hidden="true" fill="none" stroke="#235c7a">'
            '<path d="M1188 219L1262 110L1410 219" fill="#dceffd" stroke-width="4" stroke-dasharray="10 9"/>'
            '<circle cx="1262" cy="110" r="13" stroke-width="5" fill="#dceffd"/>'
            '<path stroke-width="9" d="M1252 219H1188V279M1346 219H1410V279M1188 801V861H1252M1346 861H1410V801"/>'
            '<path class="study-scan" d="M1188 225H1410" stroke-width="7"/></svg></div>')


def case_panel(spec, pid, diagram):
    """Use the labels of the editable case diagram in both reading modes."""
    nodes = {n.get("id"): n for n in ET.fromstring(diagram)}
    labels = []
    for object_id in spec["elements"]:
        if object_id not in nodes:
            raise ValueError(f"{pid} refers to a missing native panel element")
        node = nodes[object_id]
        if node.tag.endswith("}text"):
            label = escape("".join(node.itertext()).strip())
            labels.append(f'<span id="{escape(pid)}-visual-{escape(object_id)}">{label}</span>')
    if spec["miniature"] == "intersection":
        title, context, worker, robot, note = labels
        return (f'<div class="case-name">{title}{context}</div>'
                + miniature("intersection", "case-model", alt=spec["alt"])
                + f'<div class="case-pair">{worker}{robot}</div><figcaption>{note}</figcaption>')
    rows = "".join(f"<li>{labels[i]}{labels[i+1]}</li>" for i in range(0, len(labels), 2))
    return miniature("offline", "case-model", alt=spec["alt"]) + f'<ol class="case-study">{rows}</ol>'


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
        f'<li>{miniature(key, "stream-sample")}<strong>{label}</strong></li>' for key, label in streams) + "</ul>"


def held_gate(spec, image):
    status = spec["status"]
    symbol = "gate" if status == "Prohibited" else "lock"
    origin = escape(spec.get("origin", "Local"))
    destination = escape(spec.get("to", "Remote processing"))
    evidence = spec.get("evidence", [])
    details = "".join(f'<li>{escape(field)}</li>' for field in evidence)
    target = f'<ul>{details}</ul>' if evidence else f'<span>{destination}</span>'
    return (f'<div class="held-gate"><div class="gate-origin">{image}<strong>{origin}</strong></div>'
            '<div class="gate-divider" aria-hidden="true"></div>'
            f'<div class="gate-review">{miniature(symbol, "gate-model")}<strong>{escape(status)}</strong>{target}</div></div>')


def record(spec, image):
    title = escape(spec.get("title", "Telemetry triage"))
    groups = "".join(f'<li><strong>{escape(label)}</strong></li>'
                     for label in spec.get("fields", ["Data + purpose", "Boundary + route", "Controls + owner", "Evidence + gaps"]))
    fields = f'<ul class="record-fields">{groups}</ul>'
    if spec.get("paired"):
        marks = "<i></i>" * 5
        fields = ('<div class="paired-record"><section><strong>Initial</strong>'
                  f'<div class="initial-fields" aria-hidden="true">{marks}</div></section>'
                  f'<section><strong>Revised</strong>{fields}</section></div>')
    return f'<div class="decision-record"><div class="record-tab">{image}<strong>{title}</strong></div>{fields}</div>'


def report(spec):
    rows = []
    for i, label in enumerate(("Decision", "Risk", "Safeguard", "Evidence")):
        class_name = " class=\"report-active\"" if i in spec.get("active", []) else ""
        rows.append(f'<li{class_name}><span>{label}</span></li>')
    return ('<div class="clock-face"><strong>60</strong><span>seconds to defend it</span></div>'
            '<ol class="report-parts">' + "".join(rows) + "</ol>")


def layer_model(pid):
    """Frame the five plates separately, keeping the original perspective and scale."""
    boundaries = (0, 171, 303, 434, 563, 720)
    model_id = escape(pid) + "-plates"
    windows = []
    for index in reversed(range(5)):
        y = boundaries[index]
        height = boundaries[index + 1] - y
        windows.append(
            f'<g class="plate" style="--lift:{(4 - index) * 99}px">'
            f'<svg y="{y}" width="720" height="{height}" viewBox="180 {y} 720 {height}" overflow="hidden">'
            f'<use href="#{model_id}"/></svg></g>')
    return ('<svg class="layer-model" viewBox="0 0 720 720" aria-hidden="true" focusable="false">'
            f'<defs><image id="{model_id}" href="assets/meridian/layers.webp" width="1080" height="720"/></defs>'
            + "".join(windows) + '</svg>')


def visual_html(spec, pid, diagram):
    kind = spec["kind"]
    key = spec.get("image") or spec.get("miniature")
    image = scene_image(key, pid, spec.get("share", ""), spec.get("camera")) if key else ""
    caption = spec.get("caption", "")
    if kind in MECHANISMS:
        body = MECHANISMS[kind](spec, image)
    elif kind == "panel":
        body = case_panel(spec, pid, diagram)
    elif kind == "scene":
        body = image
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
        layers = [("Raw", "Video frames"), ("Derived", "Occupancy count"),
                  ("Context", "Time · line · location"), ("Output", "Proximity alert"),
                  ("Log", "Access record")]
        body = layer_model(pid) + '<div class="record-stack">' + "".join(
            f'<div class="record-sheet {"active" if i in spec.get("active", []) else ""}">'
            f'<strong>{name}</strong><span>{example}</span></div>'
            for i, (name, example) in enumerate(layers)) + "</div>"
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
        body = record(spec, image)
    else:
        raise ValueError(f"Unknown storyboard visual: {kind}")
    if caption:
        body += '<figcaption>' + escape(caption) + "</figcaption>"
    variant = " vertical-flow" if spec.get("vertical") else ""
    return f'<figure class="story-art visual-{kind}{variant}" aria-label="{escape(spec["alt"])}">{body}</figure>'
