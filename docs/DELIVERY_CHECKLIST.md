# Delivery checklist

## Working product

- [x] Vega project builds and launches.
- [x] W3C video playback and current timestamp work in VVD.
- [x] Remote-first focus UI and ContextCue actions exist.
- [x] Live API Gateway → Lambda → Bedrock result appears in Vega.
- [x] Deterministic local fallback and Spoiler Guard exist.
- [ ] Replace temporary clip with original/licensed 60–90 second story.
- [ ] Add aligned WebVTT captions/audio descriptions.
- [x] Add app icon and final brand assets.
- [ ] Add loading, offline and retry states.
- [ ] Verify Back behavior and every D-pad/media button.
- [ ] Run the clean-install demo three times.

## Repository

- [x] Source, infrastructure, tests and run instructions included.
- [x] MIT license included.
- [ ] Commit and push the release changes to the **private** GitHub repository.
- [ ] Confirm no credentials/secrets or private user data are committed.
- [ ] At submission time, invite `chris-trag`, `knmeiss`, `giolaq`,
  `anishamalde`, `mosesroth`, and `emersonsklar`.
- [ ] Confirm all invitations are pending/accepted and less than seven days old.

## Devpost

- [x] Project description draft.
- [x] AWS integration description.
- [x] Product feedback draft.
- [x] Friction log draft for judging bonus.
- [ ] Record/edit a public English demo under three minutes.
- [ ] Fill repository and video URLs.
- [ ] Select Fire TV primary track and AWS Builder mini challenge.
- [ ] Enter Open Source only after confirming a qualifying public contribution.
- [ ] Explain exactly what was built during the hackathon window.
- [ ] Submit before the displayed Devpost deadline; do not rely on the final hour.

## Operational safety

- [x] API input length is bounded and stage is throttled.
- [ ] Add budget alert and inspect CloudWatch after demo recording.
- [ ] Decide whether to keep or delete the AWS stack after judging.
- [ ] For production, replace the public demo endpoint with authenticated access.
