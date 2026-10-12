# Devpost submission copy

Use this file as the source of truth for the English Devpost form. Keep claims
limited to behavior that is present in the repository and visible in the demo.

## Project name

ContextCue

## Tagline

Understand what you are watching — without spoilers.

## Entries

- Primary track: **Fire TV** — priority category: **AI-enhanced viewing**
- Mini challenge: **AWS Builder**
- Open Source mini challenge: **submitted** — contribution PR:
  https://github.com/AmazonAppDev/devices-agent-skills/pull/12

## About the project (paste into Devpost)

### Inspiration

I wanted to solve a familiar streaming problem without creating a new one:
when someone looks away or returns after an interruption, searching the web for
a recap or a character can reveal the very next plot point. Rewinding is slow,
and a generic AI answer cannot know exactly how far that particular viewer has
watched. ContextCue makes the playback position the boundary of what the system
is allowed to know.

### What it does

ContextCue is a remote-first Fire TV experience for catching up on a film or
identifying a character without spoilers. A viewer pauses, selects **Catch me
up** or **Who's that?**, and receives an answer grounded only in scenes at or
before the current playhead. The on-screen Watched / Upcoming bar makes that
boundary visible.

After a recap, the viewer can choose **More context**, **Keep it shorter**, or
**Explain more simply** with the D-pad. “More context” is not a paraphrase of
the previous answer: it must explain the current moment and connect it to at
least two earlier watched scenes. The viewer’s anonymous style choice is
remembered for the session; story facts and previous answers are not stored in
memory.

### How I built it

The submitted app is React Native for Vega OS with the Amazon W3C Media Player,
tested in the Vega Virtual Device. The player provides the exact playhead. The
TV app sends only an asset ID, action, and playback boundary to API Gateway;
it never sends a client-controlled timeline or future plot data.

For ingest, ContextCue parses timed WebVTT or approved catalog metadata into a
versioned cue manifest. Each segment is summarized with Amazon Nova Lite and
validated before it is published privately to Amazon S3. At playback, AWS
Lambda derives the exact manifest prefix at the playhead. A ContextCue Temporal
Agent, implemented with the Strands Agents SDK and Amazon Bedrock, must call a
read-only temporal tool before responding. An independent Spoiler Guard then
checks answer length, required watched-scene grounding, visible-character
validity, and future-entity leakage before text reaches the TV.

Amazon Bedrock AgentCore Memory stores only the bounded response-style setting
after an explicit choice. If the API, model, or network is unavailable, the
app still returns a reviewed on-device recap that respects the same boundary.

### Challenges and what I learned

The hard part was not generating a concise recap; it was proving that it could
not use information from later in the programme. Prompt instructions alone are
not a sufficient safety mechanism. I learned to enforce the constraint in
layers: filter context before inference, expose only request-scoped tools,
validate structured output after inference, and keep a deterministic fallback.

I also found that a “More context” control needs a measurable product contract.
An upper word limit alone lets a model return another short sentence. ContextCue
therefore uses a 22–30 word detailed-recap range, checks that the answer covers
the current scene plus two earlier watched cues, and preserves the viewer’s
chosen style during a transient provider failure. The result is an AI-enhanced
viewing feature that feels native to a TV remote while keeping the viewer in
control of spoilers.

## What it does

ContextCue is a timeline-aware Fire TV experience for the moment a viewer looks
away, returns after an interruption, or cannot remember a character. From the
TV remote, the viewer can pause and select **Catch me up** or **Who's that?**.
ContextCue answers at the current playhead without revealing events or
characters that appear later.

The answer is intentionally short and readable from across the room. A
Watched / Upcoming boundary makes the safety rule visible instead of asking the
viewer to trust an opaque AI response.

Recap needs differ by viewer. After **Catch me up**, a remote-first **Make this
recap better** menu lets the viewer choose **More context**, **Keep it shorter**,
or **Explain more simply**. **More context** must cover the current moment and
two earlier watched cues; it is not a rewording of the previous response.
AgentCore Memory remembers only the bounded response-style setting for the
anonymous viewing session. It never receives timeline cues, subtitles, model
answers, or programme facts.

## The problem

Searching the web for a recap or character name is disruptive and often exposes
future plot details. Rewinding is slow, and another person in the room may not
remember exactly what the viewer has already seen. This disproportionately
affects viewers returning after an interruption, families watching together,
language learners, older adults, and people who benefit from reduced cognitive
load.

## How it works

The submitted demo is a Vega OS application built with React Native for Vega and
the Amazon W3C Media Player. The player supplies the exact `currentTime`. The
app sends only `assetId`, action, and that boundary to the backend — never a
client-supplied scene list, character catalog, or future-entity list.

ContextCue includes a subtitle-first **Cue Generation Pipeline** for catalog
ingest. It parses a timed WebVTT or approved timed catalog track, sends one
source segment at a time to Amazon Nova Lite for a concise scene summary,
resolves identities from approved title-catalog aliases, validates timestamps and
source hashes, then publishes a versioned cue manifest. At playback, Lambda
loads that private S3 manifest and derives the exact prefix at or before the
viewer’s playhead. The interactive model never receives later source segments.

For both **Catch me up** and **Who's that?**, AWS Lambda resolves only the
boundary-safe prefix from the private manifest, then runs the
**ContextCue Temporal Agent**, built with the Strands Agents SDK and Amazon Nova
Lite on Amazon Bedrock. The agent must call a request-scoped tool before it can
answer: `get_watched_timeline` for recaps or `get_visible_characters` for
identification. Neither tool can return future cues or unseen characters.

The model returns a small structured response. An independent deterministic
Spoiler Guard rejects any response that skipped its required tool, is empty,
oversized, leaks a future/on-screen-invalid character, or omits an approved
description for a currently visible character, then replaces it with a reviewed
local answer.

If AWS or the network is unavailable, the same TV flow returns a reviewed local
fallback. The viewer is never left without an answer and the spoiler boundary
does not depend on the model following a prompt.

## Key features

- Standard-remote interaction with visible D-pad focus.
- Real W3C video playback, Play/Pause, rewind, fast-forward, and playhead-aware
  context.
- **Catch me up** recap generated from already-watched scenes only.
- **Who's that?** identification grounded in the latest visible cue only.
- Two-layer spoiler protection: pre-model context filtering and post-model
  deterministic validation.
- Watched / Upcoming visualization showing the active spoiler boundary.
- Automatic on-device fallback for API, Bedrock, timeout, or malformed-response
  failures.
- Viewer-controlled recap depth and language simplicity, retained for the
  anonymous viewing session by AgentCore Memory.
- TV-safe responsive layout verified at 1280×720 and 1920×1080.

## AWS Builder integration

ContextCue uses AWS as a bounded inference pipeline, not as a generic chatbot:

1. **Amazon API Gateway** exposes the `/v1/context` endpoint and applies a
   one-request-per-second rate limit with burst capacity of two.
2. **AWS Lambda** validates the narrow client contract, reads and validates the
   private versioned cue manifest from S3, constructs the playhead-specific
   context prefix, applies typed error mapping, and records structured request
   logs.
3. **Strands Agents SDK** runs the ContextCue Temporal Agent inside the Lambda
   process. It selects from two read-only request-scoped tools and has a bounded
   two-turn, token-limited agent loop.
4. **Amazon Bedrock Runtime** invokes **Amazon Nova Lite** through Strands, via
   the US cross-region inference profile (`us.amazon.nova-lite-v1:0`) with one
   bounded retry on a provider-capacity error. The agent receives no raw future
   timeline data; its tool results are the only factual source.
5. **Amazon Bedrock AgentCore Memory** stores a versioned preference event only
   after the viewer explicitly changes recap style. It is session-scoped, expires
   after three days, has long-term extraction disabled, and uses no story data.
6. The Lambda-side **Spoiler Guard** validates the model answer and required
   tool usage before it can be returned to the TV.
7. **Amazon S3** hosts two allow-listed public demo-media objects and the
   private versioned cue manifest. Only Lambda can read `manifests/*`; the TV
   client never receives the full manifest.
8. **Amazon CloudWatch Logs** receives one structured JSON record per request,
   including request ID, action, boundary, agent tool counts, token usage, guard
   outcome, latency, and memory-operation outcome (without actor/session IDs).
9. **AWS SAM / CloudFormation** defines and deploys the complete reproducible
   backend.

The application also has a client-side safety check and local fallback, so a
successful network request alone is not enough for model text to reach the UI.

## Feature requests (paste into Devpost)

### 1. First-party playhead-safe context API — Critical

Provide a documented Fire TV / Vega integration that exposes the current
playback position together with an authorized, boundary-safe prefix of timed
captions or catalog cues. The API should make it possible for an on-device or
server-side assistant to request context for exactly what the viewer has
already watched, without rebuilding a private manifest pipeline for every
application. This matters because the playback boundary is the core safety
primitive for spoiler-free AI viewing, accessibility, education, and sports
replay experiences.

### 2. TypeScript AgentCore Memory reference for bounded preferences — Important

Publish a concise Node.js/TypeScript example for a session-scoped preference
event: least-privilege IAM, typed JSON validation, bounded read latency, and a
safe fallback when Memory is unavailable. ContextCue needed exactly this
pattern for anonymous recap-style choices, and a first-party reference would
make non-conversational TV and device experiences easier to build correctly.

### 3. Maintained minimal React Native for Vega media sample — Important

Publish a small RN 0.83 example containing the dependency setup, manifest
capabilities, video surface, URL playback, focusable remote controls, and typed
media error handling. The current setup requires combining several guides and
the larger video sample. A maintained minimal path would shorten the time from
an empty project to a working Fire TV media experience.

### 4. Secure TV prototype authentication recipe — Important

Provide a recommended API Gateway and device-authentication pattern for TV
prototypes that does not ship a reusable long-lived secret in the application
bundle. ContextCue can demonstrate the flow without authentication, but a
documented short-lived or device-bound option would make the same architecture
safe to extend beyond a hackathon demo.

### 5. Vega Virtual Device screenshot command — Nice-to-have

Add a supported `vega virtual-device screenshot --output <file>` command and
document it next to the launch quickstart. Repeatable host-side screenshots
would make focus/layout regression testing, accessibility review, and demo
evidence much faster without relying on emulator-console discovery.

## Friction Log field (paste into Devpost)

Full friction log:
https://github.com/dmrvcodes/contextcue-fire-tv/blob/main/docs/FRICTION_LOG.md

It contains nine reproducible entries covering Vega remote focus, W3C media
setup, simulator screenshots and recording, CLI lifecycle, sample-media
reliability, and nested SAM/esbuild discovery. Each entry includes the attempted
task, steps, expected versus actual result, severity, workaround, and an
actionable product suggestion.

## Fire TV / Vega implementation

- React Native 0.83 for Vega OS
- Vega SDK 0.24
- Amazon React Native Kepler APIs for TV input
- Amazon W3C Media Player for rendering and playback state
- Vega Virtual Device for installation, remote-control, and layout validation
- Release packages built for `aarch64`, `armv7`, and `x86_64`

The demo video shows the release package running in the Vega Virtual Device, as
required by the Fire TV track.

## Design decisions

ContextCue is deliberately remote-first. It uses clear focus treatment, 5%
TV-safe margins, short copy, and chrome that hides during playback. Context cards
occupy one side of the picture rather than covering the whole scene. The viewer
can improve a recap with three concrete choices rather than writing a prompt.
The submitted video explains the safety boundary with an editorial diagram,
leaving the viewer experience free of developer-only UI.

The demo is video-on-demand because it provides a deterministic timeline for a
repeatable judging demo. The code also contains a live-state presentation path
(`LIVE` badge and “what has aired so far” safety wording), but live broadcast
ingestion is not claimed as demonstrated functionality in this submission.

## Potential impact

The interaction can be integrated into long-form films, episodic content,
sports replays, educational video, and family viewing. The implemented
subtitle-first ingest path derives a versioned manifest from existing WebVTT or
approved timed catalog metadata when a title is ingested or its captions change.
That lets an existing Fire TV streaming application add ContextCue without
replacing its player or generating a full-film prompt on every pause. Raw-video
analysis is a future fallback for titles without suitable timed text; it is not
claimed by this submission.

The core value is broader than recap generation: it gives the model an explicit,
testable knowledge boundary tied to the viewer's actual progress.

## What's next

- A voice entry point ("Alexa, what did I miss?") that reuses the same playback
  boundary, scoped tools, and Spoiler Guard, so voice, D-pad, and the on-screen
  card form one flow. Not built or claimed in this submission.
- Raw-video analysis as an ingest fallback for titles without suitable timed
  text, publishing the same versioned manifest format.

## What was built during the hackathon

ContextCue was created during the 2026 hackathon submission window. The work
includes the Vega application, W3C player integration, remote-first TV UI,
timeline data model, Spoiler Guard, Strands temporal agent, Bedrock and AgentCore
Memory integration, private S3 cue-manifest ingest and retrieval, Lambda/API Gateway/S3
infrastructure, deployment scripts, tests, release packaging, product feedback,
and submission documentation.

## Open Source mini challenge

- Contribution URL: https://github.com/AmazonAppDev/devices-agent-skills/pull/12
- Contribution fork/branch: https://github.com/dmrvcodes/devices-agent-skills/tree/feature/playhead-safe-ai
- Project repository URL: https://github.com/dmrvcodes/devices-agent-skills
- GitHub username: `dmrvcodes`

During the hackathon window, I added the `playhead-safe-ai` Agent Skill to the
public Amazon Devices community skill collection. It provides reusable guidance
for video and audio assistants that must answer from the viewer's current
playback boundary. The skill defines deterministic cue eligibility, request-
scoped temporal tools, post-generation validation, stale-answer invalidation,
privacy-safe memory/cache/logging boundaries, failure behavior, and a test
matrix for exact boundary edges and adversarial model output. The contribution
includes 12 reusable task scenarios, 20 positive/negative routing prompts, and
a zero-dependency evaluator that executes 26 structural and temporal-safety
checks. Its platform and security claims link to primary Amazon Vega, W3C,
Strands, Amazon Bedrock AgentCore, and OWASP documentation.

The contribution matters because prompt wording alone cannot enforce a spoiler
boundary. Future facts must be filtered before inference and the generated
answer must be validated before it reaches a TV surface. The new skill is
platform-neutral and complements the repository's existing TV focus and layout
guidance. It is directly informed by the ContextCue implementation but does not
copy application-specific code or media data. The PR reports only reproducible
repository checks and provides a protocol for host-model evaluation rather than
claiming an unverified model score.

## Verification

- Vega release build succeeds for all three target architectures.
- The release package installs and launches in the Vega Virtual Device.
- Playback, D-pad focus, OK/select, Back, Menu, rewind, and fast-forward were
  exercised in the simulator.
- End-of-video state displays `Finished` and `Watch again` at 1:18 / 1:18.
- Frontend test suite: 26 passing tests.
- Backend test suite: 86 passing tests.
- SAM template validation and build pass.
- A real end-to-end Vega → API Gateway → Lambda → Bedrock → Vega answer was
  verified.
- A real `default → feedback → AgentCore Memory recall` session was verified;
  every response was `200`, `high` confidence, and spoiler-safe.
- After the 2026-10-09 23:48 UTC deployment, 12 of 12 live requests returned
  high-confidence model answers; **More context** answers were 28–29 words and
  the next request recalled the style from AgentCore Memory.
- The local fallback was verified with an unreachable endpoint.
- The final English demo export is 2:05.8, includes the Big Buck Bunny
  attribution, and shows the Vega Virtual Device, remote flow, spoiler
  boundary, recap tailoring, AgentCore recall, character lookup, and AWS path.

Re-run the release checklist immediately before submission so these counts and
claims match the submitted commit.

## Media and intellectual property

The demo uses a 78.9-second silent excerpt from _Big Buck Bunny_, copyright ©
2008 Blender Foundation, under the Creative Commons Attribution 3.0 license.
The source, license, attribution, and modifications are documented in
`docs/MEDIA_RIGHTS.md`. The submission video must include the attribution in its
end card and YouTube/Vimeo description. No third-party music is used.

## Links

- Private repository: https://github.com/dmrvcodes/contextcue-fire-tv
- Public YouTube demo: https://www.youtube.com/watch?v=4ZfxQf8tUD8
- GitHub username: `dmrvcodes`

Keep the private repository, hosted demo media, and deployed test endpoint
available to judges through the end of the judging period.
