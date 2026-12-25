#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
# Preserve all application sources and tests while generating native scaffolds.
TMP="$(mktemp -d)"
cp -R lib test pubspec.yaml "$TMP/"
restore() {
  cp -R "$TMP/lib/." lib/
  cp "$TMP/pubspec.yaml" pubspec.yaml
  mkdir -p test
  cp -R "$TMP/test/." test/
  rm -rf "$TMP"
}
trap restore EXIT
flutter create --platforms=android,ios --project-name=vakeelnow_demo --org=com.vakeelnow.demo .
restore
trap - EXIT
python3 scripts/configure_native.py
flutter pub get
