# Submission documentation

All hackathon submission material is in English, as required. Use each file for
one purpose to avoid inconsistent claims.

| File                     | Purpose                                                                  |
| ------------------------ | ------------------------------------------------------------------------ |
| `SUBMISSION_DRAFT.md`    | Source copy for the Devpost project description and AWS Builder response |
| `AWS_BUILDER_EVIDENCE.md` | Judge-oriented AWS Builder implementation and verification map             |
| `DEMO_SCRIPT.md`         | Under-three-minute English video plan and narration                      |
| `PRODUCT_FEEDBACK.md`    | Required feedback for every Amazon tool, API, SDK, and AWS service used  |
| `FRICTION_LOG.md`        | Optional structured entries for the potential judging bonus              |
| `REQUIREMENTS_MATRIX.md` | Official-rule requirement mapped to repository and video evidence        |
| `MEDIA_RIGHTS.md`        | Third-party media permission, attribution, and modifications             |
| `TEST_PLAN.md`           | Automated, AWS, simulator, spoiler, and release verification             |
| `DELIVERY_CHECKLIST.md`  | Final operational checklist for submission day                           |

## Submission positioning

- Primary track: **Fire TV** — AI-enhanced viewing
- Mini challenge: **AWS Builder**
- Demonstrated platform: **Vega OS in Vega Virtual Device**
- Demonstrated media mode: **video on demand**
- Repository: **private GitHub repository shared with judges at submission**
- Open Source mini challenge: **entered** with the public
  [`playhead-safe-ai` contribution](https://github.com/AmazonAppDev/devices-agent-skills/pull/12)
  to the Amazon Devices Agent Skills repository

## Source-of-truth rules

- Do not claim a feature as demonstrated unless it appears in the submitted
  video or is directly reproducible from the submitted repository.
- Keep the live-TV presentation path described as future-compatible until it is
  tested with an actual live stream.
- Treat `assets/contextcue-demo.vtt` as timeline context data; do not claim
  closed-caption playback until it is wired into the media player and shown.
- Describe the Cue Generation Pipeline accurately: it is a production-shaped,
  subtitle-first ingest path. The silent demo uses a descriptive VTT fixture;
  raw-video analysis and live-stream ingest are not claimed as demonstrated.
- Update test counts, commit SHA, VPKG checksum, repository access, and video URL
  immediately before submission.
- Keep judge access, the AWS endpoint, and hosted media available through the
  judging period.
