# Class 2 build verification

## Lesson 2 · December 15, 2026

The [presentation](index.html) opens with the original cover and the revised three-part agenda. [From action boundaries to data boundaries](index.html#SLD-L02-01) follows at **3 / 53**. The [overview](qa/slide-overview.jpg) and [page guide](PAGE_BY_PAGE_README.md) use this order.

| Check | Result |
| --- | --- |
| Opening | The cover matched [the OSAN original](https://github.com/OsanGen/industrial-ai-governance-class-2/commit/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6) pixel for pixel at 1440, 390 and 320 px in Chromium and WebKit. The inspection cell now travels into the center of three stations. Next opens the first teaching page. |
| Content | The 44 teaching pages and five factory steps match the [previous release](https://github.com/OsanGen/industrial-ai-governance-class-2/commit/46318bbd8a10febdb72915cbb89b54039fa6a7c1) apart from the first teaching page’s backward link. That page also matched the previous screenshots at all three widths. All 292 teaching text IDs, 18 diagrams and 53 emphasis steps remain. |
| Navigation | Both browsers traversed 53 stops in both directions. The assignment handout is available from the first teaching page. |
| Speaker notes | All 53 stops matched the correct notes links. Both engines followed slide changes with public slide cues and a synthetic encrypted test file. The private instructor file is unchanged. |
| Print | Printing from Lesson 2 gave 51 distinct pages in Chromium. Both engines fit the five factory steps within the page height. The final two stops repeat earlier assignment pages. |
| Regression tests | Seven authoring tests passed. [Chromium](qa/results-chromium.json) and [WebKit](qa/results-webkit.json) each passed 230 layouts and 115 interaction checks, including the demo, clock, closing sequence, reduced motion and script-free links. |

## Repeat the checks

Use Node.js 20 or newer and the Playwright version pinned in `qa/`.

```sh
npm ci --prefix qa
npm exec --prefix qa -- playwright install chromium webkit
python3 -B build.py --check
python3 -B qa/test_authoring.py
node qa/verify.cjs --local /tmp/class2-chromium chromium
node qa/verify.cjs --local /tmp/class2-webkit webkit
```

Set `RENDER=1` to capture desktop and phone screenshots.

Current index.html SHA-256 is `79ae424b6eb5088c860bda1439d5783679bbea0c721792aa8a83382be0479b33`.

<details>
<summary>Historical checks for earlier releases and their original page numbers</summary>

## December 15, 2026 · OSAN teaching pages and interactive demo

The comparison baseline is [the published OSAN opening](https://github.com/OsanGen/industrial-ai-governance-class-2/commit/ddc1ea328ad4baa376bc98579d5628880c357b31). The results below cover the local release build. [All 63 stops](https://github.com/OsanGen/industrial-ai-governance-class-2/blob/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6/qa/slide-overview.jpg) · [Chromium](https://github.com/OsanGen/industrial-ai-governance-class-2/blob/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6/qa/results-chromium.json) · [WebKit](https://github.com/OsanGen/industrial-ai-governance-class-2/blob/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6/qa/results-webkit.json)

| Check | Result |
| --- | --- |
| Opening | The first two articles, opening assets and styles match the baseline byte for byte. Desktop and phone screenshots matched in both engines. WebKit resets the scroll position during capture, so the comparison also checked scroll reach separately and captured the complete content at the same width. |
| Lesson | All 357 teaching text IDs retained their text and page placement. The 63 stops, 64 cue steps, and 575 diagram IDs across 21 diagrams match the baseline. The speaker notes and handouts are unchanged. |
| Visual comparison | At 1440, 390 and 320 px, the 61 subsequent stops retain all visible wording in both engines. On phones the stream selector also shows the stream type or current proposal. Each stop shows the four OSAN colors. |
| Controls | Each browser passed 280 layouts and 127 interaction checks, including the five factory steps, navigation, reduced motion, print and script-free reading. Six authoring tests passed. |
| Print | The full lesson printed to 61 pages in Chromium. The two closing stops reuse the assignment pages. Each factory step fit within one 1280 × 720 page in both engines. |

## Earlier opening and carryover checks

The two opening pages build on the published r004 deck at `492ef1951d373ab74236020941c236551852f312`. On December 9, 2026, the local browser suite passed in Chromium 158.0.8127.18 and WebKit 27.2. [Local presentation](https://github.com/OsanGen/industrial-ai-governance-class-2/blob/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6/index.html) · [Overview of all 63 stops](https://github.com/OsanGen/industrial-ai-governance-class-2/blob/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6/qa/slide-overview.jpg) · [Published r004 baseline](https://github.com/OsanGen/industrial-ai-governance-class-2/commit/492ef1951d373ab74236020941c236551852f312)

## Cover and agenda

| Check | Result | Evidence |
| --- | --- | --- |
| Opening order | PASS | A bare URL opens the cover. Next opens the agenda and then A1. The 59 existing slide articles match the r004 baseline after accounting for their navigation links. |
| Shared artwork | PASS | The same inspection cell moves into a smaller agenda station through the existing shared transition. Reduced motion cuts directly to the complete page. |
| Phone fit | PASS | Both pages stack at 390 and 320 px. Label bounds, artwork containment and scroll reach passed. |
| Learner release | PASS | The opening is untimed. Printing from it includes the cover and agenda. Next from the agenda exposes the A1 handout and enters its existing setup. |
| Offline | PASS | HTML navigation traverses the cover, agenda, A1 and closing links with scripts disabled. |

## Speaker Notes

The 63-stop deck includes opening guidance for the cover and agenda and maps the following 61 stops to their supplied scripts. The hosted viewer decrypts those scripts in the instructor’s browser. Notes follow slide navigation through a same-origin browser channel. A standalone instructor viewer supports manual navigation. Phones open the feature from Tools.

## r005 carryover

The rendered comparison verifies six updated carryover pages and the same illustrations, slide order and closing stops. The two current opening pages remain part of the 63-stop deck. The student link on all ten carryover pages points to the existing r005 download site. Its Markdown matches the supplied ZIP byte for byte. [Activity download](https://stop-the-line-activity.oscarsangenai.chatgpt.site/)

The authoring tests and the desktop and compact browser checks passed in Chromium and WebKit. The private Markdown and JSON agree on the nine changed scripts. The other 52 entries and the Lesson 2 artifact fields match the prior notes. The hosted notes asset uses the existing instructor key. The activity still needs a target-model facilitation trial and classroom timing validation.

## Diagram corrections

| Fix | Stops | Result | Evidence |
| --- | --- | --- | --- |
| F01 | 06, 07 | PASS | Equal, independent GTL choices. The complete A1 diagram shows all five routes. |
| F02 | 17, 18 | PASS | The custom specimens show the five independent streams. The complete chapter diagram already grouped these streams in parallel. |
| F03 | 22 | PASS | Count and time/location converge on sensitive inference through “may reveal”. The chapter diagram repeats the relationship. |
| F04 | 23–25 | PASS | Edge-only stays inside its boundary. Conditional remote processing, restricted review and the hard stop have distinct marks. The three record fields remain separate. |
| F05 | 29 | PASS | Model capacity and permission/retention occupy separate panels in the page and chapter diagram. |
| F06 | 36 | PASS | Permission precedes the conditional destination. The chapter diagram has an independent gate on each secondary exit. |
| F07 | 38, 40 | PASS | The fallback stays local. Dotted responsibility annotations attach the owner to the relevant work or verification. |
| F08 | 55 | PASS | The canonical sentence uses “proposed outbound path.” Raw video stays local and the candidate event reaches the evidence gate. The demo comparison uses the same editable chapter diagram. |

## C01 · Camera case block

**PASS.** Before the change, the route warned about the general external service while still reporting Transfer held. Retention dropped the warning, and the matrix kept the conditional cloud gate. Now the selected raw camera proposal names the general external service and the effective boundary is Prohibited. Route and matrix report Use blocked, and retention shows the block beside the modeled existing copies. The matrix retains the restriction after reload.

Switching to a minimum event clears the route. If selected again, Controlled cloud on that minimum event remains held for verification. Vibration retains its separate controlled-cloud proposal.

## C02 · Activity timer

**PASS.** The Lesson 2 activity starts at 30:00 and the two roles pages share elapsed time. Entering the timeline caps the remaining time at 27:00. Reload and repeated visits preserve the capped deadline. From an expired run, Restart clock on page 57 starts 30:00 and preserves saved factory choices. Restarting from page 61 starts the 27-minute portion. This uses the existing timer implementation.

## Continuity and build

| Check | Result | Evidence |
| --- | --- | --- |
| Teaching coverage | PASS | All 356 canonical text elements match the r004 wording and their original article IDs. Each closing stop reuses its original assignment page. |
| Navigation | PASS | The 63 unique stop keys include the two opening stops and all 61 r004 stops in order. Next and Previous traverse both directions. Both closing direct links and the older A2 continuation work. |
| Layout | PASS | Each engine passed 280 layouts for the cover, agenda and 54 teaching pages across presentation view, desktop and narrow phones. |
| Shared views | PASS | In each engine, nine affected complete chapter diagrams rendered 175 labeled objects with zero clipped or overlapping labels. Both sample artwork references on page 17 painted in each engine. |
| Cues and motion | PASS | All 64 page-specific cue steps, static fallback, 180 ms cue styling, 340 ms artwork transitions, reduced motion and rapid input passed. |
| Learner releases | PASS | A1, A2, A3 and the assignment open at their existing phases. The four Markdown source hashes, generated handouts, initial record prompts and shared 30-minute allocations match the baseline. |
| Offline and print | PASS | Direct file navigation, script-free controls, all five factory fallbacks and phase-appropriate printing passed. The retained three PNGs load with contain placement. |
| Authoring | PASS | The generated build is current. Five authoring regressions passed, including clean rebuilds, case updates and rejection of incomplete inputs. |

Each engine passed **127 interaction checks** and **280 layouts** with zero errors. [Chromium results](https://github.com/OsanGen/industrial-ai-governance-class-2/blob/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6/qa/results-chromium.json) · [WebKit results](https://github.com/OsanGen/industrial-ai-governance-class-2/blob/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6/qa/results-webkit.json) · [Page guide](https://github.com/OsanGen/industrial-ai-governance-class-2/blob/f368acd6dc3ebdbe4ea263cccaf0c378795d5de6/PAGE_BY_PAGE_README.md)

Set `RENDER=1` to capture desktop and phone screenshots. The original r003 package records the source baseline. Compare this revision with the editable local sources and the single specified copy replacement.

| File | SHA-256 |
| --- | --- |
| r004 correction handoff | `c390f655bd3cc7a2d51d703a9eee98056c31b65db64b87104529fa666aa60570` |
| Earlier opening build | `fc0cf07f9ae5b8d2481bd44f2fc2011ef0977f80584d3e4de1e3ecb71f9a956a` |
| December 15 OSAN index.html | `7e6d7df6de315a6579f20d79f4f3f5144e06ae696a8913e30deb48ebafde88ba` |

</details>
