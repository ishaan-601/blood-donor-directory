import { DEMO_ACCESS_LOGS, DEMO_DIRECTORS, DEMO_VOLUNTEERS } from "./data.js";
import {
  ACCESS_LOGS_COLLECTION,
  COLLECTION_NAME,
  DIRECTORS_COLLECTION,
  PUBLIC_STATS_COLLECTION,
  PUBLIC_STATS_DOC,
  RUNTIME_FIREBASE_KEY,
  getActiveFirebaseConfig,
  isValidFirebaseConfig
} from "./firebase-config.js";

const LOCAL_DATA_KEY = "pulsecare_volunteers_v1";
const LOCAL_DIRECTORS_KEY = "pulsecare_directors_v1";
const LOCAL_LOGS_KEY = "pulsecare_access_logs_v1";
const LOCAL_ROLE_KEY = "pulsecare_local_role_v1";

export const VALID_DONATION_TYPES = ["Whole Blood", "Platelets", "Plasma"];

export const CSV_HEADERS = [
  "name",
  "bloodGroup",
  "donationTypes",
  "phone",
  "altPhone",
  "street",
  "area",
  "city",
  "pincode",
  "landmark",
  "status",
  "lastDonated",
  "age",
  "transport",
  "callWindow",
  "notes",
  "directorName",
  "directorClub",
  "directorPhone",
  "lat",
  "lng"
];

function cloneList(arr) {
  return arr.map((item) => ({ ...item }));
}

function readJsonStorage(key, fallbackFn) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const seed = fallbackFn();
      localStorage.setItem(key, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallbackFn();
  } catch {
    return fallbackFn();
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function parseDonationTypes(input) {
  let list = [];
  if (Array.isArray(input)) {
    list = input;
  } else if (typeof input === "string" && input.trim()) {
    list = input.split(/[;|,]/);
  }
  const clean = [];
  for (const item of list) {
    const trimmed = String(item || "").trim();
    const match = VALID_DONATION_TYPES.find((t) => t.toLowerCase() === trimmed.toLowerCase());
    if (match && !clean.includes(match)) clean.push(match);
  }
  return clean.length > 0 ? clean : ["Whole Blood"];
}

function readLocalVolunteers() {
  const list = readJsonStorage(LOCAL_DATA_KEY, () => cloneList(DEMO_VOLUNTEERS));
  let migrated = false;
  const demoById = new Map(DEMO_VOLUNTEERS.map((d) => [d.id, d]));
  const updated = list.map((v) => {
    if (Array.isArray(v.donationTypes) && v.donationTypes.length > 0) return v;
    migrated = true;
    const demoMatch = demoById.get(v.id);
    return {
      ...v,
      donationTypes: demoMatch ? [...demoMatch.donationTypes] : ["Whole Blood"]
    };
  });
  if (migrated) writeJsonStorage(LOCAL_DATA_KEY, updated);
  return updated;
}

function readLocalDirectors() {
  return readJsonStorage(LOCAL_DIRECTORS_KEY, () => cloneList(DEMO_DIRECTORS));
}

function readLocalLogs() {
  return readJsonStorage(LOCAL_LOGS_KEY, () => cloneList(DEMO_ACCESS_LOGS));
}

function computeStatsFrom(volunteers, directors) {
  const approvedDirs = directors.filter((d) => d.status === "approved");
  const clubs = new Set(approvedDirs.map((d) => d.directorClub).filter(Boolean));
  const plateletDonors = volunteers.filter(
    (v) => Array.isArray(v.donationTypes) && v.donationTypes.includes("Platelets")
  ).length;
  const plasmaDonors = volunteers.filter(
    (v) => Array.isArray(v.donationTypes) && v.donationTypes.includes("Plasma")
  ).length;
  return {
    totalVolunteers: volunteers.length,
    availableVolunteers: volunteers.filter((v) => v.status === "available").length,
    bloodGroupsCovered: new Set(volunteers.map((v) => v.bloodGroup).filter(Boolean)).size,
    approvedDirectors: approvedDirs.length,
    activeClubs: clubs.size,
    plateletDonors,
    plasmaDonors,
    updatedAt: new Date().toISOString()
  };
}

export function normalizeVolunteer(raw, fallbackDirector = null) {
  const latNum = raw.lat !== "" && raw.lat != null ? Number(raw.lat) : null;
  const lngNum = raw.lng !== "" && raw.lng != null ? Number(raw.lng) : null;
  const ageRaw = raw.age !== "" && raw.age != null ? Number(raw.age) : null;
  const validAge = Number.isFinite(ageRaw) && ageRaw >= 18 && ageRaw <= 65 ? ageRaw : null;
  const nowIso = new Date().toISOString();

  return {
    id: String(raw.id || `vol-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 120),
    name: String(raw.name || "").trim().slice(0, 120),
    bloodGroup: String(raw.bloodGroup || "").trim().toUpperCase(),
    donationTypes: parseDonationTypes(raw.donationTypes),
    phone: String(raw.phone || "").trim().slice(0, 40),
    altPhone: String(raw.altPhone || raw.phone || "").trim().slice(0, 40),
    street: String(raw.street || "").trim().slice(0, 220),
    area: String(raw.area || "").trim().slice(0, 120),
    city: String(raw.city || "").trim().slice(0, 120),
    pincode: String(raw.pincode || "").trim().slice(0, 24),
    landmark: String(raw.landmark || "").trim().slice(0, 160),
    lat: Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : null,
    lng: Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180 ? lngNum : null,
    status: ["available", "emergency_only", "unavailable"].includes(raw.status)
      ? raw.status
      : "available",
    lastDonated: String(raw.lastDonated || "").trim().slice(0, 40),
    age: validAge,
    transport: String(raw.transport || "Own Vehicle").trim().slice(0, 60),
    callWindow: String(raw.callWindow || "Any time").trim().slice(0, 120),
    notes: String(raw.notes || "").trim().slice(0, 600),
    directorUid: String(raw.directorUid || fallbackDirector?.uid || "system").trim().slice(0, 128),
    directorName: String(raw.directorName || fallbackDirector?.directorName || "").trim().slice(0, 120),
    directorClub: String(raw.directorClub || fallbackDirector?.directorClub || "").trim().slice(0, 140),
    directorPhone: String(raw.directorPhone || fallbackDirector?.directorPhone || "").trim().slice(0, 40),
    createdAt: String(raw.createdAt || nowIso).slice(0, 64),
    updatedAt: String(raw.updatedAt || nowIso).slice(0, 64)
  };
}

export function normalizeDirector(raw) {
  return {
    uid: String(raw.uid || "").trim().slice(0, 128),
    email: String(raw.email || "").trim().slice(0, 180),
    directorName: String(raw.directorName || "").trim().slice(0, 120),
    directorClub: String(raw.directorClub || "").trim().slice(0, 140),
    directorPhone: String(raw.directorPhone || "").trim().slice(0, 40),
    requestNote: String(raw.requestNote || "").trim().slice(0, 500),
    role: raw.role === "admin" ? "admin" : "director",
    status: ["pending", "approved", "revoked"].includes(raw.status) ? raw.status : "pending",
    portalVisits: Number.isFinite(Number(raw.portalVisits)) ? Math.max(0, Math.floor(Number(raw.portalVisits))) : 0,
    lastAccessedAt: String(raw.lastAccessedAt || "").slice(0, 64),
    requestedAt: String(raw.requestedAt || new Date().toISOString()).slice(0, 64),
    approvedAt: String(raw.approvedAt || "").slice(0, 64),
    approvedBy: String(raw.approvedBy || "").slice(0, 120),
    provider: raw.provider === "google" ? "google" : "password"
  };
}

class VolunteerStore {
  constructor() {
    this.mode = "local"; // "local" | "firebase"
    this.authReady = false;
    this.currentUser = null;
    this.publicStats = computeStatsFrom(DEMO_VOLUNTEERS, DEMO_DIRECTORS);
    this.volunteers = [];
    this.directors = [];
    this.accessLogs = [];
    this.listeners = new Set();
    this.fb = null;
    this.unsubStats = null;
    this.unsubAuth = null;
    this.unsubProfile = null;
    this.unsubVolunteers = null;
    this.unsubDirectors = null;
    this.unsubLogs = null;
  }

  isApprovedMember() {
    return Boolean(
      this.currentUser &&
        this.currentUser.status === "approved" &&
        (this.currentUser.role === "director" || this.currentUser.role === "admin")
    );
  }

  isAdmin() {
    return Boolean(
      this.currentUser &&
        this.currentUser.status === "approved" &&
        this.currentUser.role === "admin"
    );
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => this.listeners.delete(fn);
  }

  getSnapshot() {
    const approved = this.isApprovedMember();
    const admin = this.isAdmin();
    return {
      mode: this.mode,
      authReady: this.authReady,
      currentUser: this.currentUser ? { ...this.currentUser } : null,
      isApproved: approved,
      isAdmin: admin,
      publicStats: { ...this.publicStats },
      volunteers: approved ? this.volunteers : [],
      directors: admin ? this.directors : [],
      accessLogs: admin ? this.accessLogs : [],
      localPreviewUsers: this.mode === "local" ? readLocalDirectors() : []
    };
  }

  notify() {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) {
      fn(snap);
    }
  }

  async init() {
    const cfg = getActiveFirebaseConfig();
    if (cfg) {
      const ok = await this.connectFirebase(cfg);
      if (ok) return;
    }
    this.initLocalMode();
  }

  initLocalMode() {
    this.clearFirebaseListeners();
    this.mode = "local";
    this.authReady = true;
    const allVolunteers = readLocalVolunteers();
    const allDirectors = readLocalDirectors();
    const allLogs = readLocalLogs();
    this.publicStats = computeStatsFrom(allVolunteers, allDirectors);

    const savedUid = localStorage.getItem(LOCAL_ROLE_KEY) || "guest";
    if (savedUid === "guest") {
      this.currentUser = null;
      this.volunteers = [];
      this.directors = [];
      this.accessLogs = [];
    } else {
      const found = allDirectors.find((d) => d.uid === savedUid) || null;
      this.currentUser = found ? normalizeDirector(found) : null;
      this.volunteers = this.isApprovedMember() ? allVolunteers : [];
      this.directors = this.isAdmin() ? allDirectors : [];
      this.accessLogs = this.isAdmin() ? allLogs : [];
    }
    this.notify();
  }

  clearFirebaseListeners() {
    [
      this.unsubStats,
      this.unsubAuth,
      this.unsubProfile,
      this.unsubVolunteers,
      this.unsubDirectors,
      this.unsubLogs
    ].forEach((fn) => {
      if (typeof fn === "function") fn();
    });
    this.unsubStats = null;
    this.unsubAuth = null;
    this.unsubProfile = null;
    this.unsubVolunteers = null;
    this.unsubDirectors = null;
    this.unsubLogs = null;
  }

  clearPrivateFirebaseListeners() {
    [this.unsubVolunteers, this.unsubDirectors, this.unsubLogs].forEach((fn) => {
      if (typeof fn === "function") fn();
    });
    this.unsubVolunteers = null;
    this.unsubDirectors = null;
    this.unsubLogs = null;
    this.volunteers = [];
    this.directors = [];
    this.accessLogs = [];
  }

  async connectFirebase(cfg) {
    if (!isValidFirebaseConfig(cfg)) return false;
    try {
      const [{ initializeApp, getApps }, fs, authMod] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"),
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js")
      ]);
      const app = getApps().length ? getApps()[0] : initializeApp(cfg);
      const db = fs.getFirestore(app);
      const auth = authMod.getAuth(app);
      this.fb = { db, fs, auth, authMod };
      this.mode = "firebase";
      this.clearFirebaseListeners();

      // 1. Public non-personal stats listener
      const statsRef = fs.doc(db, PUBLIC_STATS_COLLECTION, PUBLIC_STATS_DOC);
      this.unsubStats = fs.onSnapshot(
        statsRef,
        (snap) => {
          if (snap.exists()) {
            this.publicStats = { ...this.publicStats, ...snap.data() };
            this.notify();
          }
        },
        () => {}
      );

      // 2. Auth state listener
      this.unsubAuth = authMod.onAuthStateChanged(auth, (fbUser) => {
        if (this.unsubProfile) {
          this.unsubProfile();
          this.unsubProfile = null;
        }
        this.clearPrivateFirebaseListeners();

        if (!fbUser) {
          this.currentUser = null;
          this.authReady = true;
          this.notify();
          return;
        }

        const userRef = fs.doc(db, DIRECTORS_COLLECTION, fbUser.uid);
        this.unsubProfile = fs.onSnapshot(
          userRef,
          async (docSnap) => {
            if (!docSnap.exists()) {
              this.clearPrivateFirebaseListeners();
              this.currentUser = {
                uid: fbUser.uid,
                email: fbUser.email || "",
                directorName: fbUser.displayName || "",
                directorClub: "",
                directorPhone: "",
                requestNote: "",
                role: "director",
                status: "needs_profile",
                portalVisits: 0,
                lastAccessedAt: "",
                requestedAt: "",
                approvedAt: "",
                approvedBy: "",
                provider: fbUser.providerData?.[0]?.providerId === "google.com" ? "google" : "password"
              };
              this.authReady = true;
              this.notify();
              return;
            }

            const profile = normalizeDirector({ ...docSnap.data(), uid: docSnap.id });
            this.currentUser = profile;
            this.authReady = true;

            if (this.isApprovedMember()) {
              await this.recordFirebaseSessionVisit(profile);
              this.subscribePrivateFirebaseCollections();
            } else {
              this.clearPrivateFirebaseListeners();
            }
            this.notify();
          },
          () => {
            this.clearPrivateFirebaseListeners();
            this.currentUser = null;
            this.authReady = true;
            this.notify();
          }
        );
      });

      return true;
    } catch {
      this.initLocalMode();
      return false;
    }
  }

  async recordFirebaseSessionVisit(profile) {
    if (!this.fb || !this.isApprovedMember()) return;
    const visitKey = `pulsecare_visited_${profile.uid}`;
    if (sessionStorage.getItem(visitKey)) return;
    sessionStorage.setItem(visitKey, "1");

    const { db, fs } = this.fb;
    const nowIso = new Date().toISOString();
    try {
      await fs.updateDoc(fs.doc(db, DIRECTORS_COLLECTION, profile.uid), {
        portalVisits: (profile.portalVisits || 0) + 1,
        lastAccessedAt: nowIso
      });
      await this.appendFirebaseAccessLog(
        profile,
        "portal_visit",
        `Accessed PulseCare portal (${profile.directorClub})`
      );
    } catch {
      // Ignore if rules block repeat write
    }
  }

  subscribePrivateFirebaseCollections() {
    if (!this.fb || !this.isApprovedMember()) return;
    const { db, fs } = this.fb;

    if (!this.unsubVolunteers) {
      const vq = fs.query(fs.collection(db, COLLECTION_NAME), fs.orderBy("createdAt", "desc"));
      this.unsubVolunteers = fs.onSnapshot(
        vq,
        (snapshot) => {
          this.volunteers = snapshot.docs.map((d) => normalizeVolunteer({ ...d.data(), id: d.id }));
          this.notify();
        },
        () => {}
      );
    }

    if (this.isAdmin() && !this.unsubDirectors) {
      const dq = fs.query(fs.collection(db, DIRECTORS_COLLECTION), fs.orderBy("requestedAt", "desc"));
      this.unsubDirectors = fs.onSnapshot(
        dq,
        (snapshot) => {
          this.directors = snapshot.docs.map((d) => normalizeDirector({ ...d.data(), uid: d.id }));
          this.notify();
        },
        () => {}
      );
    }

    if (this.isAdmin() && !this.unsubLogs) {
      const lq = fs.query(
        fs.collection(db, ACCESS_LOGS_COLLECTION),
        fs.orderBy("timestamp", "desc"),
        fs.limit(120)
      );
      this.unsubLogs = fs.onSnapshot(
        lq,
        (snapshot) => {
          this.accessLogs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          this.notify();
        },
        () => {}
      );
    }
  }

  async appendFirebaseAccessLog(actor, action, detail) {
    if (!this.fb) return;
    const { db, fs } = this.fb;
    await fs.addDoc(fs.collection(db, ACCESS_LOGS_COLLECTION), {
      uid: actor.uid,
      directorName: String(actor.directorName || "").slice(0, 120),
      directorClub: String(actor.directorClub || "").slice(0, 140),
      email: String(actor.email || "").slice(0, 180),
      role: actor.role === "admin" ? "admin" : "director",
      action,
      detail: String(detail || "").slice(0, 300),
      timestamp: new Date().toISOString()
    });
  }

  async syncFirebasePublicStats() {
    if (!this.fb || !this.isApprovedMember()) return;
    const { db, fs } = this.fb;
    const dirs = this.directors.length > 0 ? this.directors : [this.currentUser].filter(Boolean);
    const stats = computeStatsFrom(this.volunteers, dirs);
    try {
      await fs.setDoc(fs.doc(db, PUBLIC_STATS_COLLECTION, PUBLIC_STATS_DOC), stats);
    } catch {
      // Non-fatal if director lacks full director list
    }
  }

  saveRuntimeFirebaseConfig(cfg) {
    localStorage.setItem(RUNTIME_FIREBASE_KEY, JSON.stringify(cfg));
    return this.connectFirebase(cfg);
  }

  async disconnectFirebase() {
    if (this.fb?.auth && this.fb?.authMod) {
      try {
        await this.fb.authMod.signOut(this.fb.auth);
      } catch {
        // Ignore
      }
    }
    localStorage.removeItem(RUNTIME_FIREBASE_KEY);
    this.fb = null;
    this.initLocalMode();
  }

  /* ==================== AUTH & ACCESS REQUESTS ==================== */
  setLocalPreviewRole(uid) {
    if (this.mode !== "local") return;
    localStorage.setItem(LOCAL_ROLE_KEY, uid || "guest");

    if (!uid || uid === "guest") {
      this.currentUser = null;
      this.volunteers = [];
      this.directors = [];
      this.accessLogs = [];
      this.notify();
      return;
    }

    const allDirs = readLocalDirectors();
    const idx = allDirs.findIndex((d) => d.uid === uid);
    if (idx === -1) {
      this.setLocalPreviewRole("guest");
      return;
    }

    const target = normalizeDirector(allDirs[idx]);
    if (target.status === "approved") {
      const nowIso = new Date().toISOString();
      target.portalVisits = (target.portalVisits || 0) + 1;
      target.lastAccessedAt = nowIso;
      allDirs[idx] = target;
      writeJsonStorage(LOCAL_DIRECTORS_KEY, allDirs);

      const logs = readLocalLogs();
      logs.unshift({
        uid: target.uid,
        directorName: target.directorName,
        directorClub: target.directorClub,
        email: target.email,
        role: target.role,
        action: "portal_visit",
        detail: `Opened PulseCare portal (${target.directorClub})`,
        timestamp: nowIso
      });
      writeJsonStorage(LOCAL_LOGS_KEY, logs.slice(0, 150));
    }

    const allVols = readLocalVolunteers();
    this.currentUser = target;
    this.publicStats = computeStatsFrom(allVols, allDirs);
    this.volunteers = this.isApprovedMember() ? allVols : [];
    this.directors = this.isAdmin() ? allDirs : [];
    this.accessLogs = this.isAdmin() ? readLocalLogs() : [];
    this.notify();
  }

  async signInWithGoogle() {
    if (this.mode === "local") {
      throw new Error("Google Sign-In requires Firebase Auth. Use the Local Mode Role Switcher above or connect Firebase in Import & Sync.");
    }
    const { auth, authMod } = this.fb;
    const provider = new authMod.GoogleAuthProvider();
    await authMod.signInWithPopup(auth, provider);
  }

  async signInWithEmail(email, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) throw new Error("Please enter your email address.");

    if (this.mode === "local") {
      const allDirs = readLocalDirectors();
      const match = allDirs.find((d) => d.email.toLowerCase() === cleanEmail);
      if (!match) {
        throw new Error("No local account found for that email. Submit Request Access or pick a demo role above.");
      }
      this.setLocalPreviewRole(match.uid);
      return normalizeDirector(match);
    }

    const { auth, authMod } = this.fb;
    await authMod.signInWithEmailAndPassword(auth, cleanEmail, password);
    return null;
  }

  async signUpAndRequestAccess({ email, password, directorName, directorClub, directorPhone, requestNote }) {
    const nowIso = new Date().toISOString();
    const cleanEmail = String(email || "").trim();
    const cleanName = String(directorName || "").trim();
    const cleanClub = String(directorClub || "").trim();

    if (!cleanName || !cleanClub) {
      throw new Error("Director Name and Club Name are required.");
    }

    if (this.mode === "local") {
      const allDirs = readLocalDirectors();
      const existing = allDirs.find((d) => cleanEmail && d.email.toLowerCase() === cleanEmail.toLowerCase());
      if (existing) {
        this.setLocalPreviewRole(existing.uid);
        return normalizeDirector(existing);
      }

      const newDir = normalizeDirector({
        uid: `dir-${Date.now()}`,
        email: cleanEmail || `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, ".")}@club.org`,
        directorName: cleanName,
        directorClub: cleanClub,
        directorPhone: directorPhone || "",
        requestNote: requestNote || "",
        role: "director",
        status: "pending",
        portalVisits: 0,
        lastAccessedAt: "",
        requestedAt: nowIso,
        approvedAt: "",
        approvedBy: "",
        provider: "password"
      });
      allDirs.unshift(newDir);
      writeJsonStorage(LOCAL_DIRECTORS_KEY, allDirs);

      const logs = readLocalLogs();
      logs.unshift({
        uid: newDir.uid,
        directorName: newDir.directorName,
        directorClub: newDir.directorClub,
        email: newDir.email,
        role: "director",
        action: "access_requested",
        detail: `Requested director access for ${newDir.directorClub}`,
        timestamp: nowIso
      });
      writeJsonStorage(LOCAL_LOGS_KEY, logs.slice(0, 150));

      localStorage.setItem(LOCAL_ROLE_KEY, newDir.uid);
      this.currentUser = newDir;
      this.volunteers = [];
      this.directors = [];
      this.accessLogs = [];
      this.notify();
      return newDir;
    }

    const { auth, authMod, db, fs } = this.fb;
    if (!cleanEmail || !password || password.length < 6) {
      throw new Error("Provide a valid email and a password of at least 6 characters.");
    }
    const cred = await authMod.createUserWithEmailAndPassword(auth, cleanEmail, password);
    const uid = cred.user.uid;
    const record = normalizeDirector({
      uid,
      email: cleanEmail,
      directorName: cleanName,
      directorClub: cleanClub,
      directorPhone: directorPhone || "",
      requestNote: requestNote || "",
      role: "director",
      status: "pending",
      portalVisits: 0,
      lastAccessedAt: "",
      requestedAt: nowIso,
      approvedAt: "",
      approvedBy: "",
      provider: "password"
    });
    await fs.setDoc(fs.doc(db, DIRECTORS_COLLECTION, uid), record);
    await this.appendFirebaseAccessLog(
      record,
      "access_requested",
      `Requested director access for ${record.directorClub}`
    );
    return record;
  }

  async submitProfileRequest({ directorName, directorClub, directorPhone, requestNote }) {
    if (!this.currentUser || this.currentUser.status !== "needs_profile") {
      throw new Error("No incomplete sign-in profile found.");
    }
    const nowIso = new Date().toISOString();
    const record = normalizeDirector({
      ...this.currentUser,
      directorName,
      directorClub,
      directorPhone: directorPhone || "",
      requestNote: requestNote || "",
      role: "director",
      status: "pending",
      portalVisits: 0,
      lastAccessedAt: "",
      requestedAt: nowIso,
      approvedAt: "",
      approvedBy: ""
    });

    if (this.mode === "firebase" && this.fb) {
      const { db, fs } = this.fb;
      await fs.setDoc(fs.doc(db, DIRECTORS_COLLECTION, record.uid), record);
      await this.appendFirebaseAccessLog(
        record,
        "access_requested",
        `Requested director access for ${record.directorClub}`
      );
    }
    return record;
  }

  async signOutUser() {
    if (this.mode === "local") {
      this.setLocalPreviewRole("guest");
      return;
    }
    if (this.fb?.auth && this.fb?.authMod) {
      await this.fb.authMod.signOut(this.fb.auth);
    }
  }

  /* ==================== ADMIN ACTIONS ==================== */
  async approveDirector(uid) {
    if (!this.isAdmin()) throw new Error("Admin privileges required.");
    const nowIso = new Date().toISOString();
    const approverName = this.currentUser.directorName || "Portal Admin";

    if (this.mode === "firebase" && this.fb) {
      const { db, fs } = this.fb;
      const target = this.directors.find((d) => d.uid === uid);
      await fs.updateDoc(fs.doc(db, DIRECTORS_COLLECTION, uid), {
        status: "approved",
        approvedAt: nowIso,
        approvedBy: approverName
      });
      await this.appendFirebaseAccessLog(
        this.currentUser,
        "access_approved",
        `Approved ${target?.directorName || uid} (${target?.directorClub || ""})`
      );
      await this.syncFirebasePublicStats();
      return;
    }

    const allDirs = readLocalDirectors();
    const idx = allDirs.findIndex((d) => d.uid === uid);
    if (idx === -1) return;
    allDirs[idx] = normalizeDirector({
      ...allDirs[idx],
      status: "approved",
      approvedAt: nowIso,
      approvedBy: approverName
    });
    writeJsonStorage(LOCAL_DIRECTORS_KEY, allDirs);

    const logs = readLocalLogs();
    logs.unshift({
      uid: this.currentUser.uid,
      directorName: this.currentUser.directorName,
      directorClub: this.currentUser.directorClub,
      email: this.currentUser.email,
      role: "admin",
      action: "access_approved",
      detail: `Approved ${allDirs[idx].directorName} (${allDirs[idx].directorClub})`,
      timestamp: nowIso
    });
    writeJsonStorage(LOCAL_LOGS_KEY, logs.slice(0, 150));

    this.directors = allDirs;
    this.accessLogs = logs;
    this.publicStats = computeStatsFrom(readLocalVolunteers(), allDirs);
    this.notify();
  }

  async revokeDirector(uid) {
    if (!this.isAdmin()) throw new Error("Admin privileges required.");
    if (uid === this.currentUser.uid) {
      throw new Error("You cannot revoke your own active Admin account.");
    }
    const nowIso = new Date().toISOString();

    if (this.mode === "firebase" && this.fb) {
      const { db, fs } = this.fb;
      const target = this.directors.find((d) => d.uid === uid);
      await fs.updateDoc(fs.doc(db, DIRECTORS_COLLECTION, uid), {
        status: "revoked"
      });
      await this.appendFirebaseAccessLog(
        this.currentUser,
        "access_revoked",
        `Revoked access for ${target?.directorName || uid} (${target?.directorClub || ""})`
      );
      await this.syncFirebasePublicStats();
      return;
    }

    const allDirs = readLocalDirectors();
    const idx = allDirs.findIndex((d) => d.uid === uid);
    if (idx === -1) return;
    allDirs[idx] = normalizeDirector({
      ...allDirs[idx],
      status: "revoked"
    });
    writeJsonStorage(LOCAL_DIRECTORS_KEY, allDirs);

    const logs = readLocalLogs();
    logs.unshift({
      uid: this.currentUser.uid,
      directorName: this.currentUser.directorName,
      directorClub: this.currentUser.directorClub,
      email: this.currentUser.email,
      role: "admin",
      action: "access_revoked",
      detail: `Revoked access for ${allDirs[idx].directorName} (${allDirs[idx].directorClub})`,
      timestamp: nowIso
    });
    writeJsonStorage(LOCAL_LOGS_KEY, logs.slice(0, 150));

    this.directors = allDirs;
    this.accessLogs = logs;
    this.publicStats = computeStatsFrom(readLocalVolunteers(), allDirs);
    this.notify();
  }

  getVolunteersByDirector(director) {
    if (!director || !this.isApprovedMember()) return [];
    const targetUid = director.uid;
    const targetName = String(director.directorName || "").trim().toLowerCase();
    return this.volunteers.filter((v) => {
      if (v.directorUid && v.directorUid === targetUid) return true;
      return Boolean(targetName && v.directorName && v.directorName.trim().toLowerCase() === targetName);
    });
  }

  /* ==================== VOLUNTEER MUTATIONS ==================== */
  async addVolunteer(raw) {
    if (!this.isApprovedMember()) {
      throw new Error("Admin approval is required before adding volunteers.");
    }
    const vol = normalizeVolunteer(raw, this.currentUser);
    const nowIso = new Date().toISOString();

    if (this.mode === "firebase" && this.fb) {
      const { db, fs } = this.fb;
      const docRef = await fs.addDoc(fs.collection(db, COLLECTION_NAME), vol);
      await this.appendFirebaseAccessLog(
        this.currentUser,
        "volunteer_added",
        `Added ${vol.name} (${vol.bloodGroup}) in ${vol.area || vol.city}`
      );
      await this.syncFirebasePublicStats();
      return { ...vol, id: docRef.id };
    }

    const allVols = [vol, ...readLocalVolunteers()];
    writeJsonStorage(LOCAL_DATA_KEY, allVols);

    const logs = readLocalLogs();
    logs.unshift({
      uid: this.currentUser.uid,
      directorName: this.currentUser.directorName,
      directorClub: this.currentUser.directorClub,
      email: this.currentUser.email,
      role: this.currentUser.role,
      action: "volunteer_added",
      detail: `Added ${vol.name} (${vol.bloodGroup}) in ${vol.area || vol.city}`,
      timestamp: nowIso
    });
    writeJsonStorage(LOCAL_LOGS_KEY, logs.slice(0, 150));

    this.volunteers = allVols;
    this.publicStats = computeStatsFrom(allVols, readLocalDirectors());
    if (this.isAdmin()) this.accessLogs = logs;
    this.notify();
    return vol;
  }

  async updateVolunteer(id, patch) {
    if (!this.isApprovedMember()) {
      throw new Error("Admin approval is required.");
    }
    const cleanPatch = { ...patch, updatedAt: new Date().toISOString() };
    if (this.mode === "firebase" && this.fb) {
      const { db, fs } = this.fb;
      await fs.updateDoc(fs.doc(db, COLLECTION_NAME, id), cleanPatch);
      await this.syncFirebasePublicStats();
      return;
    }
    const updated = readLocalVolunteers().map((v) =>
      v.id === id ? { ...v, ...cleanPatch } : v
    );
    writeJsonStorage(LOCAL_DATA_KEY, updated);
    this.volunteers = updated;
    this.publicStats = computeStatsFrom(updated, readLocalDirectors());
    this.notify();
  }

  async deleteVolunteer(id) {
    if (!this.isApprovedMember()) {
      throw new Error("Admin approval is required.");
    }
    if (this.mode === "firebase" && this.fb) {
      const { db, fs } = this.fb;
      await fs.deleteDoc(fs.doc(db, COLLECTION_NAME, id));
      await this.syncFirebasePublicStats();
      return;
    }
    const filtered = readLocalVolunteers().filter((v) => v.id !== id);
    writeJsonStorage(LOCAL_DATA_KEY, filtered);
    this.volunteers = filtered;
    this.publicStats = computeStatsFrom(filtered, readLocalDirectors());
    this.notify();
  }

  async importMany(list) {
    if (!this.isApprovedMember()) {
      throw new Error("Admin approval is required to import volunteers.");
    }
    const normalized = list
      .map((item) => normalizeVolunteer(item, this.currentUser))
      .filter((v) => v.name && v.phone && v.bloodGroup);

    if (this.mode === "firebase" && this.fb) {
      const { db, fs } = this.fb;
      for (const item of normalized) {
        await fs.addDoc(fs.collection(db, COLLECTION_NAME), item);
      }
      if (normalized.length > 0) {
        await this.appendFirebaseAccessLog(
          this.currentUser,
          "volunteer_added",
          `Bulk imported ${normalized.length} volunteers via CSV`
        );
        await this.syncFirebasePublicStats();
      }
      return normalized.length;
    }

    const updated = [...normalized, ...readLocalVolunteers()];
    writeJsonStorage(LOCAL_DATA_KEY, updated);
    this.volunteers = updated;
    this.publicStats = computeStatsFrom(updated, readLocalDirectors());
    this.notify();
    return normalized.length;
  }

  restoreDemoData() {
    const seedVols = cloneList(DEMO_VOLUNTEERS);
    const seedDirs = cloneList(DEMO_DIRECTORS);
    const seedLogs = cloneList(DEMO_ACCESS_LOGS);
    writeJsonStorage(LOCAL_DATA_KEY, seedVols);
    writeJsonStorage(LOCAL_DIRECTORS_KEY, seedDirs);
    writeJsonStorage(LOCAL_LOGS_KEY, seedLogs);
    this.publicStats = computeStatsFrom(seedVols, seedDirs);
    this.volunteers = this.isApprovedMember() ? seedVols : [];
    this.directors = this.isAdmin() ? seedDirs : [];
    this.accessLogs = this.isAdmin() ? seedLogs : [];
    this.notify();
  }
}

export const store = new VolunteerStore();

/* ==================== CSV HELPERS ==================== */
export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") i++;
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== "")) rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? "";
    });
    return obj;
  });
}

function csvEscape(val) {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCSV(volunteers) {
  const headerLine = CSV_HEADERS.join(",");
  const lines = volunteers.map((v) =>
    CSV_HEADERS.map((h) => {
      const val = Array.isArray(v[h]) ? v[h].join("; ") : v[h];
      return csvEscape(val);
    }).join(",")
  );
  return [headerLine, ...lines].join("\r\n");
}
