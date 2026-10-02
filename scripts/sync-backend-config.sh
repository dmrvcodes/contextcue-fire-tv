#!/bin/sh
# Writes the deployed API URL into src/config/backendEndpoint.json.
# Usage: scripts/sync-backend-config.sh   (after `sam deploy`, inside the project's direnv)
set -e
stack=${STACK_NAME:-contextcue-hackathon}
region=${AWS_REGION:-us-east-1}
scripts/check-aws-account.sh
url=$(aws cloudformation describe-stacks --stack-name "$stack" --region "$region" \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text)
case "$url" in
  https://*) ;;
  *) echo "Stack $stack has no ApiUrl output" >&2; exit 1 ;;
esac
node -e '
const [url, stackName, region] = process.argv.slice(1);
require("fs").writeFileSync(
  "src/config/backendEndpoint.json",
  JSON.stringify({contextApiUrl: url, stackName, region}, null, 2) + "\n",
);' "$url" "$stack" "$region"
echo "Context API: $url"
