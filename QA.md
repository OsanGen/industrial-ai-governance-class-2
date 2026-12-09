# Class 2 r004 build verification

The local revision starts from the published r003 build at `743e742cffb5b0bccf47b0155c684acd77847352` and combines the eight targeted corrections with the OSAN artwork pass. On December 9, 2026, the checked-in browser scripts passed in Chromium 158.0.8127.18 and WebKit 27.2. [Presentation](index.html) · [Overview of all 61 stops](qa/slide-overview.jpg) · [Published baseline](https://github.com/OsanGen/industrial-ai-governance-class-2/commit/743e742cffb5b0bccf47b0155c684acd77847352)

## Diagram corrections

| Fix | Stops | Result | Evidence |
| --- | --- | --- | --- |
| F01 | 04, 05 | PASS | Equal, independent GTL choices. The complete A1 diagram shows all five routes. |
| F02 | 15, 16 | PASS | The custom specimens show the five independent streams. The complete chapter diagram already grouped these streams in parallel. |
| F03 | 20 | PASS | Count and time/location converge on sensitive inference through “may reveal”. The chapter diagram repeats the relationship. |
| F04 | 21–23 | PASS | Edge-only stays inside its boundary. Conditional remote processing, restricted review and the hard stop have distinct marks. The three record fields remain separate. |
| F05 | 27 | PASS | Model capacity and permission/retention occupy separate panels in the page and chapter diagram. |
| F06 | 34 | PASS | Permission precedes the conditional destination. The chapter diagram has an independent gate on each secondary exit. |
| F07 | 36, 38 | PASS | The fallback stays local. Dotted responsibility annotations attach the owner to the relevant work or verification. |
| F08 | 53 | PASS | The canonical sentence uses “proposed outbound path.” Raw video stays local and the candidate event reaches the evidence gate. The demo comparison uses the same editable chapter diagram. |

## C01 · Camera case block

**PASS.** Before the change, the route warned about the general external service while still reporting Transfer held. Retention dropped the warning, and the matrix kept the conditional cloud gate. Now the selected raw camera proposal names the general external service and the effective boundary is Prohibited. Route and matrix report Use blocked, and retention shows the block beside the modeled existing copies. The matrix retains the restriction after reload.

Switching to a minimum event clears the route. If selected again, Controlled cloud on that minimum event remains held for verification. Vibration retains its separate controlled-cloud proposal.

## C02 · Activity timer

**PASS.** The opener starts at 30:00 and the two roles pages share elapsed time. Entering the timeline caps the remaining time at 27:00. Reload and repeated visits preserve the capped deadline. From an expired run, Restart clock on page 55 starts 30:00 and preserves saved factory choices. Restarting from page 59 starts the 27-minute portion. This uses the existing timer implementation.

## Continuity and build

| Check | Result | Evidence |
| --- | --- | --- |
| Teaching coverage | PASS | Fresh baseline and revised desktop traversals matched all 356 canonical IDs, their page placement and text, with the single F08 replacement. Each closing stop reuses its original assignment page. |
| Navigation | PASS | The 61 unique stop keys match the baseline order. Next and Previous traverse both directions. Both closing direct links and the older A2 continuation work. |
| Layout | PASS | Each engine passed 270 teaching-page layouts across presentation view, desktop and narrow phones. The 13 patch pages were captured at desktop and 390 px phone widths in both revisions. |
| Shared views | PASS | In each engine, nine affected complete chapter diagrams rendered 175 labeled objects with zero clipped or overlapping labels. Both sample artwork references on page 15 painted in each engine. |
| Cues and motion | PASS | All 64 page-specific cue steps, static fallback, 180 ms cue styling, 340 ms artwork transitions, reduced motion and rapid input passed. |
| Learner releases | PASS | A1, A2, A3 and the assignment open at their existing phases. The four Markdown source hashes, generated handouts, initial record prompts and shared 30-minute allocations match the baseline. |
| Offline and print | PASS | Direct file navigation, script-free controls, all five factory fallbacks and phase-appropriate printing passed. The retained three PNGs load with contain placement. |
| Authoring | PASS | The generated build is current. Five authoring regressions passed, including clean rebuilds, case updates and rejection of incomplete inputs. |

Each engine passed **121 interaction checks** and **270 layouts** with zero errors. [Chromium results](qa/results-chromium.json) · [WebKit results](qa/results-webkit.json) · [Page guide](PAGE_BY_PAGE_README.md)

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

Set `RENDER=1` to capture desktop and phone screenshots. The original r003 package verifies the published baseline. Compare this revision with the editable local sources and the single specified copy replacement.

| File | SHA-256 |
| --- | --- |
| r004 correction handoff | `c390f655bd3cc7a2d51d703a9eee98056c31b65db64b87104529fa666aa60570` |
| Assembled index.html | `e06597121f6c5df43a80be02ef1673f577a746814f8be2ba28805081b4bd4477` |

The release commit is the rollback unit. Reverting that commit through the existing Pages workflow restores the r003 baseline at the head of the release.
