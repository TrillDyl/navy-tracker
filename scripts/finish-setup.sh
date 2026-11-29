#!/usr/bin/env bash
# SETUP.md steps 4 and 5 in one go. Run it yourself from this repo's folder, after downloading
# the service account key (Firebase console → Project settings → Service accounts →
# Generate new private key):
#
#   bash scripts/finish-setup.sh [project-id]
#
# It moves the key to ~/keys/navy-sa.json, stores it as the data repo's FIREBASE_SERVICE_ACCOUNT
# secret, creates the household, stores its id as NAVY_HOUSEHOLD_ID, and prints the setup link.
set -euo pipefail

PROJECT="${1:-navy-tracker-525cf}"
DATA_REPO="TrillDyl/navy-tracker-data"
KEY_DEST="$HOME/keys/navy-sa.json"

if gh secret list --repo "$DATA_REPO" | grep -q '^NAVY_HOUSEHOLD_ID'; then
  echo "The household already exists (NAVY_HOUSEHOLD_ID is set on $DATA_REPO)."
  echo "Running this again would create a second, empty household, so stopping here."
  exit 1
fi

if [ ! -f "$KEY_DEST" ]; then
  KEY="$(ls -t "$HOME"/Downloads/*firebase-adminsdk*.json 2>/dev/null | head -1 || true)"
  if [ -z "$KEY" ]; then
    echo "No key found in ~/Downloads. Download it first:"
    echo "  https://console.firebase.google.com/project/$PROJECT/settings/serviceaccounts/adminsdk"
    echo "  → Generate new private key → Generate key"
    exit 1
  fi
  mkdir -p "$HOME/keys"
  mv "$KEY" "$KEY_DEST"
  chmod 600 "$KEY_DEST"
  echo "Moved the key to $KEY_DEST (outside every repo)."
fi

gh secret set FIREBASE_SERVICE_ACCOUNT --repo "$DATA_REPO" < "$KEY_DEST"

OUT="$(GOOGLE_APPLICATION_CREDENTIALS="$KEY_DEST" npm run --silent setup:household -- \
  --project "$PROJECT" --member Dylan --member Emma)"
echo "$OUT"

ID="$(printf '%s\n' "$OUT" | sed -n 's/^Household id (secret): //p')"
if [ -z "$ID" ]; then
  echo "Couldn't read the household id from the output above." >&2
  exit 1
fi
gh secret set NAVY_HOUSEHOLD_ID --repo "$DATA_REPO" --body "$ID"

echo
echo "Done. Both secrets are set on $DATA_REPO. Save the setup link above somewhere private;"
echo "each phone pastes it once (SETUP.md step 6)."
