#!/usr/bin/env bash
set -euo pipefail
capture_root="$(cd "$(dirname "$0")" && pwd)"
python3 "$capture_root/generate-project.py"
build_args=(-project "$capture_root/CompanionCapture.xcodeproj" -scheme CompanionCapture -derivedDataPath "$capture_root/DerivedData")
case "${1:-simulator}" in
  simulator) destination='generic/platform=iOS Simulator' ;;
  device)
    : "${COMPANION_DEVELOPMENT_TEAM:?Set COMPANION_DEVELOPMENT_TEAM to the local signing team ID}"
    destination='generic/platform=iOS'
    build_args+=("DEVELOPMENT_TEAM=$COMPANION_DEVELOPMENT_TEAM")
    ;;
  *) echo 'Usage: build.sh [simulator|device]' >&2; exit 2 ;;
esac
exec xcodebuild "${build_args[@]}" -destination "$destination" build
