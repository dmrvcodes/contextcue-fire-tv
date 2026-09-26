# ContextCue

**Understand what you're watching — without spoilers.**

ContextCue is a Fire TV / Vega OS viewing companion. At any moment, a viewer can
pause and ask **What did I miss?**, **Who is this?**, or **Simplify**. The app sends
only timeline cues at or before the current playback position to Amazon Bedrock,
then applies a second deterministic Spoiler Guard before showing the answer.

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
       └─ API Gateway (rate limited)
            └─ Lambda input validation
                 └─ Amazon Bedrock / Nova Lite
                      └─ deterministic Spoiler Guard
                           └─ TV context card

Any network/AWS failure → local boundary-safe fallback
```

## Verified end-to-end

- Vega SDK 0.24 / React Native 0.83 release build for aarch64, armv7 and x86_64.
- App installation and launch on Vega Virtual Device.
- Real H.264 video playback, Play/Pause and live `currentTime`.
- Context card pauses at the captured boundary.
- Live `Vega → API Gateway → Lambda → Bedrock → Vega` response.
- Local and backend spoiler-boundary tests.

Evidence screenshots are in the workspace `outputs/screenshots` folder; they are
not committed because the current video is temporary test media.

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

1. Only cues whose start time is at or before `currentTime` are sent to Bedrock.
2. The returned text is rejected if it names an entity introduced only after
   that boundary. A deterministic local response is shown instead.

This is intentionally more testable than relying on a prompt alone.

## Demo media and rights

The current 10-second Big Buck Bunny clip is temporary technical test media.
Before recording the submission video, replace it with original footage or a
clearly licensed asset, add the exact license/attribution here, and align the
reviewed WebVTT/scene timeline with that asset.

## Repository map

- `src/App.tsx` — TV experience and W3C player.
- `src/context/` — boundary selection, local fallback, client API integration.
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
