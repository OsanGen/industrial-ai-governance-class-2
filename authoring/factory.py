"""Render the readable factory case from the same records used by its interactive views."""

from html import escape

from .lesson import valid_page_id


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

    cell_image = (f'<img class="factory-machine static-machine" src="assets/{escape(machine["path"])}" '
                  f'width="{machine["width_px"]}" height="{machine["height_px"]}" alt="{escape(machine["alt"])}">')
    cells = [(s["name"], s["purpose"], s["raw"]["name"], s["context"]) for s in streams]
    exposure = [(s["name"], s["raw"]["name"], s["raw"]["visible"], s["minimum"]["name"], s["minimum"]["inference"])
                for s in streams]
    evidence = f'<h3>Camera evidence for group review</h3><p>{escape(camera["safeguard"])} {escape(camera["evidence"])}</p>'
    readouts = {
        "cell": cell_image + reference_table(["Stream", "Purpose", "Captured input", "Context"], cells),
        "exposure": reference_table(["Stream", "Original record", "Direct exposure", "Minimum data", "Remaining inference"], exposure),
        "routing": reference_table(["Stream", "Selected record", "Boundary", "Movement"], routing),
        "retention": reference_table(["Stream", "Window", "Samples per store", "Copies", "Control"], retention),
        "matrix": reference_table(["Stream", "Representation", "Boundary", "Modeled window", "Gate"], matrix) + evidence,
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
            extra = f'<section class="case-diagram"><h2>{caption}</h2>{prompts}{svg}</section>'
        articles[sid] = f'''<article id="{sid}" class="factory-step" data-step="{n + 1}" data-view="{view}" data-short="{tab}" aria-labelledby="{sid}-title">
  <div class="factory-page"><header class="factory-intro"><p>Meridian Precision Works <span>Fictional case · {tab} · {n + 1} of {len(case["steps"])}</span></p>
  <h1 id="{sid}-title" tabindex="-1">{escape(step["title"])}</h1><p class="factory-brief">{escape(step["brief"])}</p></header>
  <div class="example-story"><strong>Worked example</strong><p>{escape(step["story"])}</p></div>
  <div class="factory-slot"></div><div class="factory-static">{readouts[view]}</div>{extra}</div>
</article>'''
    return articles
