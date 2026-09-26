# Security notes

## Reporting

Please report security issues privately to the repository owner rather than
opening a public issue.

## Current prototype posture

- No AWS credentials or secrets are stored in the repository or Vega package.
- Lambda input sizes and cue counts are bounded.
- API Gateway is throttled to one request per second with a burst of two.
- Model output is parsed as structured JSON and re-validated by Spoiler Guard.
- The demo endpoint is public for hackathon testing. Production must add
  authenticated device/user access, stricter quotas and a dedicated budget.

## Dependency audit

As of 2026-09-26, the backend reports zero npm audit findings. The Vega app
reports transitive findings in Amazon's system-distributed React Native/Vega
toolchain. The suggested automatic fix downgrades the core Kepler package and is
not compatible with this SDK 0.24 / React Native 0.83 project. Re-check against
new Vega SDK releases before submission and document any remaining advisories.
