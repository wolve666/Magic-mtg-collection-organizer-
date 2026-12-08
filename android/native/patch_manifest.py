# Aggiunge al manifest Android: fotocamera (scansione), installazione degli aggiornamenti
p = 'android/app/src/main/AndroidManifest.xml'
s = open(p, encoding='utf-8').read()
perm = ('<uses-permission android:name="android.permission.CAMERA" />\n'
        '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n'
        '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n')
if 'android.permission.CAMERA' not in s:
    s = s.replace('<application', perm + '    <application', 1)
open(p, 'w', encoding='utf-8').write(s)
print('manifest ok')
