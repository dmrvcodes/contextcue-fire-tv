# Friction log

These entries use the fields requested by the hackathon: task, steps, expected
result, actual result, severity, workaround, and actionable suggestion.

## 1. Starter tile appeared actionable but OK did nothing

**Tool:** React Native for Vega starter and Vega Virtual Device.

**Task attempted:** verify focus and OK/select behavior with the generated TV UI.

**Steps taken:** launch the starter package, move focus between tiles, and press
OK on the highlighted tile.

**Expected:** the focused tile would open an example screen or trigger a visible
action.

**Actual:** focus and Back worked, but OK produced no result because the starter
`Pressable` included focus handlers without an `onPress` action.

**Severity:** Minor — the remote was working, but the UI made it look broken.

**Workaround:** inspect the generated component and add a real `onPress` flow.

**Actionable suggestion:** make one starter tile open a minimal example screen,
or explicitly label the generated tiles as focus demonstrations.

## 2. Minimal media setup was spread across several guides

**Tool:** Amazon W3C Media Player with React Native 0.83 for Vega.

**Task attempted:** add URL-based H.264 playback with a focusable Play/Pause
control.

**Steps taken:** add the media dependency, configure the manifest services,
create and bind the video surface, implement player lifecycle events, and
compare the result with the full video sample.

**Expected:** one current minimal example listing every required package,
manifest entry, surface callback, and player call.

**Actual:** dependency setup, playback mode, permissions/services, captions,
and lifecycle behavior were documented separately. The full sample contained
many services unrelated to a minimal player.

**Severity:** Medium — integration succeeded, but only after cross-referencing
multiple sources.

**Workaround:** compare the setup guide with the current full video sample and
reduce it to the smallest working lifecycle.

**Actionable suggestion:** publish a tested 50-line RN 0.83 URL-player example
with its complete manifest.

## 3. Referenced sample media URLs were unavailable

**Tool:** Amazon W3C Media Player and Vega Virtual Device.

**Task attempted:** distinguish player integration errors from media-source
errors using known sample content.

**Steps taken:** try a commonly referenced Google sample URL and the MP4 URL in
the current Vega video sample, then inspect the network responses.

**Expected:** a small known-good H.264 asset suitable for player validation.

**Actual:** one URL returned HTTP 403 and another hostname no longer resolved.
The player surfaced a generic playback error, initially making the failure look
like an SDK integration issue.

**Severity:** High — it blocked end-to-end validation and pointed debugging at
the wrong layer.

**Workaround:** HEAD-test candidate assets independently, use a license-clear
Big Buck Bunny excerpt, and host the exact demo file in Amazon S3.

**Actionable suggestion:** maintain a tiny Amazon-hosted reference clip and test
its availability, codec, and documentation links in CI.

## 4. Simulator screenshot workflow was not discoverable

**Tool:** Vega Virtual Device.

**Task attempted:** capture repeatable 1920×1080 evidence of focus, context-card,
and end-of-video states.

**Steps taken:** try the guest `screenshooter` command, inspect the emulator
console commands, and capture the display from the host.

**Expected:** a documented CLI command that writes a PNG to the host.

**Actual:** guest capture could hang or fail while the emulator-console
`screenrecord screenshot` flow worked but was not discoverable in the normal
Vega CLI help.

**Severity:** Low — it did not affect the app, but it slowed visual QA and demo
preparation.

**Workaround:** use the emulator console for the screenshot and move the
generated PNG out of the repository before committing.

**Actionable suggestion:** add `vega virtual-device screenshot --output <file>`
and document it beside the launch instructions.

## 5. Nested SAM backend did not discover local esbuild

**Tool:** AWS SAM CLI with a nested TypeScript backend.

**Task attempted:** build the Lambda bundle from the repository root.

**Steps taken:** install backend dependencies and run `sam validate --lint`
followed by `sam build`.

**Expected:** SAM would discover `backend/node_modules/.bin/esbuild` from the
function `CodeUri`.

**Actual:** template validation passed, but the build could not find esbuild
until the backend's local binary directory was added to `PATH`.

**Severity:** Medium — deployment was blocked even though the dependency was
installed in the function project.

**Workaround:** run the build with
`PATH="$PWD/backend/node_modules/.bin:$PATH"`; the repository deployment script
now applies this automatically.

**Actionable suggestion:** detect build tools relative to `CodeUri`, or document
the required PATH behavior for nested Node.js functions.
