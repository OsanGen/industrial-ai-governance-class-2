"""Compose teaching pages from the lesson's original, individually identified content."""

import copy
import json
from dataclasses import dataclass, field
from html import escape
from html.parser import HTMLParser

from .visuals import visual_html


VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}


@dataclass
class Node:
    tag: str
    attrs: dict = field(default_factory=dict)
    children: list = field(default_factory=list)

    def all(self):
        yield self
        for child in self.children:
            if isinstance(child, Node):
                yield from child.all()

    def find(self, **attrs):
        return next(node for node in self.all() if all(node.attrs.get(k) == v for k, v in attrs.items()))

    def text(self):
        return "".join(child.text() if isinstance(child, Node) else child for child in self.children)

    def html(self):
        attrs = "".join(f' {key}' if value is None else f' {key}="{escape(value, quote=True)}"'
                        for key, value in self.attrs.items())
        start = f"<{self.tag}{attrs}>"
        if self.tag in VOID:
            return start
        return start + "".join(child.html() if isinstance(child, Node) else escape(child)
                               for child in self.children) + f"</{self.tag}>"


class ArticleParser(HTMLParser):
    def __init__(self, html):
        super().__init__(convert_charrefs=True)
        self.root = Node("fragment")
        self.stack = [self.root]
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        node = Node(tag, dict(attrs))
        self.stack[-1].children.append(node)
        if tag not in VOID:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if self.stack[-1].tag != tag:
            raise ValueError(f"Unexpected closing tag {tag} in the lesson source")
        self.stack.pop()

    def handle_data(self, text):
        self.stack[-1].children.append(text)


def content_nodes(article):
    return {node.attrs["id"]: node.text() for node in article.all()
            if "copy" in node.attrs.get("class", "").split()}


def reflow(node):
    """Keep IDs and words while allowing the teaching layout to control geometry."""
    for item in node.all():
        item.attrs.pop("style", None)
        item.attrs.pop("data-box-height", None)
        classes = item.attrs.get("class", "").split()
        item.attrs["class"] = " ".join(c for c in classes if c not in {"placed", "bullet"})
        if "bullet" in classes:
            item.attrs["hidden"] = ""
    return node


def table_excerpt(block, rows, first):
    """Render complete table rows as readable terms and values on a teaching page."""
    table = next(node for node in block.all() if node.tag == "table")
    table_rows = [node for node in table.all() if node.tag == "tr"]
    group_id = block.attrs["id"]
    suffix = "" if first else "-part-" + "-".join(map(str, rows))
    result = Node("section", {"id": group_id + suffix, "class": "group table-story",
                             "data-group": None, "data-origin-group": group_id})
    if first:
        for node in block.children:
            if isinstance(node, Node) and node.tag == "h2":
                result.children.append(copy.deepcopy(node))
        labels = copy.deepcopy(table_rows[0])
        labels.tag = "div"
        labels.attrs = {"class": "table-labels"}
        for cell in labels.children:
            if isinstance(cell, Node):
                cell.tag = "span"
                cell.attrs.pop("scope", None)
        result.children.append(labels)
    terms = Node("dl")
    for index in rows:
        row = copy.deepcopy(table_rows[index])
        pair = Node("div", {"class": "term-pair"})
        cells = [c for c in row.children if isinstance(c, Node)]
        cells[0].tag = "dt"
        cells[0].attrs.pop("scope", None)
        pair.children.append(cells[0])
        for cell in cells[1:]:
            cell.tag = "dd"
            pair.children.append(cell)
        terms.children.append(pair)
    result.children.append(terms)
    return reflow(result)


def select_block(article, sid, ref, used):
    spec = ref if isinstance(ref, dict) else {"block": ref}
    name = f'{sid}__block_{spec["block"]:02}'
    block = copy.deepcopy(article.find(id=name))
    first = name not in used
    used.add(name)
    block.attrs["data-origin-group"] = name
    if "table" in block.attrs["class"].split():
        count = sum(node.tag == "tr" for node in block.all()) - 1
        return table_excerpt(block, spec.get("rows", list(range(1, count + 1))), first)
    if "items" in spec:
        items = [c for c in block.children if isinstance(c, Node) and c.tag == "li"]
        block.children = [items[i - 1] for i in spec["items"]]
        if not first:
            block.attrs["id"] += "-part-" + "-".join(map(str, spec["items"]))
    return reflow(block)


@dataclass
class TeachingPage:
    id: str
    source: str
    label: str
    html: str


def chapter_pages(slide, specs):
    original = ArticleParser(slide.html).root
    article = next(node for node in original.all() if node.tag == "article")
    sid = slide.meta.id
    expected = content_nodes(article)
    output = []
    used = set()
    for index, spec in enumerate(specs):
        pid = sid if index == 0 else f"{sid}-p{index + 1:02}"
        heading_id = pid + "__page-title"
        title = spec.get("title", slide.meta.title)
        short = slide.meta.short + (f" · {index + 1}/{len(specs)}" if len(specs) > 1 else "")
        root = Node("article", {"id": pid, "class": "slide story-slide", "data-source": sid,
                               "data-short": short, "data-part": str(index + 1),
                               "data-parts": str(len(specs)), "aria-labelledby": heading_id,
                               "style": article.attrs["style"]})
        eyebrow = reflow(copy.deepcopy(article.find(id=sid + "__eyebrow")))
        if index:
            eyebrow.attrs = {"class": "story-eyebrow"}
        else:
            eyebrow.attrs["class"] = "copy story-eyebrow"
        header = Node("header", {"class": "story-header"}, [eyebrow])
        if index == 0:
            heading = reflow(copy.deepcopy(article.find(id=sid + "__heading")))
            if title == slide.meta.title:
                heading_id = heading.attrs["id"]
                root.attrs["aria-labelledby"] = heading_id
                header.children.append(heading)
            else:
                heading.tag = "p"
                heading.attrs["class"] = "copy chapter-title"
                header.children.extend([heading, Node("h1", {"id": heading_id, "class": "heading", "tabindex": "-1"}, [title])])
        else:
            header.children.append(Node("h1", {"id": heading_id, "class": "heading", "tabindex": "-1"}, [title]))
        # Keep original heading text and IDs, including when an author retitles a page.
        title_node = header.children[-1]
        phrase = spec.get("highlight")
        if phrase and len(title_node.children) == 1 and isinstance(title_node.children[0], str):
            before, match, after = title_node.children[0].partition(phrase)
            if match:
                title_node.children = [before, Node("mark", children=[match]), after]
        root.attrs["data-station"] = str(specs[0]["station"])
        root.children.append(header)
        blocks = [select_block(article, sid, ref, used) for ref in spec["blocks"]]
        if index == len(specs) - 1:
            decision = reflow(copy.deepcopy(article.find(id=sid + "__decision")))
            blocks.append(decision)
        body = Node("div", {"class": "story-body"}, blocks)
        visual = spec["visual"]
        root.attrs["data-visual"] = visual["kind"]
        if "share" in visual:
            root.attrs["data-share"] = visual["share"]
        if "minutes" in spec:
            root.attrs["data-minutes"] = str(spec["minutes"])
        if "layout" in spec:
            root.attrs["class"] += " " + spec["layout"]
        main = Node("div", {"class": "story-main"}, [body])
        if visual["kind"] == "source":
            names = {f'{sid}__block_{number:02}' for number in visual["blocks"]}
            source_visual = [node for node in blocks if node.attrs.get("data-origin-group") in names]
            if len(source_visual) != len(names):
                raise ValueError(f"{pid} refers to missing source blocks for its visual")
            body.children = [node for node in blocks if node not in source_visual]
            main.children.append(Node("figure", {"class": "story-art visual-source", "aria-label": visual["alt"]}, source_visual))
        root.children.append(main)
        footer = reflow(copy.deepcopy(article.find(id=sid + "__source")))
        if index:
            footer.attrs = {"class": "source story-source"}
        else:
            footer.attrs["class"] = "copy source story-source"
        root.children.append(footer)
        groups = [node for node in main.all() if "data-group" in node.attrs]
        cues = []
        for cue in slide.meta.cues:
            targets = [g.attrs["id"] for g in groups if g.attrs.get("data-origin-group", g.attrs["id"]) in cue]
            if targets:
                cues.append(targets)
        root.attrs["data-cues"] = json.dumps(cues)
        html = root.html()
        if visual["kind"] != "source":
            marker = body.html()
            html = html.replace(marker, marker + visual_html(visual, pid, slide.diagram), 1)
        output.append(TeachingPage(pid, sid, short, html))
    actual = {}
    for page in output:
        parsed = ArticleParser(page.html).root
        ids = [node.attrs["id"] for node in parsed.all() if "id" in node.attrs]
        if len(ids) != len(set(ids)):
            raise ValueError(f"{page.id} repeats an element ID")
        nodes = content_nodes(parsed)
        if actual.keys() & nodes.keys():
            raise ValueError(f"{sid} repeats teaching text on more than one page")
        actual.update(nodes)
    if actual != expected:
        missing = expected.keys() - actual.keys()
        added = actual.keys() - expected.keys()
        changed = [key for key in expected.keys() & actual.keys() if expected[key] != actual[key]]
        raise ValueError(f"{sid} storyboard coverage failed. Missing {sorted(missing)}, added {sorted(added)}, changed {changed}")
    return output


def teaching_pages(root, lesson):
    path = root / "lesson" / "storyboard.json"
    if not path.exists():
        return {sid: [TeachingPage(sid, sid, slide.meta.short, slide.html)] for sid, slide in lesson.slides.items()}
    storyboard = json.loads(path.read_text(encoding="utf-8"))
    if storyboard.keys() != lesson.slides.keys():
        raise ValueError("Each lesson slide needs a storyboard entry")
    return {sid: chapter_pages(slide, storyboard[sid]) for sid, slide in lesson.slides.items()}
