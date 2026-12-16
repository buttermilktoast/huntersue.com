#!/usr/bin/env bash
# Delete the whole RSVP stack (table, Lambda, URL, role, logs). RSVPs are gone after this.
#   npm run rsvps      # export first if you want a copy
#   npm run teardown
set -euo pipefail
STACK="${STACK:-huntersue-bday26}"

read -r -p "Delete stack '$STACK' and ALL its RSVP data? Type the stack name to confirm: " ans
[[ "$ans" == "$STACK" ]] || { echo "Cancelled."; exit 1; }

aws cloudformation delete-stack --stack-name "$STACK"
echo "Deleting…"
aws cloudformation wait stack-delete-complete --stack-name "$STACK"
echo "✅ Stack '$STACK' deleted."
