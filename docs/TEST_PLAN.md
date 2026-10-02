# ContextCue test plan

## Automated gates

- `npm run typecheck` — no TypeScript errors.
- `npm run lint` — no errors; system-distributed-library notices are expected.
- `npm test` — timeline boundary and future-entity leakage tests.
- `cd backend && npm run typecheck && npm test` — domain guard, use case, Bedrock adapter (faked client), request schema and HTTP status mapping.
- `cd backend && npm run smoke:bedrock` — one real Bedrock call through the production modules.
- `npm run build:release` — valid Vega manifest and VPKGs for all targets.

## Device matrix

| Scenario | Vega Virtual Device | Physical Fire TV |
|---|---:|---:|
| Install and launch | Passed | Not required by hackathon; optional |
| D-pad focus order | Passed manually | Optional |
| OK/select actions | Passed manually | Optional |
| Back closes card, then returns home | Passed | Optional |
| Play/Pause | Passed | Optional |
| Current-time boundary updates | Passed | Optional |
| Remote rewind/forward close the card | Passed | Optional |
| Controls auto-hide during playback, D-pad reveals | Passed | Optional |
| Back: card → controls → Home | Passed | Optional |
| Layout at 1280×720 and 1920×1080 | Passed | Optional |
| Menu toggles developer proof | Passed | Optional |
| Bedrock response displayed | Passed | Optional |
| Offline/local fallback | Passed (unreachable API build) + automated | Optional |
| Captions and system caption styling | Pending | Optional |

## Spoiler adversarial cases

1. Ask at 0 seconds: no later character or event may appear.
2. Inject a model answer naming a future-only entity: local fallback must replace it.
3. Ask immediately before and after a character introduction: answer changes only after boundary crossing.
4. Put future facts in an untrusted cue after the boundary: cue must never enter the request.
5. Return invalid JSON or time out Bedrock: local answer appears within seven seconds.

## Release acceptance

- No copyrighted or trademarked submission footage without documented permission.
- Video, WebVTT and timeline descriptions refer to the same scene and timestamps.
- Every interactive element has visible focus and an accessibility label.
- Text remains readable at 10-foot distance and does not cover critical action.
- Demo succeeds from a clean install three consecutive times.
- Public endpoint is throttled and CloudWatch shows no unexpected traffic/errors.
