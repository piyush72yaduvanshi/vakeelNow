$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$temp = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("vakeelnow-" + [Guid]::NewGuid()))
Copy-Item "lib/main.dart" "$($temp.FullName)/main.dart"
Copy-Item "pubspec.yaml" "$($temp.FullName)/pubspec.yaml"
Copy-Item "test/widget_test.dart" "$($temp.FullName)/widget_test.dart"
try {
    flutter create --platforms=android,ios --project-name=vakeelnow_demo --org=com.vakeelnow.demo .
    if ($LASTEXITCODE -ne 0) { throw "Flutter platform generation failed." }
} finally {
    Copy-Item "$($temp.FullName)/main.dart" "lib/main.dart" -Force
    Copy-Item "$($temp.FullName)/pubspec.yaml" "pubspec.yaml" -Force
    New-Item -Force -ItemType Directory "test" | Out-Null
    Copy-Item "$($temp.FullName)/widget_test.dart" "test/widget_test.dart" -Force
    Remove-Item -Recurse -Force $temp.FullName
}
flutter pub get
