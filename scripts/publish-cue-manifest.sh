#!/bin/sh
# Uploads the already-validated catalog-ingest artifact. It is private: only
# the Lambda role can read it at runtime.
set -eu

scripts/check-aws-account.sh
stack=${STACK_NAME:-contextcue-hackathon}
region=${AWS_REGION:-us-east-1}
bucket=$(aws cloudformation describe-stacks --stack-name "$stack" --region "$region" \
  --query "Stacks[0].Outputs[?OutputKey=='DemoMediaBucketName'].OutputValue" --output text)
case "$bucket" in
  contextcue-demo-media-*) ;;
  *) echo "Stack $stack has no demo media bucket output" >&2; exit 1 ;;
esac

manifest=assets/manifests/contextcue-demo.json
test -f "$manifest"
aws s3 cp "$manifest" "s3://$bucket/manifests/contextcue-demo.json" \
  --content-type application/json \
  --cache-control 'private, max-age=300' \
  --no-progress
aws s3api head-object --bucket "$bucket" --key manifests/contextcue-demo.json \
  --query '{contentType:ContentType,size:ContentLength,cacheControl:CacheControl}' --output json
