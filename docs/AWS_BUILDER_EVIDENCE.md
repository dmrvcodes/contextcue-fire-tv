# AWS Builder evidence — ContextCue

ContextCue enters the **AWS Builder** mini challenge alongside the Fire TV
track. AWS services are on the request path of the submitted product, not merely
mentioned in documentation.

## Paste-ready AWS Builder response

> ContextCue uses AWS to make spoiler-safe TV context retrieval auditable. A
> Vega app sends only a title ID, action and current playhead to Amazon API
> Gateway and a TypeScript AWS Lambda. At catalog ingest, the ContextCue Cue
> Generation Pipeline turns one WebVTT segment at a time into a versioned cue
> manifest with Amazon Nova Lite, source hashes and catalog-validated entities.
> Lambda reads that private S3 artifact and exposes only its playhead-safe prefix
> to the ContextCue
> Temporal Agent with the Strands Agents SDK. The agent must use a
> request-scoped temporal tool before it can call Amazon Nova Lite through
> Amazon Bedrock; it never receives future timeline cues or unseen character
> facts. A deterministic Spoiler Guard validates the required tool use, answer
> length and character boundary before returning text to the TV. Amazon Bedrock
> AgentCore Memory records only an explicit recap-style choice for the anonymous
> viewing session, never plot, transcript, model answer or viewer profile. S3
> hosts the allow-listed licensed demo media, and CloudWatch records structured,
> privacy-bounded request outcomes. AWS SAM/CloudFormation defines the complete
> backend.

## Judge evidence map

| AWS service / SDK | Runtime responsibility | Repository evidence |
| --- | --- | --- |
| API Gateway | Rate-limited public `/v1/context` endpoint | [`template.yaml`](../template.yaml) |
| AWS Lambda | Validates the request, invokes the use case, maps typed errors | [`backend/src/http/handler.ts`](../backend/src/http/handler.ts), [`backend/src/composition-root.ts`](../backend/src/composition-root.ts) |
| Strands Agents SDK | Executes the bounded temporal agent and required tool loop | [`backend/src/infrastructure/strands-temporal-agent.ts`](../backend/src/infrastructure/strands-temporal-agent.ts) |
| Amazon Bedrock / Nova Lite | Generates one bounded scene summary per ingest segment and structured interactive recap/character text | [`backend/src/infrastructure/bedrock-cue-summary-generator.ts`](../backend/src/infrastructure/bedrock-cue-summary-generator.ts), [`backend/src/infrastructure/strands-temporal-agent.ts`](../backend/src/infrastructure/strands-temporal-agent.ts) |
| Bedrock AgentCore Memory | Stores only explicit recap-depth/language preference events | [`backend/src/infrastructure/agentcore-viewer-preference-store.ts`](../backend/src/infrastructure/agentcore-viewer-preference-store.ts) |
| Amazon S3 | Hosts allow-listed licensed demo media and the private versioned cue manifest read by Lambda | [`template.yaml`](../template.yaml), [`backend/src/infrastructure/s3-cue-manifest-store.ts`](../backend/src/infrastructure/s3-cue-manifest-store.ts) |
| CloudWatch Logs | Receives structured, request-scoped operational events without viewer identifiers | [`backend/src/infrastructure/json-logger.ts`](../backend/src/infrastructure/json-logger.ts) |
| AWS SAM / CloudFormation | Defines and deploys the full backend and its scoped permissions | [`template.yaml`](../template.yaml), [`samconfig.toml`](../samconfig.toml) |

## What the final demo proves

1. The Vega Virtual Device runs the real remote-first product.
2. At playhead `0:51`, the video makes the temporal boundary explicit: five
   watched cues are eligible and future cues are locked before the request.
3. **More context** changes the current recap; a subsequent Catch me up retains
   the selected style, demonstrating the bounded AgentCore Memory use case.
4. **Who's that?** identifies only characters present at the current boundary.
5. The request-path diagram ties the visible product flow to API Gateway,
   Lambda, Strands, Bedrock Nova Lite, Spoiler Guard and AgentCore Memory.
6. The submitted repository includes an executable VTT-to-manifest pipeline;
   its tests prove per-segment Bedrock inputs, timestamp/source-hash validation,
   catalog-controlled identity resolution, private S3 loading and playhead-prefix
   derivation.

## Verified deployed evidence

Verified on **2026-10-10 (Europe/Kyiv)** with the project deployment profile in
`us-east-1`:

- CloudFormation stack `contextcue-hackathon`: `UPDATE_COMPLETE`.
- Its API output matches the app's configured endpoint.
- Real deployed API requests used `amazon.nova-lite-v1:0`, read the required
  temporal tool exactly once, and returned `200`, `high` confidence and
  `spoilerSafe: true`. At boundary `54`, recap used six eligible source cues;
  **Who's that?** at boundary `50` used five.
- A real feedback write followed by a request in the same anonymous session
  returned `preferenceSource: "memory"` with the bounded recap preference.
- CloudWatch confirmed two agent cycles per request, 1.27–2.16 s end-to-end
  latency, and structured records containing neither story text nor actor or
  session identifiers.
- Public S3 demo MP4 and WebVTT returned HTTP `200`.
- The Cue Generation Pipeline produced a ten-cue `contextcue-demo` manifest with
  `amazon.nova-lite-v1:0`; provenance verification matched every cue to its
  single source VTT segment before deployment.
- The deployed API loaded the ten-cue private manifest from S3, returned a
  spoiler-safe recap from six cues at `0:54`, and ignored injected client-side
  cue and character fields. A public read of the manifest returned `403`.
- At `0:50`, the model’s names-only character output was deterministically
  replaced by the approved four-character catalog fallback, proving that the
  visible-character contract is enforced after generation as well as before it.

## Guardrails worth judging

- The client sends only asset ID, action, playback boundary and optional opaque
  viewer-session IDs; it cannot inject timeline or character data.
- Lambda loads a private S3 manifest and derives the only eligible cue prefix;
  later segments are neither sent by the client nor exposed by the temporal tools.
- The temporal agent's two factual tools are request-scoped and read-only.
- The character tool returns only the current on-screen identities and approved
  descriptions; it deliberately withholds raw scene prose and other names.
- The model cannot answer until it calls the required action-specific tool.
- The Spoiler Guard independently rejects missing, oversized, future-character,
  off-screen-character, and incomplete multi-person output; the app has a
  reviewed local fallback.
- The agent is asked for four fewer words than the non-negotiable TV-card cap,
  leaving room for small model overruns without weakening the hard guard.
- AgentCore receives no story data and has three-day short-term event expiry
  with long-term extraction disabled.
- API Gateway is rate-limited; Lambda, Strands, Bedrock, AgentCore and client
  calls all have bounded timeouts.
