# Class 2 build verification

On December 8, 2026, the local HTML presentation passed its browser checks in Chromium 158.0.8127.18 and WebKit 27.2. All 21 screens were rendered in each engine at 1280 × 720, 960 × 600 and 390 × 844. The first viewport used presentation view at native slide size. The third used the scrolling phone layout. [Visual overview of all 21 screens](qa/slide-overview.jpg)

| Check | Observed result |
| --- | --- |
| Screen order and copy | The three Lesson 1 carryover IDs precede all 18 Lesson 2 IDs. All 337 text elements matched the handoff, including the visible decision prompts and source notes. |
| Browser layout | All 126 combinations of screen, viewport and browser passed. Measurements covered glyph bounds, cell boundaries, intersecting text, split words, illustration containment and phone overflow. Every phone slide could scroll to its source note. |
| Visual inspection | Reviewed all 21 Chromium slides at native size, their smaller layouts and their companion diagrams. Widened two desktop label columns to fit “Consequence” on A1 and “Prohibited” on slide 13 at the specified font sizes. |
| Typography and color | Both embedded fonts loaded offline. Chromium reported rendered Sora heading glyphs and Inter body glyphs. The lowest calculated text contrast among the specified ink and muted text colors on the five permitted backgrounds was 4.806 to 1. |
| Accent and artwork | Each slide uses its assigned pastel. The four PNGs matched the supplied SHA-256 digests. Slide 15’s launch button fits between its machine illustration and decision prompt. |
| Editable content | The deck contains native HTML text, lists and 13 tables. All 21 diagrams exposed their specified SVG objects. Changing a text label and a shape dimension in each open diagram changed its measured geometry. |
| Presenter cues | Exercised all 42 cues, replay and clearing. Each cue targeted the specified groups with a 2 px outline and a 180 ms transition. Reduced motion applied the same outline immediately. The full teaching copy stayed visible. |
| Navigation and static reading | Tested keyboard navigation, visible Tab focus, direct slide selection and browser Back. Returning to a screen cleared its emphasis. The print layout and script-free reading view both exposed all 21 screens. |
| Interactive demo | Both browsers launched all five steps from slide 15. Selecting each stream changed its collection purpose, sample record, direct exposure and inferred exposure. All four routing categories worked. Changing a representation reopened its route. |
| Retention and decisions | The slider modeled 24 samples per store at one day and 720 at 30 days. Separate stream windows and routes survived reload. The final matrix carried each choice into the decision, risk, safeguard and evidence discussion. |
| Demo handoff and fallback | The matrix returned to slide 16 and reopened during the activity. Browser Back and direct step links worked. A build with the interactive script removed still offered the original two-panel review and continued to slide 16. |
| Demo phone layout | All five steps fit 390 px and 320 px widths. The forward action stayed in view. Selecting a matrix row brought its discussion and evidence into view. |
| Activity and closing | A controlled browser clock showed 30 minutes on slide 17, 29 after one minute in the demo, and 27 after the roles round. Back navigation and reload preserved the elapsed time. Expiry left slide 18 visible until the presenter returned to slide 6. |
| Local operation and rebuild | The entrypoint loaded directly from disk. Both browser runs completed without an external request. A clean Python build from the original ZIP reproduced the entrypoint and all four illustration files byte for byte. |

The screenshots and checks cover the browser presentation and the fictional Meridian demo. Open the production entry points directly. [Slide 15](https://osangen.github.io/industrial-ai-governance-class-2/#SLD-L02-15) · [What Leaves the Factory?](https://osangen.github.io/industrial-ai-governance-class-2/#VDM-L02-S01)

## Repeat the browser checks

The verification script uses Node.js and Playwright. The recorded runs used Playwright 1.65.0 with its Chromium and WebKit engines. From the presentation folder, pass the extracted handoff directory and a separate evidence directory.

```sh
RENDER=1 node qa/verify.cjs /path/to/extracted-handoff /path/to/chromium-evidence chromium
node qa/verify.cjs /path/to/extracted-handoff /path/to/webkit-evidence webkit
```

Each run writes a JSON result with per-screen checks. Setting `RENDER=1` also saves slide, diagram and responsive screenshots. [Chromium results](qa/results-chromium.json) · [WebKit results](qa/results-webkit.json)

## Build identity

| File | SHA-256 |
| --- | --- |
| Original r002 handoff ZIP | `8858e68e57a025d693d00b3ef0609edc99e65032a4b83ad4ea1684f37d677440` |
| Assembled index.html | `bb715722740b25ea31cb7185e27020b5ddfcf60ad58daa89c42f1c3f118315c7` |
