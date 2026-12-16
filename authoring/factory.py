"""Render the readable factory case from the same records used by its interactive views."""

from html import escape

from .lesson import valid_page_id
from .miniatures import miniature


def reference_table(headers, rows, streams):
    head = "".join(f'<th scope="col">{escape(h)}</th>' for h in headers)
    body = []
    for stream, (name, *values) in zip(streams, rows):
        cells = "".join(f'<td data-label="{escape(h)}">{escape(v)}</td>' for h, v in zip(headers[1:], values))
        thumbnail = miniature(stream["icon"], "stream-model")
        body.append(f'<tr><th scope="row">{thumbnail}{escape(name)}</th>{cells}</tr>')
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

    cell_image = miniature("inspection", "factory-machine static-machine", alt=machine["alt"])
    cells = [(s["name"], s["purpose"], s["raw"]["name"], s["context"]) for s in streams]
    exposure = [(s["name"], s["raw"]["name"], s["raw"]["visible"], s["minimum"]["name"], s["minimum"]["inference"])
                for s in streams]
    evidence = f'<h3>Camera evidence for group review</h3><p>{escape(camera["safeguard"])} {escape(camera["evidence"])}</p>'
    readouts = {
        "cell": cell_image + reference_table(["Stream", "Purpose", "Captured input", "Context"], cells, streams),
        "exposure": reference_table(["Stream", "Original record", "Direct exposure", "Minimum data", "Remaining inference"], exposure, streams),
        "routing": reference_table(["Stream", "Selected record", "Boundary", "Movement"], routing, streams),
        "retention": reference_table(["Stream", "Window", "Samples per store", "Copies", "Control"], retention, streams),
        "matrix": reference_table(["Stream", "Representation", "Boundary", "Modeled window", "Gate"], matrix, streams) + evidence,
    }
    articles = {}
    for n, step in enumerate(case["steps"]):
        sid, tab, view = step["id"], escape(step["tab"]), step["view"]
        if not valid_page_id(sid) or sid in articles or view not in readouts:
            raise ValueError(f"Invalid factory step {sid!r} with view {view!r}")
        extra = ""
        if view in diagrams:
            caption, svg = diagrams[view]
            prompts = ('<ul class="observation-list">' + "".join(f"<li>{escape(q)}</li>" for q in questions)
                       + "</ul>") if view == "cell" else ""
            if view == "routing":
                prompts = (
                    '<ul class="camera-paths">'
                    f'<li>{miniature("lock")}<span><strong>Blocked</strong> Continuous worker video to a general external service.</span></li>'
                    f'<li>{miniature("gate")}<span><strong>Evidence pending</strong> A zone event needs a named purpose and verified destination controls.</span></li>'
                    '</ul>')
            extra = f'<section class="case-diagram"><h2>{caption}</h2>{prompts}{svg}</section>'
        articles[sid] = f'''<article id="{sid}" class="factory-step" data-step="{n + 1}" data-view="{view}" data-short="{tab}" aria-labelledby="{sid}-title">
  <div class="factory-page"><p class="factory-origin"><span class="osan-signature" aria-hidden="true"><i></i><i></i><i></i><i></i></span>Meridian Precision Works <span class="case-progress">Fictional case · {tab} · {n + 1} of {len(case["steps"])}</span></p>
  <header class="factory-intro"><h1 id="{sid}-title" tabindex="-1">{escape(step["title"])}</h1><p class="factory-brief">{escape(step["brief"])}</p></header>
  <div class="example-story"><strong>Worked example</strong><p>{escape(step["story"])}</p></div>
  <div class="factory-slot"></div><div class="factory-static">{readouts[view]}</div>{extra}</div>
</article>'''
    return articles
