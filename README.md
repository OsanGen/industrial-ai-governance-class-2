# Class 2 · Industrial AI Governance

The deck opens with **Data Boundaries in Industrial AI** and an illustrated agenda, followed by a guided tour of Meridian Precision Works. Open the rebuilt presentation in a browser with the folder contents together. [Local presentation](index.html) · [Published course site](https://osangen.github.io/industrial-ai-governance-class-2/)

The page-by-page guide records the displayed text, visuals, timing and motion for all 63 stops, including the interactive factory variants. [Page-by-page README](PAGE_BY_PAGE_README.md)

## Present the lesson

Use **Next** and **Previous** to present the entire class. The cover and agenda lead into 54 teaching pages from 21 source chapters, five factory screens and two closing assignment pages. Press **Next** on the agenda to enter the A1 carryover and release its learner handout.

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

The 43 source cue sets supply 64 page-specific emphasis steps. The teaching copy is visible when each page opens. Optional cues use a 2 px charcoal outline over 180 ms with ease-out timing. **Diagram** opens the editable visual for that chapter. **Actual size** lets readers inspect its labels on a smaller display.

The cover asks **What would you let leave this factory?** A camera frames a worker, then the raw video and a proposed occupancy alert stop at the same boundary. The sequence plays once in about 4.5 seconds and holds for discussion. **Next** pulls back in 1.16 seconds to reveal the inspection cell at station 03 of the agenda. An outline follows the four station numbers in order and returns to the first one. With reduced motion, both opening pages appear complete immediately. Neither page advances automatically.

The eight revised teaching chapters open in a complete static state and offer presenter-controlled emphasis. Other page changes use a short directional glide. The component image moves from its crop to the held transfer gate. The inspection machine moves into the factory workbench. The data layers arrive as separate records. Reduced-motion settings make these changes instantaneous. The four agenda scenes and 18 additional OSAN illustrations load from the checkout along with the original lesson artwork, diagrams and fonts. The factory demo uses the same physical objects as the teaching pages. Record samples, control states, numbers and evidence prompts remain editable.

## Speaker Notes

Open the private instructor link, then click **Speaker Notes**. On a phone, open **Tools → Speaker Notes**. The hosted viewer opens at the current slide in a second tab and follows Next, Previous, slide jumps and the closing reminders. Its slide menu is available in manual mode. The supplied scripts begin with the first A1 page, after the cover and agenda. Use the ordinary presentation URL for the class.

The instructor link carries the key in its URL fragment. The browser removes the key from the address bar and keeps it for that tab. The hosted notes are encrypted and the tabs share only the current slide key and position. To publish revised scripts, run `node authoring/pack_speaker_notes.cjs <private-notes.json> <private-key-file>` with both inputs stored outside the checkout. Reuse the same key file to keep existing instructor links working.

## Finish the Lesson 1 activity

The ten carryover pages support the 30-minute **Stop the Line** r005 activity. Start with one Markdown file in one shared AI chat. The team uses the first ten minutes to start, answer the initial questions and freeze its record. Follow the chat stages for the reveal, revision, consequence judgement and final lock. Feedback and selected sharebacks come after the lock, followed by individual exits.

The instructor advances to A2 with **Next** after the chat accepts **REVEAL THE TWIST**. The chat keeps the initial reasoning beside the revisions. GTL routing identifies required information, review or stopping action. The separate A2 consequence judgement records potential effects, a rationale and a reassessment trigger.

**Tools → Activity download** opens the [student download site](https://stop-the-line-activity.oscarsangenai.chatgpt.site/) throughout the carryover. The assignment handoff becomes available through **Tools → Learner handout** on entering Lesson 2. The complete presentation is instructor material.

Before A1, printing includes the cover and agenda. During the carryover, printing includes the current and preceding phases. On entering Lesson 2, the complete teaching series is printable. The instructor master, reasoning key, source PDFs and rollback archive stay outside this checkout. Original chapter links still work. The former `#SPC-L01-CARRY-A2-p03` continuation opens the revised-record page.

## What Leaves the Factory?

Slide 15 has an introduction and an observation page. After the observation page, five presses of **Next** take the class through the worked factory example to its triage matrix. One more opens slide 16. **Previous** retraces every page. [Slide 15](https://osangen.github.io/industrial-ai-governance-class-2/#SLD-L02-15) · [Observation page](https://osangen.github.io/industrial-ai-governance-class-2/#SLD-L02-15-p02) · [Factory walkthrough](https://osangen.github.io/industrial-ai-governance-class-2/#VDM-L02-S01)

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

A checkout contains the full editable lesson. Start with the stable slide ID from the live URL. For example, slide 15 uses `SLD-L02-15` for both its HTML and its diagram.

| To change | Edit |
| --- | --- |
| Cover or agenda wording, layout and visual details | [Opening sources](lesson/opening), [factory artwork](assets/opening) and [opening styles](opening.css) |
| A slide’s heading, teaching copy, table, or emphasis cues | Its HTML article in [lesson/slides](lesson/slides). [Slide 15 source](lesson/slides/SLD-L02-15.html) |
| A diagram’s labels, shapes, or connectors | Its SVG in [lesson/diagrams](lesson/diagrams). [Slide 15 diagram](lesson/diagrams/SLD-L02-15.svg) |
| Page splits, continuation headings, table rows, bullet items, or visual choices | [Storyboard](lesson/storyboard.json). Blocks refer to the stable IDs in the source slide. |
| Factory scenes and 3D objects | [Meridian illustrations](assets/meridian), [image registry](authoring/miniatures.py) and [teaching visuals](authoring/visuals.py). The layer diagram frames each plate independently. Keep the five plates aligned with their labels when replacing its artwork. |
| Shared specimen and workflow illustrations | [Artwork](lesson/artwork.svg). The build embeds the editable symbols for the teaching pages and factory demo. |
| Slide order, sections, pacing, or the closing destination | [Lesson manifest](lesson/manifest.json) |
| Learner handout content and release identity | The four Markdown sources in [lesson/handouts](lesson/handouts) and their reviewed hashes in the lesson manifest. Rebuild to generate [handouts](handouts). |
| The factory walkthrough order, narratives, streams, or worked examples | [Factory case](factory-case.json). Each step’s `view` selects its controls and printable table. |
| Shared navigation, transitions, or layout | [Player template](player.template.html), [presenter controls](presenter.js), [deck styles](deck.css), and [teaching-page styles](story.css) |
| Factory controls and layout | [Demo script](factory-demo.js) and [demo styles](factory-demo.css) |

From the repository root, build with Python 3.9 or newer and open `index.html` to preview.

```sh
python3 build.py
python3 build.py --check
```

The build uses the Python standard library. It checks that every source text appears exactly once across the teaching pages, including every table row and decision prompt. It verifies the exact learner-release hashes before generating their HTML. It generates the slide menu, screen counts, and script-free navigation from the presentation order. Slide 15 supplies the demo’s observation list and inspection description. The observation page and the factory workbench share the opening’s inspection cell. Its diagram and the slide 16 comparison each feed both the presenter tool and the walkthrough. Stylesheet and script URLs update automatically when their contents change.

GitHub Pages serves the files committed and pushed to `main`. Include the source edits, rebuilt [index.html](index.html) and generated handouts in an authorized release. The `--check` command reports a stale build without writing any files. Run `python3 qa/test_authoring.py` to exercise a clean rebuild, content edits, demo reordering, and broken source references. [Browser checks](QA.md#repeat-the-browser-checks)

Use the local editable lesson for rebuilds of this revision. The original r003 ZIP remains the source reference for the published baseline, with the F08 sentence and r004 diagrams applied in this checkout. The builder also accepts a compatible handoff ZIP, its extracted root or its `builder/prezi` directory.

Headings use Sora and body copy uses Inter. The bundled Latin font files are embedded when the HTML is built. The font binaries and their licenses travel with this folder. [Sora font](https://fonts.gstatic.com/s/sora/v17/xMQ9uFFYT72X5wkB_18qmnndmSdSnh2BAfO5mnuyOo1lfiQwV6-xo6eeIw.woff2) · [Sora license](fonts/Sora-OFL.txt) · [Inter font](https://fonts.gstatic.com/s/inter/v21/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7W0Q5nw.woff2) · [Inter license](fonts/Inter-OFL.txt)

## Instructor inputs

The handoff leaves the exact individual assignment workload, due date and live LMS destination open. The two activities each allocate 30 minutes. The total class duration, including teaching and transitions, still needs instructor confirmation.

See the [build verification](QA.md) for the tested browsers, layouts and classroom sequence.
