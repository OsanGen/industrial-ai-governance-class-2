# Class 2 · Industrial AI Governance

Class 2 opens with the factory introduction and a three-part agenda. The first teaching slide is [From action boundaries to data boundaries](https://osangen.github.io/industrial-ai-governance-class-2/#SLD-L02-01). Open the [published course site](https://osangen.github.io/industrial-ai-governance-class-2/) or keep the checkout together and open the [local presentation](index.html).

The [page-by-page guide](PAGE_BY_PAGE_README.md) records the displayed text, visuals, timing and motion for all 53 stops, including the interactive factory variants.

## Present the lesson

Use **Next** and **Previous** to move through the two opening screens, 44 teaching pages from 18 chapters, five factory screens and two closing assignment pages. **Tools → Learner handout** opens the [assignment handoff](handouts/assignment.html) starting on screen 3.

**Slides** opens the index, and **Tools** contains presenter controls. Original slide links open the first page of their chapter. A continuation such as `#SLD-L02-13-p02` opens that page directly. On phones, scroll within a page to reach its source note. The two navigation buttons stay anchored below the reading area.

| Control | Keyboard |
| --- | --- |
| Previous or next slide | Left or Right arrow, Page Up or Page Down |
| First or last screen | Home or End |
| Advance the emphasis cue, then clear the final cue | Space or C |
| Replay the cues from the first emphasis | R |
| Open or close the teaching diagram | D |
| Close the diagram or clear emphasis | Escape |
| Enter or exit presentation view | F |

The 36 source cue sets supply 53 emphasis steps across the 44 teaching pages. The teaching copy is visible when each page opens. Optional cues use a 2 px charcoal outline over 180 ms with ease-out timing. **Diagram** opens the editable visual for that chapter. **Actual size** lets readers inspect its labels on a smaller display.

The machines on stops 3–53 move automatically. **Next** and **Previous** carry the class through all five worked examples and the closing assignment. Each page shows its full teaching text on arrival. **Tools → Pause animation** freezes the models while the activity clock continues. Reduced motion, printing and script-free reading use the original still illustrations.

Slides 1, 2, 6, 14 and 17 present their text without an entry transition. Other pages use a short directional glide or a shared illustration transition. The component moves from its crop to the held transfer gate. The inspection machine moves into the factory workbench. Record samples, control states, numbers and evidence prompts remain editable.

## Speaker Notes

Open the private instructor link and click **Speaker Notes**. On a phone, choose **Tools → Speaker Notes**. Look for **Synced to presentation** in the second tab. Share only the presentation tab with the class. Read each slide aloud first, then read its private script and advance. V5 displays **Script unavailable** if the private file cannot be verified. Retry from the instructor link or select **Open private V5 Markdown**. Only the matching slide backup is accepted. It stays in this tab and covers the 43 slide screens. The original instructor session includes the other ten.

Use **Next** and **Previous** in the presentation. The second tab follows the current stop, including the two closing visits. It opens each script at the top. Stops 01–38, 44–46 and 52–53 show only the spoken script, position and connection status. The five factory pages and five activity pages retain their original presenter guidance. If the presentation disconnects, a manual slide menu appears.

The instructor link carries a key in the URL fragment. The browser removes it from the address bar. The presentation and its notes tab keep access in their own session storage. The hosted file is encrypted. The synchronization channel carries only navigation state.

Keep the instructor link, key, and unencrypted files outside the checkout. For revisions, merge the scripts into the existing encrypted archive with the Class 2 notes package and the existing key. Preserve both opening records, the ten demo and activity records and the two distinct closing scripts. Run `node qa/check-notes.cjs BASE_URL KEY_FILE PRIVATE_SLIDE_NOTES_JSON chromium` and repeat with `webkit` to verify the instructor and public views.

## What Leaves the Factory?

Slide 15 has an introduction and an observation page. After the observation page, five presses of **Next** take the class through the worked factory example to its triage matrix. One more opens slide 16. **Previous** retraces every page. [Slide 15](https://osangen.github.io/industrial-ai-governance-class-2/#SLD-L02-15) · [Observation page](https://osangen.github.io/industrial-ai-governance-class-2/#SLD-L02-15-p02) · [Factory walkthrough](https://osangen.github.io/industrial-ai-governance-class-2/#VDM-L02-S01)

The default walkthrough follows the camera, compares the two outbound proposals and presents five completed rows. The controls below are optional.

1. Select one of five inputs to the fictional Meridian inspection cell and examine its collection purpose.
2. Switch between the raw record and its minimum-data form. Compare what each reveals directly and what someone could infer.
3. Choose an edge-only, controlled-cloud, restricted or prohibited route for each representation. Changing the representation reopens its route.
4. Adjust each stream’s retention window from 1 to 30 days. The classroom model counts one hypothetical sample per hour in one store. Review the possible copies and the controls each route requires.
5. Read the five proposed boundaries in the **Edge-vs-Cloud Telemetry Triage Matrix**. Each row identifies a worked example or a learner edit. Select a row to discuss its decision, risk, safeguard and evidence gap.

For Meridian's stated purpose, the continuous raw worker-facing camera proposal to a general external service is blocked. The gate reports **Use blocked** through routing, retention and the matrix. A smaller camera event reopens the route decision and any controlled-cloud proposal still needs evidence.

Learner changes stay in the current browser tab and survive reloads when session storage is available. The example windows of one to seven days illustrate the lesson’s retention model. Arrow keys operate a focused slider or radio group. The five worked screens, observation questions and comparison diagrams are built into the HTML and remain available offline, including with scripts disabled.

## Facilitate the activity

The Lesson 2 activity clock starts at 30 minutes on slide 17. Moving to slide 18 closes the three-minute roles round and leaves up to 27 minutes for the remaining rounds. Going back preserves elapsed time. Browsers with session storage also preserve the clock when the tab reloads. The two slide 17 pages share the same running clock. Slide 18 presents the timeline, then the decision/risk and safeguard/evidence parts of the report. After the activity, Next revisits both slide 6 assignment pages. A fresh tab opened independently can start a fresh session.

After expiry, return to the first page of slide 17 and select **Restart clock** for a full 30-minute run. A restart on slide 18 starts the 27-minute portion. Timer resets preserve the factory-demo choices.

## Edit and rebuild

The [lesson manifest](lesson/manifest.json) defines which chapters the build assembles and in what order. Earlier source files remain in the checkout for reference. Only the listed chapters appear in the presentation. Start with the stable slide ID from the live URL. For example, slide 15 uses `SLD-L02-15` for both its HTML and its diagram.

| To change | Edit |
| --- | --- |
| Intro or agenda | [Opening pages](lesson/opening) and [opening styles](opening.css) |
| A slide’s heading, teaching copy, table, or emphasis cues | Its HTML article in [lesson/slides](lesson/slides). [Slide 15 source](lesson/slides/SLD-L02-15.html) |
| A diagram’s labels, shapes, or connectors | Its SVG in [lesson/diagrams](lesson/diagrams). [Slide 15 diagram](lesson/diagrams/SLD-L02-15.svg) |
| Page splits, continuation headings, table rows, bullet items, or visual choices | [Storyboard](lesson/storyboard.json). Blocks refer to the stable IDs in the source slide. |
| Factory scenes and 3D objects | [Factory stations](assets/opening), [Meridian illustrations](assets/meridian), [image registry](authoring/miniatures.py) and [teaching visuals](authoring/visuals.py). The layer diagram frames each plate independently. Keep the five plates aligned with their labels when replacing its artwork. |
| Shared specimen and workflow illustrations | [Artwork](lesson/artwork.svg). The build embeds the editable symbols for the teaching pages and factory demo. |
| Slide order, sections, pacing, or the closing destination | [Lesson manifest](lesson/manifest.json) |
| Learner handout content and release identity | The [assignment source](lesson/handouts/assignment.md) and its reviewed hash in the lesson manifest. Rebuild to generate the [assignment handoff](handouts/assignment.html). |
| The factory walkthrough order, narratives, streams, or worked examples | [Factory case](factory-case.json). Each step’s `view` selects its controls and printable table. |
| Shared navigation, transitions, or layout | [Player template](player.template.html), [presenter controls](presenter.js), [deck styles](deck.css), and [teaching-page styles](story.css) |
| Automatic 3D scenes | [Playback](living.js), [layout](living.css), [local video and fallback frames](assets/living/). Run `node qa/living.cjs chromium` and `node qa/living.cjs webkit` to verify both directions with motion enabled. |
| Factory controls and layout | [Demo script](factory-demo.js) and [demo styles](factory-demo.css) |

From the repository root, build with Python 3.9 or newer and open `index.html` to preview.

```sh
python3 build.py
python3 build.py --check
```

The build uses the Python standard library. It checks that each selected chapter’s source text appears exactly once across its teaching pages, including every table row and decision prompt. It verifies the assignment handout’s hash before generating its HTML. It generates the slide menu, screen counts, and script-free navigation from the presentation order. Slide 15 supplies the demo’s observation list and inspection description. The observation page and factory workbench share the same inspection cell. The slide 15 diagram and slide 16 comparison each feed both the presenter tool and the walkthrough. Stylesheet and script URLs update automatically when their contents change.

GitHub Pages serves the files committed and pushed to `main`. Include the source edits, rebuilt [index.html](index.html) and generated assignment handout in an authorized release. The `--check` command reports a stale build without writing any files. Run `python3 qa/test_authoring.py` to exercise a clean rebuild, content edits, demo reordering, and broken source references. [Browser checks](QA.md)

Use the local editable lesson for rebuilds of this revision. The original r003 ZIP remains the source reference for the published baseline, with the F08 sentence and r004 diagrams applied in this checkout. The builder also accepts a compatible handoff ZIP, its extracted root or its `builder/prezi` directory.

Headings use Sora and body copy uses Inter. The bundled Latin font files are embedded when the HTML is built. The font binaries and their licenses travel with this folder. [Sora font](https://fonts.gstatic.com/s/sora/v17/xMQ9uFFYT72X5wkB_18qmnndmSdSnh2BAfO5mnuyOo1lfiQwV6-xo6eeIw.woff2) · [Sora license](fonts/Sora-OFL.txt) · [Inter font](https://fonts.gstatic.com/s/inter/v21/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7W0Q5nw.woff2) · [Inter license](fonts/Inter-OFL.txt)

## Instructor inputs

The handoff leaves the exact individual assignment workload, due date and live LMS destination open. The group activity on slides 17–18 takes 30 minutes. The total class duration, including teaching and transitions, still needs instructor confirmation.

See the [build verification](QA.md) for the tested browsers, layouts and classroom sequence.
