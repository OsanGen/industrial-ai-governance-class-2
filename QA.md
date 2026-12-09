# Class 2 r003 build verification

On December 9, 2026, the r003 revision passed in Chromium 158.0.8127.18 and WebKit 27.2. The 21 source chapters produce 54 teaching pages, five factory screens and two closing assignment pages. The revision was prepared from `11bfdab` using `codex/r003-content-adjustments`. The entrypoint is [index.html](index.html). [Visual overview of all teaching pages](qa/slide-overview.jpg)

| Check | Observed result |
| --- | --- |
| Package | The supplied read-only validator passed all 21 contracts, eight replacements, 13 retained chapters, 43 source cues, three illustrations and four exact learner releases. All 89 indexed files matched their identities. |
| Teaching coverage | All 356 canonical r003 text elements appear exactly once across the teaching pages, with exact wording and stable IDs. The browser checks used the independent r003 contract from the extracted adjustment package. |
| Revision scope | The 13 retained HTML chapters and SVG diagrams are byte-identical to baseline. The factory case and interactive runtime are also byte-identical. Eight revised HTML chapters and diagrams match the new copy and mechanism references. |
| Opening sequence | Five A1 pages, two A2 pages and three A3 pages retain ten opening stops. Pacing follows 3 + 7, 5 + 7, and 3 + 3 + 2 minutes. A3 proceeds through shareback, one provisional A2 consequence judgement and independent exit. |
| Visuals | Reviewed all 54 desktop pages, detailed opening, definition, assignment, exit and phone pages, and the six-block learner record. Workers and AMRs replace the retired forklift image. Three retained PNGs match their supplied hashes and use contain placement. |
| Layout | All 270 page and viewport combinations passed in each browser. The five layouts were 1280 × 720 in presentation view, 1280 × 800, 960 × 600, 390 × 844 and 320 × 640. Checks covered glyph bounds, text intersections, source-note reachability, artwork containment and horizontal overflow. |
| Diagrams and fonts | Required native diagram objects open from each teaching page. All eight revised full-size diagrams passed text bounds and overlap checks in both engines. A1's schematic uses actual editable elements from the revised panel. Both bundled fonts load offline in the presentation and learner handouts. |
| Presenter cues | The 43 canonical cue definitions supply 64 page-specific steps. Every step targets its visible source groups and clears correctly, including groups used as the page's main visual. The 180 ms ease-out, 2 px charcoal emphasis was verified directly. |
| Motion | Revised pages open fully visible. Returning restores their static state, and explicit replay starts the cue. Reduced motion makes emphasis instantaneous. Retained component-to-gate and inspection-machine transitions, ordinary glides, rapid input and transition fallback passed. |
| Navigation | Next and Previous traverse all 61 stops in both directions. Controls stay anchored. All 21 chapter links open their first page. The former A2 third-page URL opens the revised-record page, including with scripts disabled. |
| Learner releases | Tools opens A1, A2, A3 or the assignment handout for the current phase. All four Markdown sources match their supplied hashes. The initial release includes six blank record blocks and excludes A2's workflow details. Generated learner pages exclude the instructor key and fit a phone. |
| Print and offline | Printing during the opening excludes later phases. At Lesson 2, all 356 teaching texts and five factory fallback screens are printable. Script-free Next/Previous and handout links work, including the old A2 alias. The entire presentation and handouts load from disk. |
| Factory case | The five worked routes, learner edits, boundary choices, representation changes, retention controls and triage matrix passed. Saved choices and older storage formats load. The script-missing static fallback remains usable. |
| Lesson 2 activity | Both slide 17 pages share the 30-minute deadline. Slide 18 caps the remainder at 27 minutes. Navigation and reload preserve elapsed time, and expiry leaves the current page visible. Both revised slide 6 pages appear at closing. |
| Build | Standard, extracted-r003 and ZIP-r003 checks produce the same entrypoint. Five authoring regressions passed, including clean rebuilds, edits, reordered demo stages, incomplete content, broken cue references and altered learner-release rejection before replacing existing output. |

Each browser passed 116 interaction checks and 270 page layouts with zero errors. [Chromium results](qa/results-chromium.json) · [WebKit results](qa/results-webkit.json)

## Repeat the browser checks

Use Node.js 20 or newer and the Playwright version pinned in `qa/`.

```sh
npm ci --prefix qa
npm exec --prefix qa -- playwright install chromium webkit
python3 build.py --check
python3 qa/test_authoring.py
node qa/verify.cjs --local /tmp/class2-chromium chromium
node qa/verify.cjs --local /tmp/class2-webkit webkit
```

For an independent copy and diagram comparison, pass the extracted r003 package root in place of `--local`. Set `RENDER=1` to capture desktop and phone screenshots. Verify the original adjustment ZIP with `python3 build.py --check /path/to/spc_l02_20261209_r003__CODEX_ADJUSTMENTS.zip`. Run the package's own `VALIDATE_HANDOFF.py` from its extracted root outside this served checkout.

## Build identity

| File | SHA-256 |
| --- | --- |
| r003 adjustment ZIP | `cf80fa0285bea868c50ce780e4aa10971947d230e6a72d7f62e5fa1622fa4bd0` |
| Original r002 rollback ZIP | `8858e68e57a025d693d00b3ef0609edc99e65032a4b83ad4ea1684f37d677440` |
| Assembled index.html | `01e32dcc257e265491772a0f98955831e0ed46ba4e4bf12f2ccae885c59fe59b` |

The instructor master, reasoning key, source PDF and rollback package are held outside this checkout. The exact assignment workload, due date, live LMS destination and overall class duration remain instructor inputs. The verification covers the local renderer and interaction. Classroom delivery, learner outcomes and company artifact review require actual observation.
