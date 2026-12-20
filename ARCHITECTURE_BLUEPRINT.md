# EduPanda Assign — Architecture & Release Blueprint (DIBYENDU TECH)

> **Execution Hold Notice:** Do **NOT** run `adb install` or deploy to any connected USB-debugging Android device until explicit user approval is given.

---

## 1. Zero-Cost Ecosystem Overview

| Component | Technology | Monthly Cost |
| :--- | :--- | :--- |
| User App APK (`EduPanda Assign`) | Vite + React + TypeScript + Tailwind + Capacitor | **$0** |
| Admin App APK (`EduPanda Admin`) | Standalone Vite + React + TypeScript + Tailwind + Capacitor | **$0** |
| Shared Cloud Database | Firebase **Spark Plan** (Cloud Firestore REST API) | **$0** |
| Silent Owner Alert | Free **Telegram Bot API** (optional free Cloudflare Worker proxy) | **$0** |
| Handwritten Sheet Engine | Client-side HTML5 Canvas (`1240×1754` A4) + `jsPDF` + `pptxgenjs` | **$0** |
| AI Content Generation | Offline Smart Engine + pluggable free APIs (Gemini / Groq / OpenRouter / Ollama) | **$0** |
| Upgrade Inquiry Channel | Zero-cost `https://wa.me/...` pre-filled deep link | **$0** |
| Distribution | Direct signed **Release APKs** (no Play Store account) | **$0** |

---

## 2. Dual-App Folder Layout

```text
COLLEGE_PROJECT/
├── assets/
│   └── logo.png                     # Single source of truth (1254×1254 PNG)
├── android-icons/                   # Pre-generated launcher icons (48, 72, 96, 144, 192, 512px)
├── shared/
│   ├── firebaseConfig.js            # Firebase Spark config + Owner credentials + WA default
│   ├── firebaseConfig.d.ts          # TypeScript declarations
│   ├── telegramConfig.js            # Silent Telegram Bot API sender (never exposed in User UI)
│   ├── telegramConfig.d.ts          # TypeScript declarations
│   ├── firestore.rules              # Minimal Spark Firestore security rules
│   ├── types.ts                     # Shared types (AccessRequest, AccessKey, AppLimits)
│   └── backendClient.ts             # Firestore REST client + Conflict Guard + Local Bridge fallback
├── public/assets/logo.png           # Synced User App logo (cache-busted ?v=20261219b)
├── src/                             # USER APP ("EduPanda Assign" — com.dibyendutech.edupanda)
│   ├── config/access.ts             # Device UID, strict session, daily limits & WA link builder
│   ├── services/
│   │   ├── aiGenerator.ts           # Free pluggable AI + per-page regenerate
│   │   ├── handwritingRenderer.ts   # 100% logo-free A4 Canvas PNG/JPG/PDF/PPTX/Blank PDF
│   │   └── storage.ts               # Draft auto-save, library, 15-step undo & JSON backup/restore
│   └── components/                  # Splash, Lock, Waiting, BottomNav (4 tabs), Home, Generator, Library, Account, PremiumModal
├── admin-app/                       # ADMIN APP ("EduPanda Admin" — com.dibyendutech.edupanda.admin)
│   ├── public/assets/logo.png       # Synced Admin App logo
│   ├── capacitor.config.ts          # Separate Android package ID
│   └── src/App.tsx                  # Owner login, Pending requests, Keys, Dynamic Limits
├── backups/                         # Safe checkpoints: v1-studypilot, v2-edupanda-single, v3-before-hardening
├── ARCHITECTURE_BLUEPRINT.md        # This blueprint
├── BUILD_CHECKLIST.md               # Release APK & held ADB test checklist
├── capacitor.config.ts              # User APK Capacitor config
└── README.md                        # Quick-start & credential setup guide
```

---

## 3. Cloud Firestore Schema (Firebase Spark Plan)

### Collection: `accessRequests/{mobile}_{deviceUidPrefix}`
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Deterministic doc ID (`{mobile}_{uid}`) |
| `fullName` | `string` | User's submitted full name |
| `mobile` | `string` | Normalized 10–12 digit mobile number |
| `accessKey` | `string` | Uppercase single-device key (`EPS-...` or `EPP-...`) |
| `deviceUid` | `string` | Auto-generated device ID (`EP-XXXXX-XXXXX`) |
| `status` | `string` | `PENDING` \| `APPROVED` \| `REJECTED` \| `BLOCKED` |
| `tier` | `string` | `STANDARD` \| `PREMIUM` |
| `createdAt` | `string` | ISO timestamp |
| `updatedAt` | `string` | ISO timestamp |
| `note` | `string?` | Optional admin note (e.g. after UID reset) |

### Collection: `accessKeys/{KEY_CODE}`
| Field | Type | Description |
| :--- | :--- | :--- |
| `key` | `string` | Key code (`EPS-XXXX-XXXX` or `EPP-XXXX-XXXX`) |
| `tier` | `string` | `STANDARD` \| `PREMIUM` |
| `status` | `string` | `UNUSED` \| `USED` \| `REVOKED` |
| `boundDeviceUid` | `string` | Device UID bound on first approval (empty if reset/unused) |
| `boundName` | `string` | Bound user name for audit |
| `createdAt` | `string` | ISO timestamp |
| `usedAt` | `string?` | ISO timestamp |

### Document: `config/appLimits`
| Field | Type | Description |
| :--- | :--- | :--- |
| `dailyAssignmentLimit` | `number` | Dynamic Standard daily assignment cap (default `2`) |
| `dailyPageLimit` | `number` | Dynamic Standard daily handwritten page cap (default `5`) |
| `ownerWhatsApp` | `string` | Digits-only owner WhatsApp number for upgrade requests |
| `supportMessage` | `string` | Pre-filled upgrade message template |
| `updatedAt` | `string` | ISO timestamp |

---

## 4. Access Approval & Device/Key Conflict State Machine

```mermaid
stateDiagram-v2
    [*] --> Splash
    Splash --> LockScreen: No session or LOCKED
    Splash --> WaitingScreen: status = PENDING / REJECTED / BLOCKED
    Splash --> UnlockedApp: status = APPROVED & identity/UID match

    LockScreen --> ConflictError: Key REVOKED or bound to another Device UID
    LockScreen --> WaitingScreen: Valid submit -> save PENDING + silent Telegram alert

    WaitingScreen --> UnlockedApp: Admin approves (status = APPROVED)
    WaitingScreen --> WaitingScreen: Still PENDING
    WaitingScreen --> LockScreen: Edit details / Reset UID by Admin

    UnlockedApp --> PremiumModal: Standard daily limit reached
    PremiumModal --> UnlockedApp: Valid unbound Premium Key redeemed
```

### Device/Key Conflict Guard Rules
1. When submitting on `LockScreen`, `submitAccessRequest()` checks `accessKeys/{KEY}`:
   - If key is **`REVOKED`**: block submission with `"This Access Key has been revoked."`
   - If key has a **non-empty `boundDeviceUid` !== current `deviceUid`**: block submission with `"This Access Key is already bound to another device. Contact owner to reset Device UID."`
   - Also checks existing `accessRequests` for any other `APPROVED`/`PENDING` record using the same key on a different `deviceUid`: blocks duplicate key sharing cleanly.
2. When Admin taps **`Reset UID`**: clears `deviceUid` on the request AND clears `boundDeviceUid` / resets key status to `UNUSED` so the legitimate user can re-bind on their new phone.
3. On `verifyUserAccess()`, Name + Mobile + Device UID must match exactly; if a key was revoked or reassigned, access locks safely.

---

## 5. Strict Branding vs. Logo-Free Output Boundary

- **Branded (`assets/logo.png?v=20261219b`):** Splash Screen, Lock Screen, App Headers, About App screen, and Android launcher icons (`android-icons/`).
- **100% Logo-Free Output:** Every handwritten `<canvas>` page, PNG, JPG, combined PDF, `.pptx` slide deck, and blank vector A4 PDF contains **zero** app logos, **zero** watermarks, and **zero** `DIBYENDU TECH` / `EduPanda` marks.

---

## 6. Safe Backup & Undo Checkpoints

- **Code Checkpoints:**
  - `backups/v1-studypilot/` — Original StudyPilot baseline
  - `backups/v2-edupanda-single/` — Single-app EduPanda checkpoint
  - `backups/v3-before-hardening/` — Pre-conflict-guard & draft-autosave checkpoint
- **In-App User Safety:**
  - Automatic active draft persistence (`edupanda.activeDraft.v1`) so refreshes never lose edits.
  - Per-page **Regen** button updates only the active page (never overwrites other pages or wastes full-document quota).
  - 15-step Undo snapshot stack for Library actions + downloadable/restorable `.json` backup.

---

## 7. Release APK Build Pipeline (NO Device Install Yet)

1. Sync logo: `npm.cmd run sync:logo`
2. Build web bundles:
   - User App: `npm.cmd run build` → `dist/`
   - Admin App: `npm.cmd --prefix admin-app run build` → `admin-app/dist/`
3. Add Capacitor Android platforms once (`npx cap add android`) in root and `admin-app/`.
4. Copy `android-icons/ic_launcher_*.png` into `android/app/src/main/res/mipmap-*/ic_launcher.png`.
5. Build signed Release APKs in Android Studio (**Build → Generate Signed Bundle / APK → APK → release**).
6. **HOLD:** Wait for explicit user approval before running `adb devices` / `adb install -r`.
