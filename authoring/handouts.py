"""Build the four learner releases from their exact, separately supplied Markdown."""

import hashlib
import json
import re
from html import escape
from pathlib import Path


def inline(text):
    text = escape(text)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    return re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)


def markdown_html(text):
    """Render the headings, lists, tables and quotes used by these learner releases."""
    lines = text.splitlines()
    html = []
    index = 0
    while index < len(lines):
        line = lines[index].strip()
        if not line:
            index += 1
            continue
        if line.startswith("|"):
            rows = []
            while index < len(lines) and lines[index].strip().startswith("|"):
                row = [cell.strip() for cell in lines[index].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-+:?", cell) for cell in row):
                    rows.append(row)
                index += 1
            labels = rows[0]
            html.append('<table><thead><tr>' + ''.join(f'<th scope="col">{inline(cell)}</th>' for cell in labels) + '</tr></thead><tbody>')
            for row in rows[1:]:
                if len(row) != len(labels):
                    raise ValueError("Learner table has inconsistent columns")
                html.append('<tr>' + ''.join(f'<td data-label="{escape(label, quote=True)}">{inline(cell)}</td>' for label, cell in zip(labels, row)) + '</tr>')
            html.append('</tbody></table>')
            continue
        heading = re.match(r"^(#{1,6}) (.*)", line)
        if heading:
            level = len(heading[1])
            html.append(f'<h{level}>{inline(heading[2])}</h{level}>')
        elif line.startswith("> "):
            html.append(f'<blockquote>{inline(line[2:])}</blockquote>')
        elif re.match(r"^(?:- |\d+\. )", line):
            ordered = not line.startswith("- ")
            pattern = r"^\d+\. (.*)" if ordered else r"^- (.*)"
            tag = "ol" if ordered else "ul"
            html.append(f'<{tag}>')
            while index < len(lines) and (match := re.match(pattern, lines[index].strip())):
                html.append(f'<li>{inline(match[1])}</li>')
                index += 1
            html.append(f'</{tag}>')
            continue
        else:
            paragraph = [lines[index]]
            while index + 1 < len(lines) and lines[index + 1].strip() and not re.match(r"^(?:#|\||>|- |\d+\. )", lines[index + 1].strip()):
                index += 1
                paragraph.append(lines[index])
            content = ''.join(inline(part.strip()) + ('<br>' if part.endswith('  ') else ' ') for part in paragraph)
            html.append('<p>' + content.rstrip() + '</p>')
        index += 1
    return '\n'.join(html)


STYLE = """
@font-face {font-family:Inter;src:url(../fonts/Inter-Latin.woff2)}
@font-face {font-family:Sora;src:url(../fonts/Sora-Latin.woff2)}
* {box-sizing:border-box}
body {margin:0;background:#fff;color:#24252a;font:17px/1.6 Inter,Arial,sans-serif}
main {max-width:1020px;padding:36px 32px 80px;margin:auto}
nav {display:flex;gap:20px;align-items:center;flex-wrap:wrap;margin-bottom:36px;font-size:14px}
a {color:inherit;text-underline-offset:4px}
button {background:#24252a;color:#fff;border:0;border-radius:5px;padding:8px 16px;font:inherit;cursor:pointer}
h1,h2,h3 {font-family:Sora,Arial,sans-serif;line-height:1.25;break-after:avoid}
h1 {font-size:32px;margin-top:42px} h2 {font-size:27px} h3 {font-size:23px;margin:34px 0 14px}
p {margin:14px 0} li {margin:8px 0} code {font-size:.9em;overflow-wrap:anywhere}
table {border-collapse:collapse;width:100%;margin:24px 0;font-size:15px;line-height:1.5}
th,td {padding:12px;text-align:left;vertical-align:top;border-bottom:1px solid #b9c3cc}
th {background:#eef1f4} tr {break-inside:avoid}
blockquote {margin:26px 0;padding:20px 24px;border-left:4px solid #24252a;background:#d9edf7;font-size:22px}
@media(max-width:680px) {
 main {padding:20px 20px 50px} h1 {font-size:27px} h3 {font-size:21px}
 table,tbody,tr,td {display:block} thead {display:none}
 tr {margin:18px 0;border:1px solid #b9c3cc}
 td::before {content:attr(data-label);display:block;font-weight:650;margin-bottom:4px}
 td:last-child {border-bottom:0}
}
@media print {
 @page {size:A4;margin:16mm} main {max-width:none;padding:0} nav {display:none}
 body {font-size:11pt} h1 {font-size:20pt} h3 {font-size:15pt} table {font-size:9pt}
 th {print-color-adjust:exact} a {text-decoration:none} blockquote {font-size:14pt}
}
"""


def learner_handouts(root):
    manifest = json.loads((root / "lesson/manifest.json").read_text(encoding="utf-8"))
    outputs = {}
    releases = []
    for item in manifest.get("handouts", []):
        source = root / "lesson/handouts" / item["source"]
        if source.parent != root / "lesson/handouts" or Path(item["id"]).name != item["id"]:
            raise ValueError("Expected a local learner handout filename")
        data = source.read_bytes()
        if hashlib.sha256(data).hexdigest() != item["sha256"]:
            raise ValueError(f"Learner release differs from its reviewed source: {item['id']}")
        title = escape(item["title"])
        target = "SPC-L01-CARRY-" + item["id"] if item["phase"] < 4 else "SLD-L02-06"
        html = f'''<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Class 2</title><style>{STYLE}</style>
<main><nav aria-label="Handout controls"><a href="../index.html#{target}">Presentation</a>
<a href="../lesson/handouts/{escape(item['source'])}" download>Download Markdown</a>
<button type="button" onclick="window.print()">Print handout</button></nav>
{markdown_html(data.decode('utf-8'))}</main></html>
'''
        filename = "handouts/" + item["id"] + ".html"
        outputs[root / filename] = html.encode("utf-8")
        releases.append({"phase": item["phase"], "title": item["title"], "href": filename})
    return outputs, releases
