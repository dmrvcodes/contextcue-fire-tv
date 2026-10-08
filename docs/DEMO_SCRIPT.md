# Demo video script

Target length: **2:45**. Hard limit: **under 3:00**. Record the submitted release
package running in the Vega Virtual Device. Narration and on-screen annotations
must be in English.

## Recording rules

- Lead with the customer problem and working product, not setup or slides.
- Show the virtual remote once, briefly, to prove Fire TV interaction.
- Use full-screen app footage for the core flow.
- Keep AWS architecture evidence short and return to the product quickly.
- Do not say live broadcast integration was demonstrated; the submitted demo is
  VOD.
- Use no background music.
- Include the media attribution end card and description text from
  `MEDIA_RIGHTS.md`.

## Shot list and narration

### 0:00–0:10 — Hook

**Video:** Bunny playback, then a quick interruption/cut back to the TV.

**Narration:** “You look away for a moment, come back, and the story has moved
on. Searching the web risks spoilers. Rewinding breaks the experience.”

### 0:10–0:22 — Product and platform proof

**Video:** ContextCue home screen in Vega Virtual Device. Briefly include the
virtual remote; press OK on **Start demo**.

**Narration:** “ContextCue is a remote-first Fire TV experience running on Vega
OS. It explains only what this viewer has already watched.”

### 0:22–0:48 — Catch me up

**Video:** Play to an informative point, reveal controls, select **Catch me up**.
Hold the result long enough to read it.

**Narration:** “At the exact playhead, Catch me up pauses the video and creates a
short TV-readable recap.”

### 0:48–1:08 — Viewer-tailored recap

**Video:** Select **Make this recap better**, then **More context**. Show the
revised card and its `TAILORED FOR THIS SESSION · MORE CONTEXT` label.

**Narration:** “A recap is not one-size-fits-all. With the remote, the viewer
can ask for more context, a shorter answer, or simpler language. ContextCue
changes this answer immediately and remembers only that response style for this
anonymous viewing session.”

### 1:08–1:22 — Visible spoiler boundary

**Video:** Tight crop on the context card and Watched / Upcoming indicator.

**Narration:** “Only context through this moment is eligible. Upcoming scenes
are excluded before any AI request is created.”

### 1:22–1:42 — Who's that? and rewind proof

**Video:** Ask **Who's that?** after the three animals appear. Rewind to before
their introduction and ask again.

**Narration:** “Character lookup uses the same boundary. After I rewind, people
who have not appeared yet can no longer be named.”

### 1:42–2:06 — AWS Builder implementation

**Video:** Brief architecture graphic or repository diagram, followed by the
Menu developer-proof panel in the app.

**Narration:** “For each question, API Gateway sends only prior scenes to Lambda.
The ContextCue Temporal Agent uses Strands to read either the watched timeline
or people visible now, then calls Nova Lite through Bedrock. AgentCore Memory
contains only the viewer’s bounded response-style setting, never story content.
A deterministic Spoiler Guard validates tool use and the answer before it reaches
the TV.”

### 2:06–2:23 — Failure safety

**Video:** Show a prepared unreachable-endpoint build or test state returning
the same style of context card. Do not expose credentials or account IDs.

**Narration:** “If the network, model, or response fails validation, ContextCue
uses a reviewed on-device answer for the same moment.”

### 2:23–2:40 — Product quality

**Video:** Resume playback so chrome hides; press a remote key to reveal it;
then show the completed state with **Watch again**.

**Narration:** “The interface is designed for a standard remote, ten-foot text,
and uninterrupted viewing. Playback remains the main experience.”

### 2:40–2:50 — Impact and close

**Video:** ContextCue mark, Fire TV track, AWS Builder mini challenge, media
attribution.

**Narration:** “ContextCue helps viewers recover context without giving away
what happens next.”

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
