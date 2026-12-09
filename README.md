# Class 2 · Industrial AI Governance

Open the [live presentation](https://osangen.github.io/industrial-ai-governance-class-2/) in a browser. For offline use, download and extract this repository, then open `index.html` with the folder contents together.

## Present the lesson

Use **Next** and **Previous** to present the entire class. The 21 original slides and five factory screens form one sequence. The last stop revisits slide 6 for the assignment reminder, bringing the counter to 27. **Previous** at that reminder returns to slide 18. **Slides** opens the index, and **Tools** contains the optional presenter controls. On phones, scroll within a screen to read its full contents.

| Control | Keyboard |
| --- | --- |
| Previous or next slide | Left or Right arrow, Page Up or Page Down |
| First or last screen | Home or End |
| Advance the emphasis cue, then clear the final cue | Space or C |
| Replay the cues from the first emphasis | R |
| Open or close the teaching diagram | D |
| Close the diagram or clear emphasis | Escape |
| Enter or exit presentation view | F |

Each lesson slide has two presenter-controlled cues. The complete teaching copy is visible from the start. **Diagram** opens the editable visual for the current slide. **Actual size** lets readers inspect its labels on a smaller display. Each screen glides in the direction of travel. On supported browsers, the inspection machine on slide 15 moves into the factory workbench. Reduced-motion settings make screen changes and cues instantaneous.

## What Leaves the Factory?

From slide 15, five presses of **Next** take the class through a worked example to the triage matrix. One more opens slide 16. **Previous** retraces every step. [Slide 15](https://osangen.github.io/industrial-ai-governance-class-2/#SLD-L02-15) · [Factory walkthrough](https://osangen.github.io/industrial-ai-governance-class-2/#VDM-L02-S01)

1. Select one of five inputs to the fictional Meridian inspection cell and examine its collection purpose.
2. Switch between the raw record and its minimum-data form. Compare what each reveals directly and what someone could infer.
3. Choose an edge-only, controlled-cloud, restricted or prohibited route for each representation. Changing the representation reopens its route.
4. Adjust each stream’s retention window from 1 to 30 days. The classroom model counts one hypothetical sample per hour in one store. Review the possible copies and the controls each route requires.
5. Read the five proposed boundaries in the **Edge-vs-Cloud Telemetry Triage Matrix**. Each row identifies a worked example or a learner edit. Select a row to discuss its decision, risk, safeguard and evidence gap.

Learner changes stay in the current browser tab and survive reloads when session storage is available. The example windows of one to seven days illustrate the lesson’s retention model. Arrow keys operate a focused slider or radio group. The five worked screens, observation questions and comparison diagrams are built into the HTML and remain available offline, including with scripts disabled.

## Facilitate the activity

The Lesson 2 activity clock starts at 30 minutes on slide 17. Moving to slide 18 closes the three-minute roles round and leaves up to 27 minutes for the remaining rounds. Going back preserves elapsed time. Browsers with session storage also preserve the clock when the tab reloads. When time expires, the presenter advances to the slide 6 assignment reminder. A fresh tab opened independently can start a fresh session.

## Edit and rebuild

The assembled text and tables are native HTML in [index.html](index.html). Find a screen by its stable ID, such as `SLD-L02-13`. Its teaching diagram is inline SVG in the template named `diagram-SLD-L02-13`. Text labels, shapes and connector coordinates can be edited directly. Save direct edits in a copy if you also plan to regenerate the deck.

To rebuild the delivered version, run the following from the presentation folder with Python 3 and the original handoff ZIP. The builder also accepts an extracted flat handoff directory.

```sh
python3 build.py ~/Downloads/spc_l02_20261208_r002__CODEX_HANDOFF.zip
```

The builder checks the slide order and illustration hashes, then writes `index.html` and the four original PNGs in `assets/`. The static walkthrough and optional interactive controls share the same case data. All assets are bundled for offline use. [Case data](factory-case.json) · [Builder](build.py) · [Player template](player.template.html) · [Presenter controls](presenter.js) · [Deck styles](deck.css) · [Demo script](factory-demo.js) · [Demo styles](factory-demo.css)

Headings use Sora and body copy uses Inter. The bundled Latin font files are embedded when the HTML is built. The font binaries and their licenses travel with this folder. [Sora font](https://fonts.gstatic.com/s/sora/v17/xMQ9uFFYT72X5wkB_18qmnndmSdSnh2BAfO5mnuyOo1lfiQwV6-xo6eeIw.woff2) · [Sora license](fonts/Sora-OFL.txt) · [Inter font](https://fonts.gstatic.com/s/inter/v21/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7W0Q5nw.woff2) · [Inter license](fonts/Inter-OFL.txt)

## Instructor inputs

The handoff leaves the exact individual assignment workload, due date and live LMS destination open. The two activities each allocate 30 minutes. The total class duration, including teaching and transitions, still needs instructor confirmation.

See the [build verification](QA.md) for the tested browsers, layouts and classroom sequence.
