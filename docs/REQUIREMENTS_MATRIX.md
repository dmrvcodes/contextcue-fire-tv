# Hackathon requirements matrix

This matrix maps the supplied September 16, 2026 rules update to concrete
submission evidence. It is an internal compliance aid, not Devpost copy.

| Requirement                                      | Repository evidence                                                        | Demo/form evidence                                |                           Status |
| ------------------------------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------- | -------------------------------: |
| Fire TV theme and priority category fit          | Playhead-aware AI context inside a Vega viewing experience                 | Describe the project as AI-enhanced viewing       |                            Ready |
| Working Fire TV app on Fire OS or Vega OS        | `manifest.toml`, `src/App.tsx`, release VPKGs                              | Final video shows release build in Vega Virtual Device |                         Ready |
| Demo-ready functionality                         | W3C playback, private S3 cue manifest, context actions, fallback, tests    | Final video shows Catch me up, Who's that?, recap tailoring, and resume | Ready |
| Required source, assets, and run instructions    | `README.md`, `src/`, `backend/`, `assets/`, `scripts/`, `template.yaml`    | Private repository URL                            |                            Ready |
| Public OSS repo or private judge access          | Private `dmrvcodes/contextcue-fire-tv`                                     | `devposttesting`, `anishamalde`, `mosesroth`, `emersonsklar`, and `knmeiss` active; `chris-trag` and `giolaq` invited but pending | Manual follow-up |
| Demo under three minutes                         | Local final export: 2:05.8; `docs/DEMO_SCRIPT.md`                         | Public YouTube: https://www.youtube.com/watch?v=4ZfxQf8tUD8 | Ready |
| Demo shows intended platform                     | Vega release and VVD test plan                                             | Final video includes VVD and virtual remote footage |                         Ready |
| English materials                                | Repository and `docs/` are English                                         | Final video narration and form copy are English   |                         Ready |
| Text description explains features/functionality | `docs/SUBMISSION_DRAFT.md`                                                 | English project story entered in Devpost          |                            Ready |
| Primary track identified                         | Fire TV in submission copy                                                 | Fire TV selected in submitted Devpost form        |                            Ready |
| AWS Builder integration documented               | `template.yaml`, private S3 manifest retrieval, Strands/Bedrock/AgentCore backend, Product Feedback | AWS Builder selected; service explanation entered |                            Ready |
| Product feedback for every tool/API/SDK          | `docs/PRODUCT_FEEDBACK.md`                                                 | All five feedback responses entered               |                            Ready |
| What worked / needs work / onboarding / reuse    | Every Product Feedback section                                             | All five feedback responses entered               |                            Ready |
| Friction log requested fields                    | `docs/FRICTION_LOG.md`                                                     | Full log linked; add the short Devpost introduction before final lock | Improve before deadline |
| Existing-project changes disclosed               | Project was created during the event window; git history begins 2026-09-26 | State “created during the hackathon”              |                            Ready |
| Third-party rights respected                     | `docs/MEDIA_RIGHTS.md`, media config, rebuild script                       | Attribution is in the final video end card and YouTube description | Ready; retain while public |
| Free judge testing through judging               | Public demo endpoint/media; private repo instructions                      | Keep stack/media/access active through Nov. 20    | Pending operational confirmation |
| Open Source mini-challenge evidence              | Public PR #12 adds `playhead-safe-ai` with 12 scenarios, 20 routing prompts, 26 executable checks, and primary-source citations | Open Source selected; PR, fork, username, and write-up entered | Ready |

## Judging criteria coverage

| Criterion           | Evidence to emphasize                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tech Implementation | Real Vega package; W3C playhead; WebVTT-to-manifest ingest; private S3 server-side boundary filtering; Strands temporal agent with mandatory read-only tools; AgentCore session preference events; deterministic post-model guard; typed backend errors; automated tests; SAM infrastructure |
| Design              | Remote-first recap tailoring; visible focus; TV-safe margins; short context card; hidden playback chrome; visible Watched / Upcoming boundary                   |
| Potential Impact    | Interruption recovery, spoiler avoidance, family viewing, language learning, older adults, educational video, integration into existing streaming apps        |
| Quality of the Idea | AI-enhanced viewing tied to individual playback progress; model knowledge is explicitly bounded and visibly auditable rather than generic Q&A                 |

## Submission-day evidence values

The Devpost screenshots recorded on 2026-10-12 show all five submission steps
complete. The immutable source reference and tested release evidence are
recorded in `docs/DELIVERY_CHECKLIST.md`.

- Git commit/tag: `submission-ready-2026-10-12` (created after this documentation update)
- Release build evidence: `2026-10-12 — frontend release, backend test/typecheck, and SAM validation passed`
- Public video: https://www.youtube.com/watch?v=4ZfxQf8tUD8
- Devpost project: submitted; record its public gallery URL if/when it is published
- Reviewer access checked at: 2026-10-12 (`devposttesting`, `anishamalde`,
  `mosesroth`, `emersonsklar`, and `knmeiss` active; `chris-trag` and `giolaq`
  pending)
- AWS endpoint/media checked at: `2026-10-12T08:41Z` (API and public media 200;
  private manifest 403)
