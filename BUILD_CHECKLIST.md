# Release APK Build Checklist & Held ADB Guide (FINAL ₹0 Build)

> **STRICT HOLD:** Do **NOT** run `adb install` or test on your connected USB-debugging phone until your `Study Panda 360` live test finishes and you explicitly say to install.

## Verified Environment
- **JDK 17:** `C:\Users\HP\AppData\Local\Programs\Eclipse Adoptium\jdk-17.0.21.10002-hotspot`
- **Android SDK:** `D:\Development\SDKs\Android`
- **ADB:** `D:\Development\SDKs\Android\platform-tools\adb.exe`
- **Refreshed Logo:** `assets/logo.png` (`1254×1254`, `2,094,098` bytes, `?v=20261219c`)
- **Zero WhatsApp:** Verified — replaced with Telegram Channel, Telegram Support, and Official Email in `shared/appContacts.js`.
- **Launcher Icons:** Applied across `mipmap-mdpi`, `hdpi`, `xhdpi`, `xxhdpi`, `xxxhdpi` in both `android/` and `admin-app/android/`.
- **Keystores (Gitignored):** `keystores/edupanda-user-release.jks` and `keystores/edupanda-admin-release.jks`

## Release APK Outputs
- **User App (`EduPanda Assign`):** `android\app\build\outputs\apk\release\app-release.apk`
- **Admin App (`EduPanda Admin`):** `admin-app\android\app\build\outputs\apk\release\app-release.apk`

## Held USB Device Commands (Run ONLY After Approval)
```powershell
& "D:\Development\SDKs\Android\platform-tools\adb.exe" devices
& "D:\Development\SDKs\Android\platform-tools\adb.exe" install -r "android\app\build\outputs\apk\release\app-release.apk"
& "D:\Development\SDKs\Android\platform-tools\adb.exe" install -r "admin-app\android\app\build\outputs\apk\release\app-release.apk"
```

## Safe Backup Checkpoints
- `backups/v1-studypilot/`
- `backups/v2-edupanda-single/`
- `backups/v3-before-hardening/`
- `backups/v4-before-final/`
