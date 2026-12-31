#!/bin/bash
# Runs scripts/bench.mjs in Windows Chrome from WSL, off-screen, and closes only that window. Usage: scripts/bench-win.sh [width height]
E="/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"; T=$(wslpath "$(powershell.exe -NoProfile -Command '$env:TEMP' | tr -d '\r')")/owa-bench; mkdir -p "$T"; cp "$(dirname "$0")/open-chrome.ps1" "$T/open.ps1"
node scripts/bench.mjs & srv=$!; sleep 1; P=$(powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(wslpath -w "$T/open.ps1")" "$(wslpath -w "$E")" "http://localhost:4390/?$3" "${1:-1440},${2:-900}" "$(wslpath -w "$T")\\profile" | tr -d '\r' | tail -1); wait $srv; [[ "$P" =~ ^[0-9]+$ ]] && taskkill.exe /PID $P /T /F >/dev/null 2>&1
