# Free ₹0 Background FCM Push Setup (Force-Killed App Delivery)

`android/app/google-services.json` and native `EduPandaMessagingService` (`firebase-messaging`) are already wired inside the User App (`com.dibyendutech.edupanda`), and every device subscribes to the **`all_users`** FCM topic + saves its device token to Firestore (`accessRequests/{id}.fcmToken`).

To enable **force-killed background push** without ever placing a service-account private key inside an Android APK:

1. In Firebase Console → **Project Settings → Service accounts → Generate new private key**.
2. Deploy `scripts/fcm-relay-worker.js` on **Cloudflare Workers Free Tier** (100,000 requests/day free):
   ```bash
   npx wrangler deploy scripts/fcm-relay-worker.js --name edupanda-fcm-relay
   npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_JSON
   ```
   Paste the contents of the downloaded service-account JSON when prompted (keep the file off GitHub).
3. Copy the deployed Worker URL (`https://edupanda-fcm-relay.<your-subdomain>.workers.dev`) into **EduPanda Admin → Admin Settings → External Free FCM Relay URL**.

No paid plan is needed anywhere.
