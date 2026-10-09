# ContextCue

**Understand what you're watching — without spoilers.**

▶️ **Demo video (2:06):** https://www.youtube.com/watch?v=pzuLkEY8f7g

ContextCue is a Fire TV / Vega OS viewing companion. At any moment, a viewer can
pause and press **Catch me up** or **Who's that?**. Catch-up answers come from
Amazon Bedrock, which only ever receives scenes at or before the current playback
position; a deterministic Spoiler Guard then checks every answer. "Who's that?"
is answered from the character catalog, filtered to characters already seen.

After a catch-up, the viewer can choose **Make this recap better** → **More
context**, **Keep it shorter**, or **Explain more simply**. ContextCue applies
the choice immediately and remembers only that response style for the anonymous
viewing session through Amazon Bedrock AgentCore Memory. It never stores scenes,
subtitles, model answers or programme facts in Memory.

It works for both kinds of Fire TV viewing. For on-demand video (`kind: "vod"`)
the player shows a progress bar and each card shows a Watched / Upcoming bar.
For live TV (`kind: "live"`, or any stream without a finite duration) the player
shows a LIVE badge and the boundary is "what has aired so far".

## Why it matters

Streaming experiences assume uninterrupted attention, fluent language, and easy
recall of every character. ContextCue helps viewers returning after an
interruption, language learners, families, older adults, and people who benefit
from lower cognitive load. The answer appears as a short TV-readable card and is
fully operable with a standard remote.

## Hackathon tracks

- Primary: **Fire TV** — React Native for Vega OS, W3C Media Player, Vega Virtual Device.
- Mini challenge: **AWS Builder** — API Gateway, AWS Lambda, the Strands Agents
  SDK, Amazon Bedrock (Amazon Nova Lite), and Amazon Bedrock AgentCore Memory
  are used by the deployed product flow. See the concise
  [AWS Builder evidence guide](docs/AWS_BUILDER_EVIDENCE.md).
- Open Source mini challenge: **entered** with a separate public contribution
  to [AmazonAppDev/devices-agent-skills](https://github.com/AmazonAppDev/devices-agent-skills/pull/12).
  The contribution adds the reusable
  [`playhead-safe-ai`](https://github.com/dmrvcodes/devices-agent-skills/tree/feature/playhead-safe-ai)
  Agent Skill for timeline-bounded media AI.

## Architecture

```text
Vega W3C VideoPlayer
  └─ currentTime + prior timeline cues
       └─ Catch me up / Who's that?
            └─ API Gateway (rate limited)
                 └─ Lambda (TypeScript): schema validation
                      └─ ContextCue Temporal Agent (Strands SDK)
                           ├─ get_watched_timeline (recap only)
                           ├─ get_visible_characters (latest cue only)
                           ├─ AgentCore Memory: bounded response-style preference
                           ├─ Amazon Bedrock / Nova Lite
                           └─ deterministic Spoiler Guard
                                └─ TV context card + Watched/Upcoming bar

Any network/AWS failure → reviewed on-device answer for the same moment
```

## Verified end-to-end

- Vega SDK 0.24 / React Native 0.83 release build for aarch64, armv7 and x86_64.
- App installation and launch on Vega Virtual Device.
- Real H.264 video playback, Play/Pause (screen and remote) and live `currentTime`.
- Player chrome auto-hides 2.5 s into playback; any remote key brings it back.
  Paused shows a compact status and controls; an open card hides the status.
- Remote rewind/forward (handled by Vega) closes the card, because the spoiler
  boundary moved.
- Back peels one layer at a time: card → controls → Home.
- TV layout: 5% title/action-safe margins, title top-left, progress bar and centred
  controls bottom, answer card in the right column, gradient scrims instead of boxes,
  Fire TV-style white focus. Scales uniformly from a 640×360 grid; verified at
  1920×1080 and 1280×720.
- Deployed `Vega → API Gateway → Lambda → Bedrock → Vega` response.
- **Make this recap better** works with the D-pad: an explicit style choice
  changes the current response and the next Catch me up recalls it from
  AgentCore Memory within the anonymous viewing session.
- On-device fallback verified with the API unreachable.
- Local, client-API and backend spoiler-boundary tests.

## Run the Vega app

Prerequisites: Node 22, Vega CLI, Vega SDK 0.24 and a running Vega Virtual Device.

```bash
npm install
npm run typecheck
npm test
npm run build:release
vega run-app \
  build/private/kepler/contextcue-fire-tv/undefined/vega/aarch64/Release/contextcue-fire-tv_aarch64.vpkg \
  dev.contextcue.firetv.main \
  -d VirtualDevice
```

## Backend

One Lambda behind one API Gateway endpoint, written in TypeScript without a
framework. Dependencies are wired by hand in a composition root, so every layer
is a plain function that is tested in isolation.

```text
backend/src/
├── domain/            contracts, typed errors, Spoiler Guard
├── application/       GenerateContextCue use case + ports (generator, logger)
├── agent/             Strands temporal tools: watched timeline and visible characters
├── infrastructure/    Strands/Bedrock adapter, prompt, JSON logger
├── http/              request schema, responses and status codes, handler
└── composition-root.ts  wires the above; the Lambda entry point
```

| Status | When |
|---:|---|
| 200 | Answer served (`confidence: "fallback"` when the guard replaced the model's answer) |
| 400 | Body is not JSON |
| 422 | JSON that does not match the contract; `issues` lists each field |
| 429 | Bedrock throttled the call (`retry-after: 1`) |
| 502 | Bedrock unavailable or denied |
| 504 | Bedrock did not answer within 6 s (the app gives up at 7 s) |
| 500 | Unexpected error; details stay in the logs |

Every response carries `x-request-id`; each request logs one JSON line
(`context_cue_served`, `context_cue_rejected` or `context_cue_failed`) with that
id, the action, boundary, cue count, guard outcome and latency, so CloudWatch
Logs Insights can filter on any field. Whatever the status, the app falls back
to its reviewed on-device answer for any non-200 response.

Tests run on Node's built-in runner with TypeScript type stripping (Node 22.18+):

```bash
cd backend
npm install
npm run typecheck
npm test
AWS_PROFILE=contextcue AWS_REGION=us-east-1 npm run smoke:bedrock   # real Strands + Bedrock call
```

Deploy (AWS SAM; esbuild bundles the handler and the AWS SDK into one minified
file). From the project root, with the AWS account pinned via `.envrc`:

```bash
npm run deploy:backend
```

This checks the account, runs the backend tests, builds, shows the change set
for confirmation, deploys, and writes the stack's API URL into
`src/config/backendEndpoint.json` (`npm run config:backend` does only that last
step). The app reads its endpoint from that file.

Security notes for this demo: the endpoint is unauthenticated and rate limited
(1 request/s, burst 2). CORS is `*` only so the API can be tried from a browser —
the Vega app is a native client and is not subject to CORS. A production
deployment would add authentication (API keys or IAM) and name its origins.

### AgentCore Memory privacy boundary

The stack owns a single `AWS::BedrockAgentCore::Memory` resource with a three-day
short-term event expiry. The client creates opaque, in-memory `actorId` and
`sessionId` values — no sign-in, name, email or programme identifier is sent.
The backend accepts only three enum values (`more_context`, `shorter`,
`simpler`) and stores a versioned JSON preference event with long-term
extraction explicitly disabled. Memory access is best-effort and limited to
`CreateEvent` and `ListEvents` on that one resource; if it is unavailable, the
same spoiler-safe answer still returns without personalization.

This is intentionally not a plot-memory feature:

```text
AgentCore Memory  → how to phrase the recap
Temporal tools    → the only source of plot facts
Spoiler Guard     → final enforcement before display
```

## Spoiler Guard

The protection has two independent layers:

1. The Strands agent receives no programme facts in its prompt. It must read an
   action-specific, request-scoped tool: the watched timeline for a recap or
   characters visible in the latest cue for identification. Those tools never
   expose cues or names after `currentTime`.
2. The returned text is rejected if the required tool was not used, if it names an entity introduced only after
   that boundary, is too long for the TV card, or (for "Who's that?") names
   someone who is not on screen. The reviewed answer for that moment is shown
   instead.

This is intentionally more testable than relying on a prompt alone.

## Demo media and rights

The demo media package has one source of truth,
[`src/media/demoPackage.json`](src/media/demoPackage.json): the video URL, duration,
attribution, character notes and the scene cues. The engine reads it directly
and [`assets/contextcue-demo.vtt`](assets/contextcue-demo.vtt) is generated from
it with `npm run media:vtt`. `test/demoMedia.spec.ts` fails if the two diverge.

Each cue may describe only what is on screen by its own start time.

Video excerpt: Big Buck Bunny
Copyright © 2008 Blender Foundation / www.bigbuckbunny.org
Licensed under Creative Commons Attribution 3.0.
Used as a short, silent excerpt for the ContextCue demonstration.

The excerpt is 78.9 s of silent 1280×720 H.264, cut on shot boundaries from
the official Blender Foundation 1080p release. Rebuild it with
`scripts/cut-demo.sh <bbb_sunflower_1080p_30fps_normal.mp4>`; the rendered MP4
is not committed.

Hosted copy: the public S3 bucket defined in `template.yaml` serves only
`contextcue-demo.mp4` and `contextcue-demo.vtt`; the bucket cannot be listed.

## Repository map

- `src/App.tsx` — TV experience and W3C player.
- `src/context/` — boundary selection, local fallback, client API integration.
- `src/config/` — backend endpoint generated from the deployed stack.
- `src/media/` — demo media config and timeline (source of truth for the WebVTT).
- `backend/src/` — TypeScript Lambda: domain, application, infrastructure and HTTP layers.
- `template.yaml` — API Gateway/Lambda/Bedrock infrastructure.
- `test/` and `backend/test/` — spoiler and prompt tests.
- `docs/` — submission copy, test plan, feedback and delivery checklist.

## Submission readiness

The submitted scope is a VOD proof of concept with a deterministic, licensed
demo timeline. The final English demo edit is 2:05.8 and shows Vega Virtual
Device, remote-first context recovery, temporal safety, recap tailoring,
AgentCore preference recall and the deployed AWS request path.

Before Devpost submission, publish the final video, add its public URL to
[`docs/SUBMISSION_DRAFT.md`](docs/SUBMISSION_DRAFT.md), share this private
repository with the listed reviewers, and use
[`docs/DELIVERY_CHECKLIST.md`](docs/DELIVERY_CHECKLIST.md) for the remaining
human submission actions. Captions, a full accessibility pass and a tested live
stream remain post-submission improvements; they are not claimed as demonstrated
features.

## License

MIT. See [LICENSE](LICENSE).
