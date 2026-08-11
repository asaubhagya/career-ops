#!/usr/bin/env bash
# Install the career-ops app as a persistent macOS LaunchAgent.
# It auto-starts at login and auto-restarts on crash (KeepAlive), so the app
# survives a Mac mini reboot (with the user account logged in / auto-login on).
set -euo pipefail

LABEL="com.careerops.app"
PORT="${APP_PORT:-4321}"

# Resolve repo root (this script lives in <repo>/service)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$SCRIPT_DIR/.." && pwd)"

NODE="$(command -v node || true)"
if [ -z "$NODE" ]; then
  echo "✗ node not found on PATH. Install Node 18+ and retry." >&2
  exit 1
fi
NODEDIR="$(dirname "$NODE")"

LA_DIR="$HOME/Library/LaunchAgents"
PLIST="$LA_DIR/$LABEL.plist"
mkdir -p "$LA_DIR" "$REPO/app/logs"

# Render the template
sed -e "s#__NODE__#$NODE#g" \
    -e "s#__NODEDIR__#$NODEDIR#g" \
    -e "s#__REPO__#$REPO#g" \
    -e "s#__PORT__#$PORT#g" \
    "$SCRIPT_DIR/com.careerops.app.plist" > "$PLIST"

# Reload idempotently (works across macOS launchctl versions)
launchctl unload "$PLIST" 2>/dev/null || true
launchctl load -w "$PLIST"

echo "✓ Installed and loaded $LABEL"
echo "  plist:  $PLIST"
echo "  node:   $NODE"
echo "  repo:   $REPO"
echo "  port:   $PORT"
echo
echo "Local:   http://localhost:$PORT"
TS_IP="$(/usr/bin/ipconfig getifaddr utun0 2>/dev/null || true)"
[ -n "$TS_IP" ] && echo "Tailnet: http://$TS_IP:$PORT  (open on your phone)"
echo
echo "Logs:    $REPO/app/logs/app.{out,err}.log"
echo "Status:  launchctl list | grep $LABEL"
echo
echo "NOTE: to survive a full power-cycle headlessly, enable auto-login for this"
echo "user (System Settings → Users & Groups → Automatically log in as)."
