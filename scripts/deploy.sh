#!/usr/bin/env bash
# Create/update the RSVP stack, then point the page at its API URL.
#   npm run deploy
#   ORIGINS="https://huntersue.com,http://localhost:8080" npm run deploy   # allow local testing
set -euo pipefail
cd "$(dirname "$0")/.."

STACK="${STACK:-huntersue-bday26}"
ORIGINS="${ORIGINS:-https://huntersue.com}"
CONCURRENCY="${CONCURRENCY:-0}"

aws cloudformation deploy \
  --stack-name "$STACK" \
  --template-file infra/template.yaml \
  --capabilities CAPABILITY_IAM \
  --no-fail-on-empty-changeset \
  --parameter-overrides "AllowedOrigins=$ORIGINS" "ReservedConcurrency=$CONCURRENCY"

URL=$(aws cloudformation describe-stacks --stack-name "$STACK" \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text)

printf '// Written by scripts/deploy.sh\nwindow.RSVP_API = "%s";\n' "$URL" > bday26/config.js
echo
echo "✅ API: $URL"
echo "   Written to bday26/config.js — commit and push it."
