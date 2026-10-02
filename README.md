# ContextCue

**Understand what you're watching — without spoilers.**

ContextCue is a Fire TV / Vega OS viewing companion. At any moment, a viewer can
pause and press **Catch me up**, **Who's that?** or **Explain simply**. Catch-up and
plain-language answers come from Amazon Bedrock, which only ever receives scenes
at or before the current playback position; a deterministic Spoiler Guard then
checks every answer. "Who's that?" is answered from the character catalog,
filtered to characters already seen. Each card shows a Watched / Upcoming bar
proving which part of the timeline was used.

## Why it matters

Streaming experiences assume uninterrupted attention, fluent language, and easy
recall of every character. ContextCue helps viewers returning after an
interruption, language learners, families, older adults, and people who benefit
from lower cognitive load. The answer appears as a short TV-readable card and is
fully operable with a standard remote.

## Hackathon tracks

- Primary: **Fire TV** — React Native for Vega OS, W3C Media Player, Vega Virtual Device.
- Mini challenge: **AWS Builder** — API Gateway, AWS Lambda, and Amazon Bedrock
  (Amazon Nova Lite) are used by the live product flow.
- Possible mini challenge: **Open Source** — this repository is MIT licensed.

## Architecture

```text
Vega W3C VideoPlayer
  └─ currentTime + prior timeline cues
       ├─ Who's that? → character catalog (seen characters only)
       └─ Catch me up / Explain simply
            └─ API Gateway (rate limited)
                 └─ Lambda input validation
                      └─ Amazon Bedrock / Nova Lite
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
- Live `Vega → API Gateway → Lambda → Bedrock → Vega` response.
- On-device fallback verified with the API unreachable.
- Menu on the remote toggles a developer-proof panel (eligible scenes, model).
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

## Test the Bedrock backend

Prerequisites: AWS credentials with Bedrock access in `us-east-1`.

```bash
cd backend
npm install
npm test
AWS_REGION=us-east-1 npm run smoke:bedrock
```

Deploy with AWS SAM:

```bash
sam build
sam deploy \
  --stack-name contextcue-hackathon \
  --region us-east-1 \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --no-confirm-changeset \
  --parameter-overrides ModelId=amazon.nova-lite-v1:0
```

The currently deployed endpoint is configured in
`src/context/contextApi.ts`. For production, place the endpoint behind stronger
authorization and separate development and production stacks.

## Spoiler Guard

The protection has two independent layers:

1. Only cues whose start time is at or before `currentTime` are sent to Bedrock,
   together with notes for characters already seen.
2. The returned text is rejected if it names an entity introduced only after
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
- `src/media/` — demo media config and timeline (source of truth for the WebVTT).
- `backend/src/` — Lambda prompt, validation and deterministic output guard.
- `template.yaml` — API Gateway/Lambda/Bedrock infrastructure.
- `test/` and `backend/test/` — spoiler and prompt tests.
- `docs/` — submission copy, test plan, feedback and delivery checklist.

## Current status

This is a working vertical slice, not yet the final submission. Remaining work:
original 60–90 second story media, WebVTT captions/audio descriptions, final TV
polish, accessibility checks, app icon, full failure-state QA, repository
publication, and the under-three-minute English demo video.

## License

MIT. See [LICENSE](LICENSE).
