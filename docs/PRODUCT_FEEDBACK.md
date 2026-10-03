# Product feedback

This copy covers every Amazon tool, API, SDK, and service used by the submitted
project. It is written for the Devpost Product Feedback field.

## Vega SDK 0.24, Vega CLI, and Vega Virtual Device

**Used for:** project scaffolding, manifest validation, multi-architecture
packaging, application installation, simulator testing, and remote-input QA.

**What worked well:** the generated project built for `aarch64`, `armv7`, and
`x86_64`; the virtual remote made focus and media-key testing possible without a
physical device; manifest validation caught packaging issues before install.

**What needs work:** the build emits non-actionable asset-copy noise when the
Metro assets directory is empty. Screenshot capture is difficult to discover,
and the supported host-side flow is not presented next to the Virtual Device
quickstart.

**Onboarding:** fast from zero to the starter screen, with more investigation
required for media playback and repeatable screenshots.

**Would use again:** **Yes.** The Virtual Device makes Fire TV interaction and
layout QA practical for remote developers.

## React Native for Vega and React Native Kepler APIs

**Used for:** the TV interface, D-pad focus, OK/select, Back/Menu/media events,
responsive layout, and accessibility labels.

**What worked well:** familiar React Native composition transferred well to a
10-foot UI, and the TV focus primitives were sufficient for a concise
remote-first flow. System-distributed libraries kept the final Vega package
small.

**What needs work:** the starter UI visually suggests that its tiles are
interactive even though the original focused `Pressable` examples have no
actions. System-distributed-library lint warnings are useful initially but need
a clearer one-time acknowledgement workflow for established projects.

**Onboarding:** good for layout and focus fundamentals; the first meaningful
remote action required reading generated code rather than following the visual
behavior of the starter.

**Would use again:** **Yes.** It is productive for TypeScript teams and supports
the interaction model needed for Fire TV.

## Amazon W3C Media Player

**Used for:** H.264 playback, the Vega video surface, Play/Pause, seek events,
end-of-media state, duration, and `currentTime` as the spoiler boundary.

**What worked well:** the web-style media API was familiar, and the separation
between the player and video surface made the lifecycle explicit. Playback and
native remote seek behavior worked in the Vega Virtual Device.

**What needs work:** setup information is distributed across dependency,
manifest, surface, playback-mode, and sample-app documentation. Several sample
media URLs were unavailable, and runtime media errors need one documented,
stable error shape.

**Onboarding:** moderate friction. The API itself was clear after the manifest,
surface, and service requirements were assembled.

**Would use again:** **Yes.** The accurate playback position is the foundation
of ContextCue's boundary-aware behavior.

## Amazon Bedrock Runtime and Amazon Nova Lite

**Used for:** concise `Catch me up` responses grounded only in timeline cues at
or before the viewer's playhead. The AWS SDK for JavaScript invokes the Bedrock
Converse API with a six-second total time budget and a structured JSON contract.

**What worked well:** the Converse API required little integration code, Nova
Lite was responsive enough for short TV cards, and the service fit a stateless
Lambda request path.

**What needs work:** a first-party example for strict small-JSON UI responses
would help. Model-access and regional-access failures should have a more
prominent diagnostic path in the getting-started flow.

**Onboarding:** straightforward after credentials, region, and model access were
confirmed. Application-side validation was still necessary because prompt
instructions alone are not a safety boundary.

**Would use again:** **Yes.** Bedrock provides a compact managed inference API,
while leaving policy enforcement in testable application code.

## AWS Lambda

**Used for:** request validation, use-case orchestration, Bedrock invocation,
post-model spoiler validation, typed error mapping, and structured JSON logs.

**What worked well:** the Node.js 22 runtime and arm64 packaging produced a small
serverless backend. A client created outside the handler can be reused by warm
Lambda invocations.

**What needs work:** TV-prototype guidance would benefit from a documented
authentication pattern that does not embed a reusable secret in the client.

**Onboarding:** good with SAM. Local unit tests covered the application without
requiring Lambda emulation.

**Would use again:** **Yes.** The event-driven, low-operations model is a strong
fit for short contextual requests.

## Amazon API Gateway

**Used for:** the public HTTPS `/v1/context` endpoint, request routing, CORS for
browser diagnostics, and stage throttling at one request per second with burst
capacity of two.

**What worked well:** SAM connected the route to Lambda with minimal
configuration, and throttling provided an immediate cost/abuse guard for the
prototype.

**What needs work:** examples should distinguish browser CORS from native-TV
client security and show an appropriate device authentication path.

**Onboarding:** straightforward through SAM.

**Would use again:** **Yes**, with authenticated access for production.

## Amazon S3

**Used for:** hosting the H.264 demo excerpt and generated WebVTT timeline file.
The bucket policy exposes only those two object keys and does not allow listing.

**What worked well:** direct regional object URLs played reliably in the Vega
Virtual Device after third-party sample URLs proved unreliable.

**What needs work:** Amazon's Vega documentation would be stronger with a tiny,
license-clear, monitored reference video so media integration can be separated
from CDN or codec debugging.

**Onboarding:** simple through CloudFormation; media rights and lifecycle remain
the developer's responsibility.

**Would use again:** **Yes.** It is a predictable origin for a controlled demo
asset.

## AWS SAM and CloudFormation

**Used for:** defining and deploying API Gateway, Lambda, Bedrock permissions,
the S3 bucket, bucket policy, parameters, and stack outputs.

**What worked well:** one template reproduced the complete backend and exported
the endpoint used by the Vega application. `sam validate --lint` and `sam build`
provided useful pre-deployment gates.

**What needs work:** the esbuild executable was not discovered unless the
project-local `node_modules/.bin` directory was explicitly added to `PATH`.
The documentation could call this out for projects with a nested backend.

**Onboarding:** good after the build-tool path was corrected.

**Would use again:** **Yes.** Infrastructure and application changes remain
reviewable in the same repository.

## Amazon CloudWatch Logs

**Used for:** structured Lambda request records containing request ID, action,
playback boundary, eligible cue count, guard outcome, and latency.

**What worked well:** Lambda logs arrived without additional infrastructure,
and one JSON object per request made correlation and post-demo inspection easy.

**What needs work:** a concise SAM example combining structured application
logs, a Logs Insights query, retention, and a basic latency/error alarm would
help prototypes become operable without assembling several guides.

**Onboarding:** easy for raw logs; useful queries and lifecycle configuration
required additional setup knowledge.

**Would use again:** **Yes.** It provides enough evidence to diagnose the
prototype without adding a separate observability service.

## Feature requests

### Minimal current React Native video sample — Important

Publish a maintained RN 0.83 example containing only the package dependency,
manifest capabilities, video surface, URL playback, focusable controls, and
error logging. This would make the first working media screen substantially
faster to reach.

### Monitored license-clear sample stream — Important

Provide a small H.264 asset on an Amazon-owned endpoint and verify it in
documentation CI. A stable media source prevents network failures from looking
like player integration defects.

### Documented typed playback errors — Important

Document the supported media error fields and representative failures. This is
needed for useful customer-facing retry and compatibility messages.

### Virtual Device screenshot command — Nice-to-have

Expose a supported host-side screenshot command in the CLI and quickstart. It
would make visual regression evidence and hackathon demo preparation easier.

### Secure TV prototype authentication recipe — Important

Provide a recommended API Gateway pattern for TV applications that avoids
shipping a long-lived secret while remaining practical for prototypes.
