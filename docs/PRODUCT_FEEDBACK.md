# Product feedback draft

## Vega SDK 0.24 and React Native for Vega

**Used for:** the TV application, focus navigation, packaging and the Vega
Virtual Device.

**Worked well:** the project template built for three architectures immediately;
the virtual remote and focus model made TV-specific QA possible without a
physical Fire TV; system-distributed libraries kept the package small.

**Needs work:** media setup information is split across setup, playback-mode,
caption and sample-app documentation. A single RN 0.83 minimal-player sample
with a known-live test asset and explicit error diagnostics would reduce
onboarding time. Several sample video URLs were stale or unavailable.

**Onboarding:** good for UI scaffolding, moderate friction for the first real
media flow.

**Would use again:** yes, especially with the VVD.

## W3C Media Player

**Used for:** H.264 playback, Play/Pause, surface rendering and `currentTime`.

**Worked well:** familiar web-style media APIs and a clear separation between
the player and Vega video surface.

**Needs work:** runtime playback errors should expose a concise documented
error object/example in the minimal guide. A maintained, license-clear sample
asset would avoid false debugging paths.

**Would use again:** yes.

## Amazon Bedrock / Amazon Nova Lite

**Used for:** short timeline-grounded recap, character and simplification
answers returned as structured JSON.

**Worked well:** the Converse API was compact, fast and returned valid JSON in
the first live test. Nova Lite was sufficient for low-latency TV cards.

**Needs work:** an official “strict JSON for small UI cards” example and clearer
model-access diagnostics would help hackathon builders.

**Would use again:** yes, with deterministic application-side validation.

## AWS Lambda, API Gateway and SAM

**Used for:** request validation, Bedrock invocation, throttled HTTPS API and
repeatable deployment.

**Worked well:** SAM packaged and deployed the complete path from one template;
CloudFormation output made the endpoint easy to connect.

**Needs work:** secure low-friction authentication patterns for TV prototypes
could be surfaced more prominently. API key extraction from client apps remains
a concern, so production needs a stronger device/auth design.

**Would use again:** yes.
