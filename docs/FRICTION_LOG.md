# Friction log

## 1. Starter UI OK button appeared non-functional

- **Task:** verify the Vega remote.
- **Steps:** launched the generated template, moved focus and pressed OK.
- **Expected:** focused tiles would open a screen.
- **Actual:** D-pad and Back worked, but OK did nothing because the starter
  `Pressable` had focus handlers and no `onPress`.
- **Severity:** minor onboarding confusion.
- **Workaround:** inspect the generated component and add a real action.
- **Suggestion:** make one starter tile open a small example screen or label the
  template as focus-only.

## 2. Media setup required several documentation pages

- **Task:** add a minimal W3C player to an RN 0.83 app.
- **Steps:** added the media package, surface, permissions and player lifecycle.
- **Expected:** one current minimal example listing all changes.
- **Actual:** dependencies, Babel settings, permissions, playback and captions
  were documented separately; the full sample contains many unrelated services.
- **Severity:** medium.
- **Workaround:** compare the setup guide with the current official video sample
  and reduce it to the required pieces.
- **Suggestion:** publish a 50-line RN 0.83 URL-mode sample and matching manifest.

## 3. Official/sample media URLs were stale

- **Task:** validate video playback in VVD.
- **Steps:** tried the public URL in a common Google sample and then the MP4 URL
  shipped in the current Vega video sample.
- **Expected:** a known-good H.264 test stream.
- **Actual:** one returned HTTP 403 and the other hostname no longer resolved,
  producing a generic playback error.
- **Severity:** high because it looked like an SDK integration failure.
- **Workaround:** independently HEAD-test assets and use a reachable H.264 MP4.
- **Suggestion:** host a tiny, license-clear, monitored Vega test clip on an
  Amazon-owned endpoint and test it in documentation CI.

## 4. Simulator screenshot tool failed in the guest

- **Task:** capture repeatable visual evidence.
- **Steps:** ran `screenshooter` inside VVD.
- **Expected:** a PNG file.
- **Actual:** buffer creation failed with a permission error.
- **Severity:** low.
- **Workaround:** use the emulator console `screenrecord screenshot` command.
- **Suggestion:** document the supported host-side screenshot command next to
  the VVD run instructions.
