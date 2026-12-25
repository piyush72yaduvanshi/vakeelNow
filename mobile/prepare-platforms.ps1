$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$temp = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("vakeelnow-" + [Guid]::NewGuid()))
Copy-Item "lib" "$($temp.FullName)/lib" -Recurse
Copy-Item "test" "$($temp.FullName)/test" -Recurse
Copy-Item "pubspec.yaml" "$($temp.FullName)/pubspec.yaml"
try {
    flutter create --platforms=android,ios --project-name=vakeelnow_demo --org=com.vakeelnow.demo .
    if ($LASTEXITCODE -ne 0) { throw "Flutter platform generation failed." }
} finally {
    New-Item -Force -ItemType Directory "lib","test" | Out-Null
    Copy-Item "$($temp.FullName)/lib/*" "lib/" -Recurse -Force
    Copy-Item "$($temp.FullName)/test/*" "test/" -Recurse -Force
    Copy-Item "$($temp.FullName)/pubspec.yaml" "pubspec.yaml" -Force
    Remove-Item -Recurse -Force $temp.FullName
}
python scripts/configure_native.py
flutter pub get
