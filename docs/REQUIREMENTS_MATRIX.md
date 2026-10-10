# Hackathon requirements matrix

This matrix maps the supplied September 16, 2026 rules update to concrete
submission evidence. It is an internal compliance aid, not Devpost copy.

| Requirement                                      | Repository evidence                                                        | Demo/form evidence                                |                           Status |
| ------------------------------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------- | -------------------------------: |
| Fire TV theme and priority category fit          | Playhead-aware AI context inside a Vega viewing experience                 | Describe the project as AI-enhanced viewing       |                            Ready |
| Working Fire TV app on Fire OS or Vega OS        | `manifest.toml`, `src/App.tsx`, release VPKGs                              | Final video shows release build in Vega Virtual Device |                         Ready |
| Demo-ready functionality                         | W3C playback, private S3 cue manifest, context actions, fallback, tests    | Final video shows Catch me up, Who's that?, recap tailoring, and resume | Ready |
| Required source, assets, and run instructions    | `README.md`, `src/`, `backend/`, `assets/`, `scripts/`, `template.yaml`    | Private repository URL                            |                            Ready |
| Public OSS repo or private judge access          | Private `dmrvcodes/contextcue-fire-tv`                                     | `anishamalde`, `mosesroth`, `emersonsklar`, and `devposttesting` active; `chris-trag` missing; `knmeiss`/`giolaq` pending | Action required |
| Demo under three minutes                         | Local final export: 2:05.8; `docs/DEMO_SCRIPT.md`                         | Public YouTube: https://www.youtube.com/watch?v=4ZfxQf8tUD8 | Ready |
| Demo shows intended platform                     | Vega release and VVD test plan                                             | Final video includes VVD and virtual remote footage |                         Ready |
| English materials                                | Repository and `docs/` are English                                         | Final video narration and form copy are English   |                         Ready |
| Text description explains features/functionality | `docs/SUBMISSION_DRAFT.md`                                                 | Paste into Devpost                                |                            Ready |
| Primary track identified                         | Fire TV in submission copy                                                 | Select Fire TV                                    |              Ready; form pending |
| AWS Builder integration documented               | `template.yaml`, private S3 manifest retrieval, Strands/Bedrock/AgentCore backend, Product Feedback | Select AWS Builder and paste service explanation | Ready; form pending |
| Product feedback for every tool/API/SDK          | `docs/PRODUCT_FEEDBACK.md`                                                 | Paste into required field                         |                            Ready |
| What worked / needs work / onboarding / reuse    | Every Product Feedback section                                             | Paste into required field                         |                            Ready |
| Friction log requested fields                    | `docs/FRICTION_LOG.md`                                                     | Paste entries for bonus consideration             |                            Ready |
| Existing-project changes disclosed               | Project was created during the event window; git history begins 2026-09-26 | State “created during the hackathon”              |                            Ready |
| Third-party rights respected                     | `docs/MEDIA_RIGHTS.md`, media config, rebuild script                       | Final video includes attribution end card; repeat it in public-video description | Hosting pending |
| Free judge testing through judging               | Public demo endpoint/media; private repo instructions                      | Keep stack/media/access active through Nov. 20    | Pending operational confirmation |
| Open Source mini-challenge evidence              | Public PR #12 adds `playhead-safe-ai` with 12 scenarios, 20 routing prompts, 26 executable checks, and primary-source citations | Select Open Source; paste PR, fork, repo, username and write-up |         Ready |

## Judging criteria coverage

| Criterion           | Evidence to emphasize                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tech Implementation | Real Vega package; W3C playhead; WebVTT-to-manifest ingest; private S3 server-side boundary filtering; Strands temporal agent with mandatory read-only tools; AgentCore session preference events; deterministic post-model guard; typed backend errors; automated tests; SAM infrastructure |
| Design              | Remote-first recap tailoring; visible focus; TV-safe margins; short context card; hidden playback chrome; visible Watched / Upcoming boundary                   |
| Potential Impact    | Interruption recovery, spoiler avoidance, family viewing, language learning, older adults, educational video, integration into existing streaming apps        |
| Quality of the Idea | AI-enhanced viewing tied to individual playback progress; model knowledge is explicitly bounded and visibly auditable rather than generic Q&A                 |

## Submission-day evidence values

Fill public-form values only when the video is public and the Devpost entry is
submitted. The immutable source reference and tested local release evidence are
recorded in `docs/DELIVERY_CHECKLIST.md`.

- Git commit/tag: `<ADD_SUBMITTED_SHA_OR_TAG>`
- Release build evidence: `<ADD_FRESH_CHECKOUT_BUILD_DATE>`
- Public video: https://www.youtube.com/watch?v=4ZfxQf8tUD8
- Devpost project: `<ADD_URL>`
- Reviewer access checked at: 2026-10-10 local review (`anishamalde`,
  `mosesroth`, `emersonsklar`, `devposttesting` active; `chris-trag` absent;
  `knmeiss` and `giolaq` pending)
- AWS endpoint/media checked at: `<ADD_UTC_TIMESTAMP>`
