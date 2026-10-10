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

## 6. `run-app` could not find the Virtual Device right after it reported ready

**Tool:** Vega CLI (`vega virtual-device`, `vega run-app`) with Vega SDK 0.24.12112.

**Task attempted:** install and launch the release package on a freshly started
Vega Virtual Device, exactly as a judge would from the README.

**Steps taken:** run `vega virtual-device start`, wait for `Virtual device
ready.`, then immediately run `vega run-app <aarch64.vpkg>
dev.contextcue.firetv.main -d VirtualDevice`. In another session, run the same
command without `-d` while the device window was open.

**Expected:** once the CLI reports the device as ready, `run-app` installs and
launches the package; without `-d`, the only connected device is selected.

**Actual:** the first command failed with `Couldn't find device 'VirtualDevice':
Device not found: Cannot find an instance of Vega Virtual Device, launch the
virtual device and try again.` A few seconds later the identical command
succeeded three times in a row. Without `-d`, `run-app` failed with
`Couldn't find device ''` while `vda devices` listed `emulator-5554`.

**Severity:** Medium — the first run of the documented command fails, which is
exactly when a new developer or judge is least likely to retry.

**Workaround:** wait until `vega device list` shows `VirtualDevice`, then pass
`-d VirtualDevice` (or the VDA serial `emulator-5554`). The README now says so.

**Actionable suggestion:** make `virtual-device start` return only when the
device is installable, or let `run-app` wait for it with a timeout; when no `-d`
is given and exactly one device is connected, select it.

## 7. Relaunching after `terminate-app` failed with an unexplained code

**Tool:** `vlcm` through `vda shell` on the Vega Virtual Device.

**Task attempted:** restart the app process to begin a clean demo take without
reinstalling the package.

**Steps taken:** run `vlcm terminate-app --pkg-id dev.contextcue.firetv`, then
`vlcm launch-app dev.contextcue.firetv.main`.

**Expected:** the interactive component starts again.

**Actual:** termination printed `Stopping pkg: dev.contextcue.firetv`, but the
launch printed `CLI: Failed to launch (-1): dev.contextcue.firetv.main` with no
reason.

**Severity:** Low — reinstalling worked, but every clean restart cost a full
install.

**Workaround:** run `vega run-app` again, which reinstalls and launches.

**Actionable suggestion:** map launch error codes to human-readable causes and
document the supported way to restart a component for a fresh-process test.

## 8. Scripted remote input required guessing key names

**Tool:** `inputd-cli` on the Vega Virtual Device (through `vda shell`).

**Task attempted:** drive the exact remote choreography of the demo video
(OK, Right, Back, Menu, Play/Pause) from a script so every take is repeatable.

**Steps taken:** read `inputd-cli --help`, then try `button_press` with likely
names such as `down`, `DPAD_DOWN` and `KEY_DOWN`.

**Expected:** the help or the error would list the accepted button values.

**Actual:** the help shows `button_press <key>` without the key list. Invalid
names fail with only `invalid button value: ["DPAD_DOWN"]`. Linux input names
(`KEY_ENTER`, `KEY_RIGHT`, `KEY_BACK`, `KEY_MENU`, `KEY_PLAYPAUSE`) worked. Each
`vda shell` round trip also added roughly 0.35 s, which shifted scripted timing
near the playback boundary.

**Severity:** Low — once found, the names worked reliably.

**Workaround:** use `KEY_*` names and log the time before and after each press.

**Actionable suggestion:** list accepted values in the help and in the error,
and add a host-side `vega device send-key <KEY>` that avoids the shell round trip.

## 9. Recording the demo video needed host screen capture

**Tool:** Vega Virtual Device.

**Task attempted:** record the required demo video of the release package
running in the Virtual Device, at 1080p and without desktop chrome.

**Steps taken:** try the guest `screenshooter`, then a QEMU monitor
`screendump`, then host screen capture of the device window.

**Expected:** a supported command that records the device viewport (optionally
with the virtual remote) to an MP4.

**Actual:** `screenshooter /tmp/s.png` blocked for about 60 s and then failed
with `Error marshalling arguments for shoot (signature oo): null value passed
for arg 1`. `screendump` produced an all-black 1920×1080 frame because the
picture is GPU-composited. Only host capture worked, and it needed operating
system screen-recording permission plus manual cropping of the window chrome.

**Severity:** Medium — a demo video is a required submission artefact for the
Fire TV track.

**Workaround:** capture the host screen with `ffmpeg`, crop to the device
viewport, and inject remote keys from a script.

**Actionable suggestion:** add `vega virtual-device record --output demo.mp4`
with an option to include the on-screen remote.
