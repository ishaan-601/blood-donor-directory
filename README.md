# PulseCare — Private Blood, Plasma & Platelet Volunteer Directory

A zero-build-step, role-gated portal for emergency blood, plasma, and platelet donation coordination and multi-director volunteer intake.

## Key Features
- **Whole Blood, Plasma & Platelets Support**:
  - Public showcase explaining Whole Blood, Liquid-Gold Plasma, and 5-day-shelf-life Platelets (SDP), plus a 3-mode **Interactive Compatibility Explorer** (`Red Blood Cells`, `Plasma`, `Platelets`).
  - Directory filtering by donation component (`All Components`, `Whole Blood`, `Platelets`, `Plasma`) alongside blood group and location proximity.
  - Slide-over dispatch drawer includes a **Need: Whole Blood / Platelets / Plasma** selector that personalizes **Send to Donor** WhatsApp messages.
- **Private Role-Based Access Control**:
  - **Public Overview (`#auth`)**: Non-personal aggregate stats (total volunteers, ready donors, blood groups, partner clubs, platelet/plasma counts — zero PII) and **Sign In / Request Director Access** (Google Sign-In + Email/Password via Firebase Auth, plus **Local Mode Preview**).
  - **Admin-Approved Directors (`#directory`, `#submit`)**: Unlocks the Volunteer Directory and Add Volunteer form only after Portal Admin approval.
  - **Portal Admin Console (`#admin`)**: Approve/revoke director access requests, inspect **Per-Club Totals**, monitor the **Director & Club Tracker** (including clickable `Volunteers Added` drill-down modal), and audit the **Access & Activity Log**.
- **Hospitals Nearby**: Clicking any volunteer finds hospitals nearby around their address using live OpenStreetMap (Overpass API) + a verified fallback directory, complete with **Google Maps Directions** and **Send to Donor** WhatsApp messages.
- **Production Firestore Security Rules**: Included in [firestore.rules](firestore.rules), enforcing strict schema validation, PII isolation, self-elevation prevention, and immutable audit logs.

---

## Preview Locally
On Windows PowerShell (no Python required), run:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-preview.ps1
```

Or with Python:

```bash
python -m http.server 8765
```

Then open `http://localhost:8765` in your browser and use the **Local Mode Preview** bar to switch between **Public Visitor**, **Pending Director**, **Approved Director**, and **Portal Admin**.

---

## Deploying Live with Firebase Auth & Cloud Firestore
1. Create a free Firebase project at [console.firebase.google.com](https://console.firebase.google.com).
2. Enable **Cloud Firestore** and **Authentication** (**Google** and **Email/Password** providers).
3. Deploy the included security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
4. Paste your Firebase Web App config into `firebase-config.js` (or connect inside the **Import & Sync** tab).
5. **Promote your first Admin**: Sign in once on the portal to create your `director_users/{uid}` document, then open Firestore Console and set `role: "admin"` and `status: "approved"` on that document.
6. Deploy static hosting via **Firebase Hosting**, **Netlify**, **Vercel**, or **GitHub Pages**.
