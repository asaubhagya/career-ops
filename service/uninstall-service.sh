#!/usr/bin/env bash
# Stop and remove the career-ops app LaunchAgent.
set -euo pipefail
LABEL="com.careerops.app"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"

if [ -f "$PLIST" ]; then
  launchctl unload "$PLIST" 2>/dev/null || true
  rm -f "$PLIST"
  echo "✓ Removed $LABEL ($PLIST)"
else
  echo "Nothing to remove — $PLIST not found."
fi
