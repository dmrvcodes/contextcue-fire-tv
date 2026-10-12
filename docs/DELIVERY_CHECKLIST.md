# Submission delivery checklist

Deadline: **October 23, 2026 at 12:00 PM Pacific Time**
(**22:00 Europe/Kyiv**, before the DST change). Submit earlier than the final
hour. Keep judging access available through November 20, 2026 at 12:00 PM PT.

This checklist was reconciled with the submitted Devpost form, repository access,
and live service on **2026-10-12**. Open boxes are deliberately limited to
external actions that cannot be proven from the repository.

## 1. Eligibility and entry

- [ ] Confirm the entrant is of legal age and eligible under the official rules.
- [ ] Confirm the intended individual/team identity and authorized representative
      on Devpost.
- [x] Join the hackathon and submit the Devpost entry (five of five steps shown
      complete in the 2026-10-12 submission screenshot).
- [x] Primary track selected in Devpost: **Fire TV**.
- [x] Mini challenge selected in Devpost: **AWS Builder**.
- [x] Open Source mini challenge contribution created during the submission
      window: https://github.com/AmazonAppDev/devices-agent-skills/pull/12
- [x] Contribution fork/branch is public:
      https://github.com/dmrvcodes/devices-agent-skills/tree/feature/playhead-safe-ai
- [x] Open Source mini challenge selected in Devpost; the contribution URL,
      fork URL, GitHub username, and write-up are entered.

## 2. Working Fire TV / Vega project

- [x] Release package builds for `aarch64`, `armv7`, and `x86_64`.
- [x] Manifest validates with zero errors.
- [x] Release package installs and launches in Vega Virtual Device.
- [x] W3C video playback and advancing `currentTime` boundary work in VVD.
- [x] D-pad, OK/select, Back, Menu, Play/Pause, rewind, and fast-forward tested.
- [x] Context card and controls verified at 1280×720 and 1920×1080.
- [x] End state verified: `Finished`, `Watch again`, and 1:18 / 1:18.
- [x] App icon and build number included in the release package.
- [x] Re-run API Gateway → Lambda → private S3 cue manifest → Strands → Bedrock
      after the deployment: real recap and character requests returned `200`,
      `high`, and `spoilerSafe: true` on 2026-10-12.
- [x] Confirm `manifests/contextcue-demo.json` is private (anonymous read 403)
      and Lambda serves the resulting context answers.
- [x] Deterministic local fallback and Spoiler Guard verified.
- [ ] Run the final submitted commit from a clean install three consecutive times.
- [x] Build the current `main` release successfully.
- [ ] Create and push an immutable final-submission tag after the last
      documentation and Devpost edits.

Previous checkpoint tag: `submission-ready-2026-10-09`.

Final tag: `submission-ready-2026-10-12`.

VPKG archive hashes are intentionally not recorded: Vega packaging embeds
non-source metadata, so byte hashes change across clean builds of identical
source. The immutable Git tag and fresh release build are the reproducible
evidence.

## 3. Repository requirements

- [x] Repository URL: https://github.com/dmrvcodes/contextcue-fire-tv
- [x] Source, infrastructure, tests, assets/configuration, and run instructions
      are present.
- [x] MIT license is present, although the submission repository is private.
- [x] Demo media source, license, attribution, modifications, and rebuild process
      are documented.
- [x] No tracked credentials, private keys, or private user data found in the
      repository audit performed before this checklist update.
- [x] Commit and push every release/documentation change to `main`.
- [x] Verify the remote `main` SHA matches local `main`.
- [x] Verify the public S3 demo media URLs remain accessible without credentials
      (`contextcue-demo.mp4` and `contextcue-demo.vtt` both returned HTTP 200
      on 2026-10-12).
- [x] Verify the current release build, tests, and README run path from the
      checked-out repository (2026-10-12).

## 4. Private repository access

Add access when submitting, not weeks in advance; GitHub invitations expire
after seven days. Keep access active through judging.

- [x] `devposttesting` has active repository access; confirm it remains the
      GitHub account used for `testing@devpost.com` at submission time.
- [x] Active reviewer access: `devposttesting`, `anishamalde`, `mosesroth`,
      `emersonsklar`, and `knmeiss` (checked 2026-10-12).
- [ ] Confirm `chris-trag` accepts the invitation sent 2026-10-09, or re-send
      it before its seven-day window closes.
- [ ] Confirm `giolaq` accepts the invitation sent 2026-10-09, or re-send it
      before its seven-day window closes.
- [ ] Remove `yurii-bli` if the corporate account should not retain write
      access. This is a privacy cleanup, not an eligibility requirement.

## 5. Demonstration video

- [x] Record the release build running in the Vega Virtual Device.
- [x] Show actual remote interaction, not only a mockup or architecture slide.
- [x] Keep the final edit under 3:00: final export is 2:05.8.
- [x] Use English narration and English on-screen text.
- [x] Show the core flow in the first minute: playback → Catch me up → spoiler
      boundary.
- [x] Show Who's that? with its current-boundary safety treatment.
- [x] Show AWS implementation through temporal-safety and request-path diagrams.
- [x] Keep offline fallback evidence in code/docs rather than weakening the
      product narrative with a simulated failure.
- [x] Do not claim live broadcast ingestion as demonstrated functionality.
- [x] Include Big Buck Bunny CC BY 3.0 attribution in the end card.
- [x] Use no copyrighted music or other unlicensed footage.
- [x] Paste the prepared CC BY attribution into the public-video description.
- [x] Upload the final 2:05.8 export publicly to YouTube or Vimeo:
      https://www.youtube.com/watch?v=4ZfxQf8tUD8
- [ ] Watch the uploaded video while signed out and verify audio, text size, and
      public visibility.
- [x] Add the public URL to Devpost and `docs/SUBMISSION_DRAFT.md`.

## 6. Devpost form

- [x] English project description prepared.
- [x] Fire TV implementation and simulator evidence described.
- [x] AWS Builder services and integration described.
- [x] Product feedback covers every Amazon tool/API/SDK/service used.
- [x] Feature requests include rationale and priority.
- [x] Friction logs contain every requested field for the potential 10% bonus.
- [x] Work built during the hackathon window is explicitly described.
- [x] Media rights and attribution are documented.
- [x] Paste and proofread the final description in Devpost.
- [x] Paste Product Feedback and Feature Requests.
- [x] Select **Fire TV** plus both **AWS Builder** and **Open Source** mini challenges.
- [x] Add repository and public demo-video URLs.
- [x] Verify every submission field and submit (five of five steps complete).
- [ ] Replace the bare Friction Log URL with the short introduction from
      `docs/SUBMISSION_DRAFT.md`, then save the submission again.
- [ ] Upload a custom 3:2 thumbnail and three product-focused gallery images:
      hero context card, recap-personalization state, and Vega Virtual Device
      with remote focus. This improves judge-facing presentation; it is not a
      formal eligibility requirement.

## 7. Operational safety and judging availability

- [x] API input size is bounded.
- [x] API Gateway stage is throttled.
- [x] Strands agent, Bedrock call, and client request have bounded timeouts.
- [x] Programme context is resolved server-side from a private, provenance-checked
      S3 cue manifest; the client cannot inject scene or character data.
- [x] AWS budget alert exists (`monthly-cost-alerts`, USD 100).
- [x] Inspect CloudWatch after the deployed release smoke test: no application
      errors; temporal requests completed in 1.27–2.16 s on 2026-10-09.
- [ ] Confirm the deployed stack and media bucket will remain available through
      the judging period.
- [ ] Do not delete the AWS stack or revoke judge access before judging ends.
- [ ] After judging, decide whether to retain or delete the stack and public
      media objects.

## 8. Quality improvements that are not eligibility blockers

- [ ] Add user-visible loading, offline, and retry states beyond the automatic
      local fallback.
- [ ] Add a real caption track to the W3C player; the current WebVTT file is
      timeline context data, not demonstrated closed-caption playback.
- [ ] Run a screen-reader/accessibility pass in addition to labels and focus QA.
- [ ] Test the live-state presentation path with a known-good live stream before
      describing it as a shipped feature.
