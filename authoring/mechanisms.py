"""Editable teaching diagrams for relationships other than a simple sequence."""

from html import escape

from .miniatures import miniature


def artwork(name, css_class="diagram-art"):
    return (f'<svg class="{css_class}" viewBox="0 0 144 88" aria-hidden="true" focusable="false">'
            f'<use href="#art-{escape(name)}"></use></svg>') if name else ""


def physical_symbol(key):
    # Use native symbols for quantitative or abstract samples.
    if key in ("count", "camera-minimum", "notes-minimum", "stop"):
        return artwork(key)
    if key in ("waveform", "files", "sheet"):
        return artwork({"waveform": "vibration", "files": "stack", "sheet": "record"}[key])
    if key == "click":
        return ('<svg class="diagram-art" viewBox="0 0 144 88" aria-hidden="true" '
                'stroke="#20242b" stroke-width="3" fill="none" stroke-linejoin="round">'
                '<path d="M49 30H36M52 20L43 11M62 17V5M72 20L81 11M52 40L43 49"/>'
                '<path d="M60 27L104 47L86 51L100 72L89 79L76 57L64 70Z" fill="var(--station)"/></svg>')
    name = {"record": "folder", "stack": "storage", "clock": "inference"}.get(key, key)
    return miniature(name, "diagram-art") if name else ""


def marked_labels(labels, symbols):
    return [(escape(label), physical_symbol(symbols[i]) if i < len(symbols) else "")
            for i, label in enumerate(labels)]


def choices(spec, image):
    items = "".join(f"<li>{icon}<strong>{label}</strong></li>"
                    for label, icon in marked_labels(spec["labels"], spec.get("symbols", [])))
    return image + f'<ul class="choice-set">{items}</ul>'


def fields(spec, image):
    items = "".join(f'<div><dt>{icon}<strong>{label}</strong></dt><dd aria-hidden="true"></dd></div>'
                    for label, icon in marked_labels(spec["labels"], spec.get("symbols", [])))
    return image + f'<dl class="figure-fields">{items}</dl>'


def merge(spec, image):
    inputs = "".join(f"<li>{icon}<strong>{label}</strong></li>"
                     for label, icon in marked_labels(spec["inputs"], spec.get("symbols", [])))
    return (f'<ul class="merge-inputs">{inputs}</ul>'
            '<svg class="merge-lines" viewBox="0 0 400 38" preserveAspectRatio="none" aria-hidden="true">'
            '<path d="M100 1 V17 H300 V1 M200 17 V37 M195 32 L200 37 L205 32" '
            'vector-effect="non-scaling-stroke"/></svg>'
            f'<span class="merge-link">{escape(spec["relationship"])}</span>'
            f'<strong class="merge-result">{escape(spec["result"])}</strong>')


def treatments(spec, image):
    panels = []
    for option in spec["options"]:
        state = escape(option["state"])
        panels.append(f'<li class="treatment treatment-{state}">'
                      f'<strong>{escape(option["label"])}</strong>'
                      '<span class="treatment-map" aria-hidden="true"><i></i><b></b><i></i></span>'
                      f'<span>{escape(option["condition"])}</span></li>')
    return image + '<ul class="treatments">' + "".join(panels) + "</ul>"


def capacity(spec, image):
    tokens = "".join("<i></i>" for _ in range(7))
    return (image + '<div class="capacity-model"><strong>Text</strong>'
            f'<span class="token-example" aria-hidden="true">{tokens}</span>'
            '<strong>Tokens + context</strong></div>'
            f'<div class="capacity-rule">{artwork("gate")}<strong>Permission + retention</strong></div>')


def permission(spec, image):
    exits = "".join(f"<li>{artwork('gate')}<strong>{escape(label)}</strong></li>"
                    for label in spec["branches"])
    return (image + '<ol class="permission-path"><li><span>Source</span></li>'
            '<li class="permission-gate"><span>Permission</span></li>'
            '<li class="permission-destination"><span>Destination</span></li></ol>'
            '<p class="permission-hold"><strong>Stop</strong> if permission is withheld or unresolved.</p>'
            '<div class="permission-branches"><p>Assess permission for each exit.</p>'
            f'<ul>{exits}</ul></div>')


def responsibility(spec, image):
    return (image + '<div class="duty-map"><div class="duty-point">' +
            artwork(spec.get("symbol", "gate")) +
            f'<span>{escape(spec["group"])}</span><strong>{escape(spec["label"])}</strong></div>'
            f'<span class="duty-link">{escape(spec["relationship"])}</span>'
            f'<div class="duty-owner">{physical_symbol("review")}<strong>{escape(spec["owner"])}</strong></div></div>')


def outbound(spec, image):
    return (image + '<div class="outbound-local">'
            f'<div>{artwork("camera")}<strong>Local raw video</strong></div>'
            '<span class="derivation" aria-hidden="true">→</span>'
            f'<div>{artwork("camera-minimum")}<strong>Justified event</strong></div></div>'
            '<div class="proposed-route"><strong>Evidence required</strong>'
            '<span class="conditional-line" aria-hidden="true"></span>'
            '<strong>Proposed outbound path</strong></div>')


def comparison(spec, image):
    def column(label, samples):
        return (f'<div class="specimen-column"><strong>{escape(label)}</strong>' +
                "".join(artwork(name, "specimen") for name in samples) + "</div>")

    middle = spec.get("middle")
    if middle:
        bridge = (f'<div class="specimen-process">{artwork("edge")}'
                  f'<strong>{escape(middle)}</strong></div>')
    else:
        bridge = '<span class="specimen-arrow" aria-hidden="true">→</span>'
    result = '<div class="specimen-comparison">' + column(spec["from"], spec["raw"]) + bridge
    result += column(spec["to"], spec["minimum"]) + "</div>"
    if "gate" in spec:
        result += f'<div class="specimen-gate">{artwork("gate")}<strong>{escape(spec["gate"])}</strong></div>'
    return image + result


MECHANISMS = {
    "choices": choices,
    "fields": fields,
    "merge": merge,
    "treatments": treatments,
    "capacity": capacity,
    "permission": permission,
    "responsibility": responsibility,
    "outbound": outbound,
    "comparison": comparison,
}
