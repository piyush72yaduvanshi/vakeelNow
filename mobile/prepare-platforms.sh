#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
# Generate standard native platform directories without overwriting application code.
TMP="$(mktemp -d)"
cp lib/main.dart "$TMP/main.dart"
cp pubspec.yaml "$TMP/pubspec.yaml"
cp test/widget_test.dart "$TMP/widget_test.dart"
flutter create --platforms=android,ios --project-name=vakeelnow_demo --org=com.vakeelnow.demo .
cp "$TMP/main.dart" lib/main.dart
cp "$TMP/pubspec.yaml" pubspec.yaml
mkdir -p test
cp "$TMP/widget_test.dart" test/widget_test.dart
rm -rf "$TMP"
flutter pub get
