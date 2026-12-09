# Class 2 build verification

On December 9, 2026, the illustrated teaching deck passed in Chromium 158.0.8127.18 and WebKit 27.2. Its 21 source slides produce 54 teaching pages, five factory screens, and two closing assignment pages. [Visual overview of the 54 teaching pages](qa/slide-overview.jpg)

| Check | Observed result |
| --- | --- |
| Teaching coverage | All 337 original text elements appear exactly once across the teaching pages with their complete wording and stable IDs. This includes definitions, table entries, decision prompts, and source notes. |
| Sequence and links | The storyboard defines all 54 teaching pages. All 21 original slide links open the first page of their chapter. Continuation links open their own page. |
| Layout | All 270 teaching-page and viewport combinations passed in each engine. The five viewports were 1280 × 720 in presentation view, 1280 × 800, 960 × 600, 390 × 844, and 320 × 640. Checks covered clipped text, intersecting text, artwork containment, and horizontal overflow. |
| Visual review | Reviewed the complete desktop overview and detailed warehouse, consequence, component, timeline, and phone layouts. Each teaching page includes an illustration or explanatory visual. |
| Original materials | All four PNGs match the original hashes. All 21 editable teaching diagrams retain their specified objects and open from each associated teaching page. Both bundled fonts load offline. |
| Presenter cues | The 42 original source cue definitions supply 64 page-specific emphasis steps. Every step targeted its visible source group and cleared correctly. |
| Navigation | The same two controls traverse all 61 stops forward and backward, including both closing assignment pages after reload. Both controls remain anchored. |
| Motion | Verified the directional glide, warehouse move into and out of its offline boundary, defect-image move into its transfer gate, and inspection-machine move into and out of the workbench. Reduced motion bypasses shared transitions. Missing native transition support uses the regular glide. |
| Factory case | Next alone produces five labeled reference routes. Learner edits, all boundary categories, representation changes, retention windows, the triage matrix, and group evidence remain usable. Earlier saved choices also load. |
| Phones | Every teaching page fits the 390 px and 320 px layouts. Source notes remain reachable. All five factory stages retain visible navigation, and matrix selection brings the evidence discussion into view. |
| Activity | The two slide 17 pages share one 30-minute clock. Slide 18 caps the remaining activity at 27 minutes. The timeline and both report pages preserve elapsed time across navigation and reload. Expiry leaves the current page visible. |
| Offline and print | The entrypoint loads directly from disk. Print and script-free reading include all 337 teaching texts and the five worked factory screens. Plain HTML links traverse the five opening pages and both closing assignment pages. The factory fallback also works with its interactive script missing. |
| Build | A standard Python build and the original ZIP build produce the same entrypoint. A clean source checkout reproduces the page. The build rejects missing or repeated teaching text before replacing the published output. |

Each engine passed 89 interaction checks and all 270 page layouts. The source workflow passed four regression tests covering clean builds, stale output detection, changes to source and case order, missing teaching copy, and missing cue groups. [Chromium results](qa/results-chromium.json) · [WebKit results](qa/results-webkit.json)

## Repeat the browser checks

Use Node.js 20 or newer and the Playwright version pinned in `qa/`. Install the test dependencies from the repository root.

```sh
npm ci --prefix qa
npm exec --prefix qa -- playwright install chromium webkit
```

Build and verify the lesson from the checked-in sources.

```sh
python3 build.py --check
python3 qa/test_authoring.py
node qa/verify.cjs --local /tmp/class2-checks chromium
node qa/verify.cjs --local /tmp/class2-checks webkit
```

Each browser run writes a JSON report. Set `RENDER=1` to capture desktop and phone screenshots. The suite also accepts an extracted original handoff directory in place of `--local` when an independent text contract is available.

## Build identity

| File | SHA-256 |
| --- | --- |
| Original r002 handoff ZIP | `8858e68e57a025d693d00b3ef0609edc99e65032a4b83ad4ea1684f37d677440` |
| Assembled index.html | `7063045f1303d145bb2f79bf6bfc74354f31bad08a4cdfd1d4f73476337cc4ca` |
