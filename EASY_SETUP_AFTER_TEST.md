# Easy Setup Guide (Plain Steps — When You're Ready!)

Both **Release APKs** are already built and waiting safely in this folder — **nothing has been installed on your phone yet**.

---

## Where Your 2 Finished APKs Are
- **User App (`EduPanda Assign`):**
  `android\app\build\outputs\apk\release\app-release.apk`
- **Admin App (`EduPanda Admin` — Owner Only!):**
  `admin-app\android\app\build\outputs\apk\release\app-release.apk`

> Your signing keystores are stored safely in `keystores/` (do NOT delete them — you need the same file for future app updates!).

---

## How to Turn On Online Sync Later (Takes 5 Minutes, $0 Free)

Right now both apps work cleanly in local demo mode. To connect phones anywhere in the world for **$0**:

### Step 1: Free Firebase Database (No Card Needed)
1. Go to https://console.firebase.google.com/ and sign in with your Google account.
2. Click **Create a project** → name it `edupanda-assign` → turn off Analytics → **Create**.
3. On the left menu: **Build → Firestore Database → Create database → Start in test mode → Enable**.
4. Click the **gear icon ⚙️ → Project settings → General → Web icon `</>`** → register app name `EduPanda`.
5. Copy the values shown and paste them into:
   `shared/firebaseConfig.js` (change `enabled: false` → `enabled: true`).

### Step 2: Free Silent Telegram Alerts (No Card Needed)
1. Open Telegram → search **`@BotFather`** → tap **Start** → send `/newbot`.
2. Give it any name (e.g. `EduPanda Alerts`) and username (e.g. `edupanda_alerts_bot`).
3. Copy the **Bot Token** it gives you.
4. Open your new bot in Telegram and send `"hi"`.
5. Open this link in your browser (replace `TOKEN` with yours):
   `https://api.telegram.org/botTOKEN/getUpdates`
   Copy the number next to `"id":` inside `"chat": { ... }`.
6. Paste both into `shared/telegramConfig.js` (change `enabled: false` → `enabled: true`).

### Step 3: Change Your Owner Admin Passcode
In `shared/firebaseConfig.js`, change `OWNER_AUTH_CONFIG.email` and `OWNER_AUTH_CONFIG.passcode` to something private that only you know.

### Step 4: Rebuild Both APKs With Your New Settings
Run this in PowerShell (or just ask me to run it for you!):
```powershell
npm.cmd run sync:logo
npm.cmd run build
npx cap sync android
cd android; .\gradlew.bat assembleRelease; cd ..

cd admin-app
npm.cmd run build
npx cap sync android
cd android; .\gradlew.bat assembleRelease; cd ..\..
```

---

## When Your Study Panda 360 Live Test Is Finished
Simply reply **"Install EduPanda now"** and I will run:
```powershell
adb devices
adb install -r "android\app\build\outputs\apk\release\app-release.apk"
adb install -r "admin-app\android\app\build\outputs\apk\release\app-release.apk"
```
*(No USB install will ever happen until you say the word!)*
