# EduPanda Assign — FINAL Zero-Cost (₹0) Dual-APK Ecosystem (DIBYENDU TECH)

Built for **GitHub distribution & direct signed Release APK builds** (NOT Play Store). Zero paid APIs, zero paid hosting, zero WhatsApp numbers, zero paid SMS, zero mandatory Firebase billing.

- **User App (`EduPanda Assign`):** `com.dibyendutech.edupanda` → `android\app\build\outputs\apk\release\app-release.apk`
- **Admin App (`EduPanda Admin`):** `com.dibyendutech.edupanda.admin` → `admin-app\android\app\build\outputs\apk\release\app-release.apk`

> **Strict Output Rule:** The refreshed `assets/logo.png` (`1254×1254`, cache-busted `?v=20261219c`) appears on **Splash, Lock, Header, About App, Admin Preview, and Android launcher icons** for both apps. **Every generated handwritten page, PNG/JPG image, combined PDF, `.pptx` slide, and blank/cover/index sheet has ZERO logos, ZERO watermarks, and ZERO owner/brand tags.**

---

## Plans & Access Key Registry (No Traditional Login)

Every key generated inside **EduPanda Admin** is valid in the registry:

| Key Plan | Price | Validity | Daily Page Quota | Extras |
| :--- | :--- | :--- | :--- | :--- |
| `ENTRY_100` (`EPE-...`) | ₹100 | Entry (No expiry) | 6 pages / day | Core handwritten + blank/cover |
| `SUB_99` (`EP99-...`) | ₹99 | 30 Days | 12 pages / day | + Diagrams |
| `SUB_199` (`EP199-...`) | ₹199 | 30 Days | 25 pages / day | + Diagrams + Free Cover Art |
| `SUB_399` (`EP399-...`) | ₹399 | 30 Days | 60 pages / day | + Diagrams + Free Cover Art |
| `SUB_999` (`EP999-...`) | ₹999 | 30 Days | Unlimited | All unlocked |

- Submitting a key binds it strictly to **Full Name + Mobile Number + Unique Device UID** once approved in Admin.
- Any other user attempting a used, invalid, revoked, or expired key receives **`"Already in use / Invalid / Expired"`**.
- Clearing app data and re-entering the same owner's `Name + Mobile + Key` recovers cleanly.

---

## Official Contacts (Update Anytime in `shared/appContacts.js`)
Zero WhatsApp numbers are used anywhere. Update these 3 free slots:
- **Telegram Channel (Updates):** `OWNER_CONTACTS.telegramChannelUrl`
- **Telegram Account (Support / Issues):** `OWNER_CONTACTS.telegramSupportUrl`
- **Official Email:** `OWNER_CONTACTS.officialEmail`

---

## Zero-Cost Rendering & AI Stack
- **Handwritten Sheet Engine (Primary):** Client-side HTML5 Canvas (`1240×1754` A4) with handwriting Google Fonts (`Kalam`, `Caveat`, `Patrick Hand`, `Indie Flower`), Blue Ballpoint / Black Gel / Fountain Ink, ruled / blank A4 / practical sheet layouts, organic slant/baseline jitter, and per-page regeneration. Zero spelling glitches from image models.
- **Text & Outline Engine:** Safe Offline Local Engine + pluggable free-tier hooks (Gemini / Groq / OpenRouter / Ollama).
- **Diagram / Cover Art Engine:** Free-tier Pollinations.ai hook (`src/services/freeArtEngine.ts`) with clean offline fallback to hand-drawn Canvas diagrams.
- **Optional Sync:** Runs cleanly on the free local/open-source adapter; optionally enable **Firebase Spark Plan** (`shared/firebaseConfig.js`) & **silent Telegram Bot alerts** (`shared/telegramConfig.js`) whenever ready.

---

## Local Previews (Live Cross-Port Sync)
```powershell
# User App:  http://localhost:5173/
npm.cmd run dev

# Admin App: http://localhost:5174/
npm.cmd --prefix admin-app run dev
```

Demo keys pre-seeded in `shared/.local-demo-db.json` (gitignored):
- `EPE-ENTRY-1001` (₹100 Entry, 6 pg/day)
- `EP99-DEMO-30DY` (₹99 / 30 days, 12 pg/day)
- `EP199-DEMO-30D` (₹199 / 30 days, 25 pg/day)
- `EP999-DEMO-PRO` (₹999 / 30 days, Unlimited)

---

## GitHub Hygiene (Zero Leaked Secrets)
`.gitignore` strictly excludes:
- `keystores/`, `*.jks`, `*.keystore`, `keystore.properties`
- `shared/.local-demo-db.json`
- `backups/` stays local (optional to remove before pushing if you want a lighter repo)

---

## Building Signed Release APKs (ADB Strictly HELD)
```powershell
# User APK
npm.cmd run sync:logo && npm.cmd run build && npx.cmd cap sync android
cd android && .\gradlew.bat assembleRelease && cd ..

# Admin APK
cd admin-app && npm.cmd run build && npx.cmd cap sync android
cd android && .\gradlew.bat assembleRelease && cd ..\..
```

**Do NOT run `adb install` until you finish your `Study Panda 360` live test and give explicit approval.** See [BUILD_CHECKLIST.md](file:///d:/Development/Projects/COLLEGE_PROJECT/BUILD_CHECKLIST.md) for the held ADB commands.
