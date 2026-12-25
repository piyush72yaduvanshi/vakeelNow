"""Configure only generated demo Android manifests. No global release cleartext."""
from pathlib import Path
from xml.etree import ElementTree as ET
A = '{http://schemas.android.com/apk/res/android}'
ET.register_namespace('android', A[1:-1])
main = Path('android/app/src/main/AndroidManifest.xml')
debug = Path('android/app/src/debug/AndroidManifest.xml')
if main.exists():
    tree = ET.parse(main)
    root = tree.getroot()
    if not any(x.get(A+'name') == 'android.permission.INTERNET' for x in root.findall('uses-permission')):
        root.insert(0, ET.Element('uses-permission', {A+'name':'android.permission.INTERNET'}))
    tree.write(main, encoding='utf-8', xml_declaration=True)
if debug.exists():
    tree = ET.parse(debug)
    root = tree.getroot()
    app = root.find('application')
    if app is None:
        app = ET.SubElement(root, 'application')
    app.set(A+'usesCleartextTraffic','true')
    tree.write(debug, encoding='utf-8', xml_declaration=True)
