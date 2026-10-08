# ContextCue — final demo-video director's script

**Final cut target:** 2:42. The Devpost limit is *under 3:00*; do not use the
remaining 18 seconds. Record the submitted release package in Vega Virtual
Device. Spoken narration and every edited title card must be in English.

This is a product demo, not a setup tutorial or a test report. It proves the
primary **Fire TV** track and the **AWS Builder** integration in one coherent
viewer journey.

## Before recording

1. Launch the release `aarch64` VPKG in Vega Virtual Device and leave it on
   the ContextCue home screen. Start a fresh app process so the first recap is
   the default one; the later request in this same recording can then prove
   that the session preference was recalled.
2. Use the regular VOD demo. After starting playback, let it reach
   **00:49–00:51** before requesting context. At that point the three animals
   are visible and exactly **5 of 10** timeline scenes are eligible. Do not
   seek past that point before the first request.
3. Capture the Vega Virtual Device window at 1080p. For the first two seconds
   leave the title bar and virtual remote visible; this is the Vega/remote
   proof. After that, cut to a 16:9 crop of the app viewport. The macOS desktop,
   terminal, AWS console, account IDs, and browser chrome must never appear.
4. Turn off notifications. Record the narration separately in a quiet room and
   lay it over the footage. The sample video is muted; use **no music**.
5. Do not show a failure state, raw logs, tests, or an AWS console. The fallback
   behaviour is important, but it is evidenced by code and documentation. The
   video must make the working viewer experience feel inevitable.

## Remote choreography

Use a single fresh-app take for the functional sequence below. `OK`, `RIGHT`,
`BACK`, and `MENU` refer to the Vega virtual remote. Let every generated card
remain completely still for at least three seconds; a judge needs time to read
it.

| Moment | Exact remote action | Expected visible state |
| --- | --- | --- |
| Home | `OK` | **Start demo** opens the player. |
| Start playback | `OK` | Playback begins from the **Play** control. Do not record the 49-second wait; cut from an earlier captured clip to the 00:49–00:51 state. |
| First recap | `RIGHT`, then `OK` | Focus moves from **Pause** to **Catch me up**; a spoiler-safe recap card appears. |
| Refine it | `OK`, then `OK` | **Make this recap better** is already focused; then **More context** is already focused. The next recap is marked `TAILORED FOR THIS SESSION · MORE CONTEXT`. |
| Recall the preference | `BACK`, then `RIGHT`, `OK` | Close the tailored card. **Resume** is focused; move once to **Catch me up** and request it again. The new result uses the saved session style. |
| Technical proof | `MENU` | Toggle **DEVELOPER PROOF** over this second recap. It must show `Eligible scenes: 5 of 10` and say later scenes are never used or sent. |
| Character question | `MENU`, `BACK`, then `RIGHT`, `RIGHT`, `OK` | Hide the developer panel, close the recap, move from **Resume** past **Catch me up** to **Who's that?**, and open the character card. |
| Return to viewing | `BACK`, then `OK` | Close the card; **Resume** is focused. Resume playback and wait for the chrome to hide naturally. |

If focus is ever not where the table says, stop and restart the take. Do not
show searching around the controls in the final cut.

## Time-coded final cut and exact narration

The text in the **Say exactly** column is the entire voice-over. Do not read the
generated answer aloud: hold it on screen instead. Natural pauses are deliberate
and give the viewer time to inspect the proof.

| Final time | Show exactly | Say exactly |
| --- | --- | --- |
| **0:00–0:09** | Full-bleed clip around 00:49: Bunny is unaware while the three animals are in the grass. No UI for the first second; then a subtle pause-frame or quick interruption cut. | “You come back to a film after an interruption. You need context, but a generic recap can reveal what is about to happen.” |
| **0:09–0:19** | ContextCue home in Vega Virtual Device. Keep the virtual remote visible for two seconds. Press `OK` on **Start demo**. Cut to the player at 00:49–00:51, with the three animals visible. | “ContextCue is a remote-first Fire TV experience running on Vega OS. It brings viewers back into the moment without looking ahead.” |
| **0:19–0:34** | Reveal the player chrome. Show `RIGHT` moving focus to **Catch me up**, then `OK`. Let the loaded **CATCH ME UP** card fill the screen for four seconds. | “I am at fifty seconds. On the remote, Catch me up pauses exactly here and creates a TV-readable explanation.” |
| **0:34–0:51** | Tight, legible view of the recap card and its Watched/Upcoming bar. The answer remains on screen. Do not use red callout boxes or a cursor. | “This is the spoiler boundary. The five green segments are what the viewer has watched. The five dark segments are upcoming. Those later scenes are excluded before the agent receives a request.” |
| **0:51–1:11** | Press `OK` to open **MAKE THIS RECAP BETTER**. The focused **More context** option is clear; press `OK`. Hold the new recap and its `TAILORED FOR THIS SESSION · MORE CONTEXT` label. | “The viewer can refine the explanation with the D-pad. I choose more context. The next answer changes immediately and is tailored for this viewing session.” |
| **1:11–1:28** | `BACK`, `RIGHT`, `OK` to request **Catch me up** again. Hold the second recap. It must visibly retain the `TAILORED FOR THIS SESSION · MORE CONTEXT` label. | “When I ask again, AgentCore Memory recalls only that response style. It does not store a profile, the video, or the viewer’s story history.” |
| **1:28–1:45** | Press `MENU`. Hold **DEVELOPER PROOF** with the visible `Eligible scenes: 5 of 10` line. Add one small lower-third, only while the panel is open: `Vega → API Gateway + Lambda → Strands → Bedrock Nova Lite`. | “This panel makes the boundary auditable. Only five eligible scene cues were sent. Later scenes were never included in the request.” |
| **1:45–2:04** | Keep the proof panel visible for the architecture explanation; optionally cut to a clean three-node diagram using the same lower-third styling, then immediately return to the app. Do not show SDK logs or a cloud dashboard. | “API Gateway and Lambda invoke the ContextCue Temporal Agent, built with Strands. It calls Amazon Bedrock Nova Lite. A deterministic Spoiler Guard validates the result before it reaches the TV. AgentCore Memory is limited to the explicit recap preference.” |
| **2:04–2:20** | Hide developer proof, close recap, navigate to **Who's that?**, press `OK`, and hold the resulting card. The original video frame with the three animals should still be recognizable behind it. | “Who’s that uses the same point in time. It can explain characters visible now, but cannot use names introduced later.” |
| **2:20–2:34** | `BACK`, then `OK` on **Resume**. Let the card disappear, playback continue, and all playback chrome hide after the idle timeout. The last two seconds are only the film. | “Back returns directly to the film. The controls disappear because the viewing experience—not the AI—is the main event.” |
| **2:34–2:42** | Clean end card over a paused/darkened movie frame: `ContextCue` / `Fire TV track · AWS Builder` / `Understand what you’re watching. Without spoilers.` Then show the media-attribution line in small but readable text. | “ContextCue. Understand what you’re watching, without spoilers.” |

## Editing and visual bar

- Keep the viewer UI as the hero. The developer-proof panel appears for 17
  seconds total, not longer; it is evidence, not the product.
- The normal viewer flow must contain no developer labels, architecture text,
  raw model names, or red annotations. `DEVELOPER PROOF` appears only after the
  explicit `MENU` action.
- Use hard cuts only at natural state transitions: home → player at 00:50,
  generated-answer wait, and proof-panel architecture insert. Never cut in a
  way that suggests a response was prewritten.
- Keep all on-screen app type at native size. If a card cannot be read in the
  export, enlarge the viewport crop rather than adding subtitles that duplicate
  the interface.
- Do not say “live TV,” “works with every streaming service,” “personalized
  profile,” or “no data is sent.” The submitted demo is a VOD proof of concept;
  scene cues are sent, while AgentCore Memory retains only the explicit response
  style for the anonymous session.

## Upload checklist

- Export H.264 MP4, 1920×1080, with clean English narration and no copyrighted
  music.
- Confirm the final duration is **2:42 or shorter** after export — never rely
  on the editor’s timeline alone.
- Upload publicly to YouTube or Vimeo and confirm playback while logged out.
- Put this exact description below the video.

## Video description

```text
ContextCue — Amazon Developer Hackathon 2026
Primary track: Fire TV
Mini challenge: AWS Builder

Demo footage runs in the Vega Virtual Device.

Video excerpt: Big Buck Bunny
Copyright © 2008 Blender Foundation | www.bigbuckbunny.org
Licensed under Creative Commons Attribution 3.0:
https://creativecommons.org/licenses/by/3.0/
Modified for this demo: excerpted, trimmed on shot boundaries, resized to
1280×720, and presented without the original audio.

Source repository (private judge access):
https://github.com/dmrvcodes/contextcue-fire-tv
```
