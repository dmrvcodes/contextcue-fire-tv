# ContextCue release test plan

Run this plan against the exact commit submitted to Devpost. Record the commit
SHA and final package checksum in `DELIVERY_CHECKLIST.md`.

## Automated gates

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm --prefix backend ci
npm --prefix backend run typecheck
npm --prefix backend test
npm --prefix backend run cues:verify -- \
  --manifest ../assets/manifests/contextcue-demo.json \
  --vtt ../assets/contextcue-demo.vtt
sam validate --lint
PATH="$PWD/backend/node_modules/.bin:$PATH" sam build
npm run build:release
```

Acceptance criteria:

- TypeScript produces no errors.
- ESLint produces no errors; the two documented Amazon
  system-distributed-library warnings are acceptable.
- Frontend tests pass (currently 24).
- Backend tests pass (currently 72), including private-manifest S3 loading and
  caching, WebVTT parsing, one-segment-at-a-time generation, source-hash
  provenance, server-side playhead filtering, Strands tool isolation, mandatory
  tool-use checks, loop-limit rejection, and error mapping.
- Cue-manifest verification proves every deployed cue maps to exactly one source
  WebVTT segment with matching timestamp, text, and SHA-256 source hash.
- SAM validates and builds successfully.
- Vega manifest validation reports zero errors.
- Release VPKGs are produced for `aarch64`, `armv7`, and `x86_64`.
- The staged package contains `assets/image/contextcue-icon.png` and
  `assets/contextcue-demo.vtt`.

## AWS smoke tests

With the project-specific AWS profile and region active:

```bash
scripts/check-aws-account.sh
(cd backend && npm run smoke:bedrock)
```

Then send one valid request to the deployed `/v1/context` endpoint and verify:

- HTTP 200;
- `x-request-id` response header;
- `spoilerSafe: true`;
- expected model identifier and source cue count;
- corresponding structured Lambda log in CloudWatch;
- no unexpected throttling, timeout, or error spike.

Then verify that the deployed request cannot trust client programme data:

```bash
curl -sS -X POST "$CONTEXT_API_URL" \
  -H 'content-type: application/json' \
  --data '{"assetId":"contextcue-demo","action":"recap","boundary":54}'
```

- HTTP `200` and `spoilerSafe: true` after the manifest is published;
- CloudWatch emits `cue_manifest_loaded` once for a cold Lambda container;
- a request for an unknown asset returns generic `503 cue_manifest_unavailable`;
  the Lambda role intentionally lacks bucket listing permission, so title-object
  existence is not exposed through the public endpoint;
- a request body containing extra `cues`, `characters`, or `futureOnlyEntities`
  cannot change the server-derived context.

Do not place credentials or account identifiers in screenshots or submission
copy.

## AgentCore Memory: viewer recap style

- [ ] Open **Catch me up**, then select **Make this recap better** → **More context**.
- [ ] Verify the refreshed answer is spoiler-safe and the card reads `TAILORED FOR THIS SESSION`.
- [ ] Press Play, pause at another boundary, then open **Catch me up** again; verify the style is retained.
- [ ] Repeat with **Keep it shorter** and verify the answer has no more than 14 words.
- [ ] Repeat with **Explain more simply** and verify the answer uses the same spoiler boundary.
- [ ] Make AgentCore unavailable; verify Catch me up still returns a safe answer and the preference control does not block playback.
- [ ] Inspect CloudWatch for `agentcore_preference_saved` followed by `agentcore_preference_loaded`; verify logs contain no scene text, subtitles, actor ID or session ID.

## Vega Virtual Device matrix

| Scenario                 | Expected result                                      |                                   Status |
| ------------------------ | ---------------------------------------------------- | ---------------------------------------: |
| Clean install and launch | Home screen renders with Start demo focused          |                                   Passed |
| D-pad focus              | Focus moves predictably between visible actions      |                                   Passed |
| OK/select                | Focused action executes once                         |                                   Passed |
| Playback                 | H.264 video renders and time advances                |                                   Passed |
| Play/Pause               | Screen and remote controls stay synchronized         |                                   Passed |
| Chrome timeout           | Controls hide after 2.5 seconds while playing        |                                   Passed |
| Chrome reveal            | A remote key reveals controls                        |                                   Passed |
| Catch me up              | Playback pauses and a boundary-safe recap appears    |                                   Passed |
| Who's that?              | Only characters introduced by the playhead are named |                                   Passed |
| Rewind/forward           | Playhead changes and any stale context card closes   |                                   Passed |
| Back from card           | Card closes without leaving player                   |                                   Passed |
| Back from controls       | Controls hide                                        |                                   Passed |
| Back from clean player   | App returns to Home                                  |                                   Passed |
| Menu                     | Internal diagnostic panel toggles (not part of submitted UX or video) | Passed |
| End of VOD               | `Finished`, 1:18 / 1:18, `Watch again`               |                                   Passed |
| Watch again              | Same media restarts from 0:00                        | Code-verified; final VVD retest required |
| 1280×720 layout          | No clipping; focus and text remain readable          |                                   Passed |
| 1920×1080 layout         | No clipping; safe margins are preserved              |                                   Passed |
| Real Bedrock answer      | Model answer and evidence display in Vega            |                                   Passed |
| Unreachable API          | Reviewed local fallback appears                      |                                   Passed |
| Live stream presentation | `LIVE` semantics; never `Watch again`                |                                  Pending |
| Closed captions          | Caption selection and system styling                 |                                  Pending |
| Screen reader            | Labels, order, and announcements                     |                                  Pending |

Physical Fire TV hardware is optional under the hackathon rules because the
video can demonstrate the app in the Fire TV/Vega simulator.

## Spoiler adversarial cases

1. Ask at 0:00: no character or event introduced later may appear.
2. Send client-provided cues out of order: they must be ignored because the API
   derives its timeline from private S3 rather than the request body.
3. Attempt to include a cue after the boundary: it cannot reach prompt
   construction because Lambda selects only the private manifest prefix.
4. Name a future-only character in the model answer: the guard must replace the
   answer with the reviewed fallback.
5. Ask immediately before and after a character introduction: the answer may
   change only after the boundary crosses that cue.
6. Return prose, malformed JSON, an empty answer, or an oversized answer: the
   model candidate must not reach the TV unchanged.
7. Make the agent skip its action-specific tool or exhaust its two-turn budget:
   no model text may reach the TV; the reviewed fallback must be used.
8. Throttle, deny, or time out Bedrock: the HTTP layer must map the typed error
   and the Vega app must show its local answer.
9. Seek while a card is open: the stale card must close because its evidence no
   longer matches the playhead.

## Video evidence acceptance

- Capture the actual release package in Vega Virtual Device.
- Show the virtual remote briefly to prove D-pad/OK control.
- Keep the app full-screen for the core interaction.
- Show Catch me up, recap tailoring, Who's that?, the boundary explanation,
  and resume playback. Do not show internal diagnostic UI.
- Do not present the live-state code path as a tested live-broadcast integration.
- Keep all UI and narration in English.
- Keep the video under three minutes.
- Include CC BY 3.0 attribution and no unlicensed music or footage.

## Final release acceptance

- Remote `main` SHA matches the locally tested SHA.
- Private-repository reviewers have current invitations.
- Public S3 media and API endpoint work without entrant credentials; the cue
  manifest itself remains private and Lambda can load it.
- Demo succeeds from a clean install three consecutive times.
- Public YouTube/Vimeo video works while signed out.
- Repository, video, and AWS test surface remain available through judging.
