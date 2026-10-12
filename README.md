# ContextCue

**Understand what you're watching — without spoilers.**

▶️ **Demo video (2:06):** https://www.youtube.com/watch?v=4ZfxQf8tUD8

ContextCue is a Fire TV / Vega OS viewing companion. At any moment, a viewer can
pause and press **Catch me up** or **Who's that?**. Catch-up answers come from
Amazon Bedrock, but the TV client supplies only a title ID and playback position.
Lambda resolves the preceding timeline from a private, versioned S3 cue manifest;
Amazon Bedrock therefore receives only scenes at or before the current playback
position. A deterministic Spoiler Guard then checks every answer. "Who's that?"
names only the characters the title catalog marks as visible in the latest
watched cue, with their approved descriptions: the agent must read them through
its scoped tool, and the guard verifies that exact set before display.

After a catch-up, the viewer can choose **Make this recap better** → **More
context**, **Keep it shorter**, or **Explain more simply**. ContextCue applies
the choice immediately and remembers only that response style for the anonymous
viewing session through Amazon Bedrock AgentCore Memory. It never stores scenes,
subtitles, model answers or programme facts in Memory.

The submitted, end-to-end demo is video on demand (`kind: "vod"`): the player
shows a progress bar and each card shows a Watched / Upcoming bar. The client
also contains a live-state presentation path (`kind: "live"`, or a stream
without a finite duration) that uses a LIVE badge and the boundary “what has
aired so far.” Live broadcast ingestion is not demonstrated or claimed as a
shipped feature in this submission.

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
Catalog ingest (offline, per title)
  WebVTT / timed catalog metadata
    └─ Cue Generation Pipeline
         ├─ one bounded source segment per Bedrock Nova Lite invocation
         ├─ catalog alias resolution + source-hash validation
         └─ versioned cue manifest → private Amazon S3

Playback (online)
  Vega W3C VideoPlayer
    └─ assetId + currentTime + action
         └─ API Gateway (rate limited)
              └─ Lambda: private S3 manifest prefix + schema validation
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
- Deployed `Vega → API Gateway → Lambda → private S3 cue manifest → Bedrock → Vega` response.
- **Make this recap better** works with the D-pad: an explicit style choice
  changes the current response and the next Catch me up recalls it from
  AgentCore Memory within the anonymous viewing session.
- On-device fallback verified with the API unreachable.
- Local, client-API and backend spoiler-boundary tests.

## Run the Vega app

Prerequisites: Node 22, Vega CLI and Vega SDK 0.24. The app talks to the
deployed backend in `src/config/backendEndpoint.json`, so no AWS account is
needed to run it.

```bash
npm install
npm run typecheck
npm test
npm run build:release
vega virtual-device start
vega device list   # wait until "VirtualDevice" is listed
vega run-app \
  build/private/kepler/contextcue-fire-tv/undefined/vega/aarch64/Release/contextcue-fire-tv_aarch64.vpkg \
  dev.contextcue.firetv.main \
  -d VirtualDevice
```

Right after `Virtual device ready.`, `vega run-app` can still report
`Couldn't find device 'VirtualDevice'` for a few seconds. Wait until
`vega device list` shows the device and run the same command again. In the app,
press OK on **Start demo**, OK on **Play**, then use the D-pad to reach
**Catch me up** or **Who's that?** at any moment.

## Backend

One Lambda behind one API Gateway endpoint, written in TypeScript without a
framework. Dependencies are wired by hand in a composition root, so every layer
is a plain function that is tested in isolation.

```text
backend/src/
├── domain/            contracts, typed errors, Spoiler Guard
├── application/       use cases + server-side manifest-to-context boundary
├── agent/             Strands temporal tools: watched timeline and visible characters
├── infrastructure/    Strands, Bedrock, private-S3 manifest adapter, JSON logger
├── pipeline/          WebVTT parser and bounded offline cue-manifest builder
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
| 503 | Private cue manifest is unavailable, unknown to the least-privilege role, or fails validation (`retry-after: 1`) |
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
AWS_PROFILE=contextcue AWS_REGION=us-east-1 npm run cues:verify -- \
  --manifest ../assets/manifests/contextcue-demo.json \
  --vtt ../assets/contextcue-demo.vtt
AWS_PROFILE=contextcue AWS_REGION=us-east-1 npm run smoke:bedrock   # real Strands + Bedrock call
```

Deploy (AWS SAM; esbuild bundles the handler and the AWS SDK into one minified
file). From the project root, with the AWS account pinned via `.envrc`:

```bash
npm run deploy:backend
```

This checks the account, runs the backend tests and cue-manifest provenance
verification, builds, shows the change set for confirmation, deploys, writes
the stack's API URL into
`src/config/backendEndpoint.json` (`npm run config:backend` does only that last
step), then publishes the verified manifest to the stack-owned private S3 key.
The app reads its endpoint from that file.

To generate a new title manifest at catalog ingest time, run the deliberately
offline command below. It invokes Nova Lite once per timed source segment, so a
later subtitle line never enters an earlier cue-generation request.

```bash
cd backend
AWS_PROFILE=contextcue AWS_REGION=us-east-1 npm run cues:generate -- \
  --vtt ../assets/contextcue-demo.vtt \
  --catalog config/contextcue-demo.catalog.json \
  --out ../assets/manifests/contextcue-demo.json
```

Security notes for this demo: the endpoint is unauthenticated and rate limited
(1 request/s, burst 2). The request contract accepts no scene text, character
metadata, or future-entity list from the client: only `assetId`, playback
boundary, action, and an optional opaque viewer session. CORS is `*` only so the
API can be tried from a browser — the Vega app is a native client and is not
subject to CORS. A production deployment would add authentication (API keys or
IAM) and name its origins.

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
   someone who is not on screen, or omits an approved description for a visible
   character. The reviewed answer for that moment is shown instead.

This is intentionally more testable than relying on a prompt alone.

## Demo media and rights

The on-device fallback has one source of truth,
[`src/media/demoPackage.json`](src/media/demoPackage.json): the video URL,
duration, attribution, character notes and deterministic fallback timeline.
[`assets/contextcue-demo.vtt`](assets/contextcue-demo.vtt) is generated from it
with `npm run media:vtt`; `test/demoMedia.spec.ts` fails if the two diverge.

The deployed path does **not** trust that app-bundled timeline. At catalog
ingest, the Cue Generation Pipeline reads the timed VTT track and
[`backend/config/contextcue-demo.catalog.json`](backend/config/contextcue-demo.catalog.json),
creates `assets/manifests/contextcue-demo.json`, and records a SHA-256 source
hash for each source segment. The artifact is provenance-checked in CI/deploy
and uploaded to a private S3 key read only by Lambda.

The licensed demo excerpt is silent, so its VTT is a compact descriptive demo
fixture rather than a claim of native closed captions. Production ingestion
accepts a publisher's existing caption/VTT track or approved timed catalog
metadata; ContextCue does not claim that it performs raw-video understanding.

Each cue may describe only what is on screen by its own start time.

Video excerpt: Big Buck Bunny
Copyright © 2008 Blender Foundation / www.bigbuckbunny.org
Licensed under Creative Commons Attribution 3.0.
Used as a short, silent excerpt for the ContextCue demonstration.

The excerpt is 78.9 s of silent 1280×720 H.264, cut on shot boundaries from
the official Blender Foundation 1080p release. Rebuild it with
`scripts/cut-demo.sh <bbb_sunflower_1080p_30fps_normal.mp4>`; the rendered MP4
is not committed.

The S3 bucket defined in `template.yaml` publicly serves only
`contextcue-demo.mp4` and `contextcue-demo.vtt`; the bucket cannot be listed.
`manifests/contextcue-demo.json` is intentionally private and Lambda has the
only runtime `s3:GetObject` permission for it.

## Repository map

- `src/App.tsx` — TV experience and W3C player.
- `src/context/` — boundary selection, local fallback, client API integration.
- `src/config/` — backend endpoint generated from the deployed stack.
- `src/media/` — demo media config and local fallback timeline.
- `assets/manifests/` — generated, provenance-checked cue-manifest artifact.
- `backend/config/` — title catalog metadata used by bounded ingest.
- `backend/src/` — TypeScript Lambda: domain, application, infrastructure and HTTP layers.
- `template.yaml` — API Gateway/Lambda/Bedrock infrastructure.
- `test/` and `backend/test/` — spoiler and prompt tests.
- `docs/` — submission copy, test plan, feedback and delivery checklist.

## Submission readiness

The submitted scope is a VOD proof of concept with a deterministic, licensed
demo timeline and a deployable subtitle-first cue-ingest path. The final English
demo edit is 2:05.8 and shows Vega Virtual Device, remote-first context
recovery, temporal safety, recap tailoring, AgentCore preference recall and the
deployed AWS request path.

The demo video is public at https://www.youtube.com/watch?v=4ZfxQf8tUD8.
Reviewer access and the remaining human submission actions are tracked in
[`docs/DELIVERY_CHECKLIST.md`](docs/DELIVERY_CHECKLIST.md). Captions, a full accessibility pass and a tested live
stream remain post-submission improvements; they are not claimed as demonstrated
features.

## License

MIT. See [LICENSE](LICENSE).
