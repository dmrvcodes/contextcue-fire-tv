#!/bin/sh
# Aborts unless the active AWS credentials belong to the ContextCue account.
# Usage: scripts/check-aws-account.sh && sam deploy
expected=${EXPECTED_AWS_ACCOUNT:?EXPECTED_AWS_ACCOUNT is not set (run `direnv allow` in the project root)}
actual=$(aws sts get-caller-identity --query Account --output text)
if [ "$actual" != "$expected" ]; then
  echo "Refusing to continue: active AWS account is $actual, expected $expected." >&2
  exit 1
fi
echo "AWS account OK: $actual (profile ${AWS_PROFILE:-default}, region ${AWS_REGION:-unset})"
