# ContextCue — final demo-video director's script

**Final export:** 2:05.8. The Devpost limit is *under 3:00*. The final capture
uses the submitted release package in Vega Virtual Device; spoken narration and
edited text are in English.

The final video proves a complete **Fire TV** viewer experience first. The AWS
implementation is explained with one deliberate edit, not a consumer-facing
debug screen.

## Decision: no Developer Proof in the final video

Do **not** press `MENU` and do not show the in-app `DEVELOPER PROOF` panel.
It is useful for local QA, but it exists only to prove implementation and makes
the product feel like a debug build when placed beside consumer cards.

Replace it with a short, full-screen editorial diagram. That diagram explains
the actual differentiator — the temporal safety boundary — more clearly than a
list of component names. The repository, infrastructure and Devpost AWS Builder
description remain the authoritative implementation evidence.

## Final character-safety correction

The earlier implementation described Frank as someone who “leads the group.”
Leadership is not observable in the current scene, so that wording was removed
before the final export. Every recorded answer is observation-safe. The first
published cut shows:

> “Frank, a flying squirrel. Rinky, a squirrel. Gimera, a chinchilla.”

The current backend renders every validated answer in one fixed format, which
later takes show:

> “Frank is a flying squirrel. Rinky is a squirrel. Gimera is a chinchilla.”

Names are the purpose of the feature; future-looking role descriptions are not.

## Before recording

1. Launch the release `aarch64` VPKG in Vega Virtual Device and leave it on the
   ContextCue home screen. Start a fresh app process, so the first recap is the
   default one and the second request can prove that the style was remembered.
2. Start regular VOD playback and let it reach **00:49–00:51** before the first
   request. The three animals are visible and exactly **5 of 10** timeline scenes
   are eligible. Do not seek past this point before the first request.
3. Record the entire Vega Virtual Device window at 1080p. For the first two
   seconds leave the title bar and virtual remote visible. Then cut to a stable
   16:9 crop of the app viewport. Do not show the macOS desktop, terminal, AWS
   console, account IDs or browser chrome.
4. Record the voice-over separately. Do not use background music. Do not leave
   a still UI state silent for more than four seconds, except for the five-second
   final end card.
5. Do not show failed calls, test output, raw logs, an AWS console, or
   `DEVELOPER PROOF`. Fallback behaviour belongs in the repository and Devpost
   explanation, not the hero video.

## Remote choreography

Use a single fresh-app take. `OK`, `RIGHT`, and `BACK` refer to the Vega virtual
remote. The final cut may remove waiting time, but not alter the order or outcome
of real interactions.

| Moment | Exact remote action | Expected visible state |
| --- | --- | --- |
| Home | `OK` | **Start demo** opens the player. |
| Start playback | `OK` | Playback begins from **Play**. Do not record the 49-second wait; use a clean cut to the player at 00:49–00:51. |
| First recap | `RIGHT`, then `OK` | Focus moves from **Pause** to **Catch me up**; the spoiler-safe recap card appears. |
| Tailor it | `OK`, then `OK` | **Make this recap better** is focused, then **More context** is focused. The result is marked `TAILORED FOR THIS SESSION · MORE CONTEXT`. |
| Recall style | `BACK`, then `RIGHT`, `OK` | Close the tailored card, move from **Resume** to **Catch me up**, and request it again. The same style is recalled. |
| Character question | `BACK`, then `RIGHT`, `RIGHT`, `OK` | Close the recap, move from **Resume** past **Catch me up** to **Who's that?**, and show the corrected observation-safe answer. |
| Return to viewing | `BACK`, then `OK` | Close the card; **Resume** is focused. Resume playback and wait for the chrome to hide naturally. |

If focus is not where the table says, restart the take. Never include control
searching or missed button presses in the final edit.

## Time-coded cut and exact narration

The **Say exactly** column is the full voice-over. Do not read generated cards
word-for-word; leave them on screen long enough to be read.

| Final time | Show exactly | Say exactly |
| --- | --- | --- |
| **0:00–0:07** | Full-bleed clip at about 00:50: Bunny is unaware while three animals watch from the grass. One brief pause-frame suggests an interruption. | “You come back to a film after an interruption. You need context, but a generic recap can reveal what happens next.” |
| **0:07–0:15** | ContextCue home in Vega Virtual Device. Keep the remote visible for two seconds. Press `OK` on **Start demo**, then cut to the player at 00:49–00:51. | “ContextCue is a remote-first Fire TV experience on Vega OS. It brings viewers back into the moment without looking ahead.” |
| **0:15–0:28** | Reveal the player chrome. `RIGHT` to **Catch me up**, then `OK`. Hold the loaded **CATCH ME UP** card for three seconds; the user must be able to read it. | “At this exact moment, Catch me up pauses the film and creates a short explanation for the TV.” |
| **0:28–0:40** | Hold the card and its Watched / Upcoming bar for two seconds. Then make one clean cut to the **Temporal Safety** diagram specified below. | “Five watched scene cues are eligible. Everything after this playhead is excluded before the model receives context.” |
| **0:40–0:56** | Return to the app. `OK` opens **MAKE THIS RECAP BETTER**; `OK` chooses **More context**. Hold the tailored result and its `TAILORED FOR THIS SESSION · MORE CONTEXT` label. | “The viewer can refine the answer with the D-pad. I choose more context, and the current answer changes immediately.” |
| **0:56–1:10** | `BACK`, `RIGHT`, `OK` to ask **Catch me up** again. Hold the second tailored card. No editorial caption: the narration carries the AgentCore point, and the Request Path diagram repeats it. | “On the next request, AgentCore Memory recalls only that response style. It does not store the video, plot, answer, or a viewer profile.” |
| **1:10–1:25** | `BACK`, `RIGHT`, `RIGHT`, `OK` to open **WHO'S THAT?**. Hold the corrected answer over the frame with all three animals clearly visible. | “Who’s that uses the same server-side boundary. It identifies characters visible now, without using future scenes.” |
| **1:25–1:40** | Show the **Request Path** diagram specified below as a full-screen, readable editorial card. This is the only architecture shot. | “Vega sends an asset ID, playhead, and the requested action — never a scene list. Lambda reads a private cue manifest and gives the Strands agent only watched cues. Bedrock Nova Lite drafts the answer; Spoiler Guard checks it before it reaches TV.” |
| **1:40–1:49** | Return to the actual player. `BACK`, then `OK` on **Resume**. Let playback run and its chrome hide after the idle timeout. | “Back returns directly to the film. The controls disappear because the viewing experience, not the AI, is the main event.” |
| **1:49–1:57** | **Impact.** Playback continues with no UI; only the film is on screen. | “ContextCue helps families keep watching together instead of making people choose between confusion and spoilers.” |
| **1:57–2:06** | Static, non-animated end card over the blurred film: `ContextCue` / `Fire TV Track · AWS Builder` / `Understand what you’re watching. Without spoilers.` Keep the media attribution readable at the bottom for five seconds. | “ContextCue. Understand what you’re watching, without spoilers.” |

## Editorial diagrams — required visual specification

The diagrams replace Developer Proof. They are editorial inserts, not product UI:
use a fully opaque deep-navy background (`#071827`), white copy, and the same
teal accent used by ContextCue. Do not blur a paused product screen behind them,
and do not put the diagram over an active UI card.

### Temporal Safety — 0:30–0:40

```text
PLAYHEAD  0:51

[ 01 ][ 02 ][ 03 ][ 04 ][ 05 ]  →  Eligible scene cues
                                          ↓
[ 🔒 ][ 🔒 ][ 🔒 ][ 🔒 ][ 🔒 ]     Temporal Agent (Strands) → Nova Lite
 Future cues: never reach the agent                ↓
                                             Spoiler Guard → TV answer
```

- Tiles 01–05 are teal and animate in once, left to right.
- Future tiles are dark grey with a lock; no arrow may leave them.
- Keep the on-screen statement to one sentence: **“Future cues never reach
  the agent.”**
- Do not show API service names here. The point is the data boundary.

### Request Path — 1:25–1:40

```text
Vega player
asset ID + playhead + action  →  API Gateway + Lambda  ←  Private cue manifest (S3)
                                  ↓
                     5 watched cues only  →  Temporal Agent (Strands)
                                                        ↓
                                              Bedrock Nova Lite
                                                        ↓
                                        Spoiler Guard → Context card

AgentCore Memory: response style only — never story data
```

- This diagram must appear by itself and remain static after a short 250 ms
  fade-in. No blinking, no zoom and no component-by-component typing effect.
- The data boundary is a first-class node, not a small note under infrastructure.
- The AgentCore line is secondary, visually separated below the request path.

## Final-edit constraints

- No digital zoom may crop a card edge or its label. Use one stable app crop;
  if a card needs emphasis, use a pre-composed crop that preserves the entire
  card and the Watched / Upcoming bar.
- Use one transition language: a hard cut for product state changes and one
  250 ms dissolve for editorial diagrams. Do not fade through a blank, blurred
  frame.
- One idea per frame: never combine a recap card, Developer Proof, lower-third
  architecture label and diagram.
- Keep the normal app free from developer labels and raw service names. The
  AWS terms live in the two explicit editorial diagrams and narration.
- Do not leave a silent static span longer than four seconds, except for the
  five-second end card. The end card must be static so the attribution is
  readable.

## Upload checklist

- Export H.264 MP4, 1920×1080, with clear English narration and no copyrighted
  music.
- Confirm the final duration is **2:05.8** after export.
- Upload publicly to YouTube or Vimeo; verify playback while logged out.
  Published: https://www.youtube.com/watch?v=pzuLkEY8f7g
- Use this exact video description.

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
