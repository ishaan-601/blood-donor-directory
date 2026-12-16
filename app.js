import {
  fetchNearbyHospitals,
  geocodeLocation,
  getGoogleMapsDirectionsUrl,
  getGoogleMapsSearchUrl,
  getWhatsAppDispatchUrl,
  haversineKm
} from "./geo.js";
import { CSV_HEADERS, parseCSV, store, toCSV } from "./store.js";

const THEME_KEY = "pulsecare_theme_v5";

const COMPATIBILITY_BY_MODE = {
  rbc: {
    "O-": {
      tag: "Universal Red Cell Donor · ~7% of people",
      story:
        "In trauma bays and neonatal ICUs when there isn't a second to wait for cross-matching, O-negative red cells are the lifeline doctors reach for first.",
      donateTo: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
      receiveFrom: ["O-"]
    },
    "O+": {
      tag: "Most Needed Red Cell Group · ~38% of people",
      story:
        "Because more patients carry O-positive blood than any other type, regular O+ donors keep surgery rooms, maternity wards, and emergency banks stocked every day.",
      donateTo: ["O+", "A+", "B+", "AB+"],
      receiveFrom: ["O-", "O+"]
    },
    "A+": {
      tag: "High-Demand Surgical Support · ~34% of people",
      story:
        "A-positive red cells are vital for cancer treatments, cardiac surgeries, and orthopedic care across hospitals nearby.",
      donateTo: ["A+", "AB+"],
      receiveFrom: ["O-", "O+", "A-", "A+"]
    },
    "A-": {
      tag: "Rare Red Cell Match · ~6% of people",
      story:
        "A-negative donors provide safe red cells for all A and AB patients and protect Rh-negative trauma and oncology patients.",
      donateTo: ["A-", "A+", "AB-", "AB+"],
      receiveFrom: ["O-", "A-"]
    },
    "B+": {
      tag: "Critical Community Anchor · ~9% of people",
      story:
        "Especially common across South Asian communities, B-positive donors sustain thalassemia patients and emergency trauma transfusions year-round.",
      donateTo: ["B+", "AB+"],
      receiveFrom: ["O-", "O+", "B-", "B+"]
    },
    "B-": {
      tag: "Rare Lifesaving Match · ~2% of people",
      story:
        "Fewer than 2 in 100 people carry B-negative blood — when a B- patient enters surgery, a single neighborhood volunteer makes all the difference.",
      donateTo: ["B-", "B+", "AB-", "AB+"],
      receiveFrom: ["O-", "B-"]
    },
    "AB+": {
      tag: "Universal Red Cell Recipient · ~3% of people",
      story:
        "AB-positive patients can safely receive red blood cells from any blood group in emergencies, while donating red cells to AB+ patients.",
      donateTo: ["AB+"],
      receiveFrom: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]
    },
    "AB-": {
      tag: "Rare Red Cell Match · <1% of people",
      story:
        "The rarest blood type on earth. AB-negative red cells support fellow AB- and AB+ patients in critical ICU care.",
      donateTo: ["AB-", "AB+"],
      receiveFrom: ["O-", "A-", "B-", "AB-"]
    }
  },
  plasma: {
    "AB+": {
      tag: "Universal Plasma Donor · Liquid Gold",
      story:
        "Plasma compatibility reverses red cells! AB-positive plasma contains zero anti-A or anti-B antibodies and can be safely transfused to ANY patient in burn, trauma, or shock care.",
      donateTo: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
      receiveFrom: ["AB-", "AB+"]
    },
    "AB-": {
      tag: "Universal Plasma Donor · Rarest Type",
      story:
        "AB-negative plasma is universally compatible across all 8 blood groups — making every AB- donor an extraordinary emergency plasma lifeline.",
      donateTo: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
      receiveFrom: ["AB-"]
    },
    "A+": {
      tag: "High-Impact Plasma Donor",
      story:
        "A-positive plasma safely serves both Type A and Type O patients facing liver failure, sepsis, or severe bleeding.",
      donateTo: ["A-", "A+", "O-", "O+"],
      receiveFrom: ["A-", "A+", "AB-", "AB+"]
    },
    "A-": {
      tag: "Type A & O Plasma Lifeline",
      story:
        "A-negative plasma helps stabilize trauma and clotting-factor emergencies for Type A and Type O patients.",
      donateTo: ["A-", "A+", "O-", "O+"],
      receiveFrom: ["A-", "A+", "AB-", "AB+"]
    },
    "B+": {
      tag: "Type B & O Plasma Lifeline",
      story:
        "B-positive plasma supports Type B and Type O patients recovering from major surgery, burns, and coagulation disorders.",
      donateTo: ["B-", "B+", "O-", "O+"],
      receiveFrom: ["B-", "B+", "AB-", "AB+"]
    },
    "B-": {
      tag: "Type B & O Plasma Donor",
      story:
        "B-negative plasma gives critical clotting proteins to Type B and Type O patients in intensive care.",
      donateTo: ["B-", "B+", "O-", "O+"],
      receiveFrom: ["B-", "B+", "AB-", "AB+"]
    },
    "O+": {
      tag: "Universal Plasma Recipient",
      story:
        "Type O patients can receive plasma from any blood group! O-positive donors donate plasma directly to O+ and O- patients.",
      donateTo: ["O-", "O+"],
      receiveFrom: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]
    },
    "O-": {
      tag: "Universal Plasma Recipient",
      story:
        "While O- red cells help everyone, O- plasma is dedicated to fellow Type O patients — and O- patients can safely receive plasma from any donor.",
      donateTo: ["O-", "O+"],
      receiveFrom: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]
    }
  },
  platelets: {
    "O-": {
      tag: "5-Day Lifeline · Trauma & Pediatric Platelets",
      story:
        "Single-donor apheresis platelets (SDP) expire in just 5 days. O-negative platelet donors help prevent life-threatening bleeding in dengue and cancer care.",
      donateTo: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
      receiveFrom: ["O-"]
    },
    "O+": {
      tag: "5-Day Lifeline · High-Demand Dengue & ICU",
      story:
        "O-positive apheresis donors can donate platelets every 7–14 days, rescuing dengue, cardiac surgery, and bone-marrow transplant patients.",
      donateTo: ["O+", "A+", "B+", "AB+"],
      receiveFrom: ["O-", "O+"]
    },
    "A+": {
      tag: "5-Day Lifeline · Oncology & Dengue Support",
      story:
        "A-positive platelets are among the most frequently requested SDP components for chemotherapy and severe dengue recovery.",
      donateTo: ["A+", "AB+"],
      receiveFrom: ["O-", "O+", "A-", "A+"]
    },
    "A-": {
      tag: "5-Day Lifeline · Priority SDP Match",
      story:
        "A-negative platelet donors are vital for Rh-negative oncology and pediatric patients who need exact platelet matches within hours.",
      donateTo: ["A-", "A+", "AB-", "AB+"],
      receiveFrom: ["O-", "A-"]
    },
    "B+": {
      tag: "5-Day Lifeline · Community Dengue Shield",
      story:
        "During seasonal dengue surges, B-positive SDP platelet volunteers save critically ill patients whose platelet counts drop below safe thresholds.",
      donateTo: ["B+", "AB+"],
      receiveFrom: ["O-", "O+", "B-", "B+"]
    },
    "B-": {
      tag: "5-Day Lifeline · Rare SDP Match",
      story:
        "Rare B-negative platelet donors provide crucial clotting support for B- and AB- patients undergoing intensive hematology treatment.",
      donateTo: ["B-", "B+", "AB-", "AB+"],
      receiveFrom: ["O-", "B-"]
    },
    "AB+": {
      tag: "5-Day Lifeline · Dual Plasma + Platelet Hero",
      story:
        "AB-positive apheresis platelets carry minimal antibody risk and can often support multiple blood groups in hospital blood banks.",
      donateTo: ["AB+", "A+", "B+", "O+"],
      receiveFrom: ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]
    },
    "AB-": {
      tag: "5-Day Lifeline · Rare Apheresis Donor",
      story:
        "AB-negative donors provide rare platelets and universal plasma — one apheresis session can stabilize multiple ICU patients.",
      donateTo: ["AB-", "AB+", "A-", "B-"],
      receiveFrom: ["O-", "A-", "B-", "AB-"]
    }
  }
};

const state = {
  volunteers: [],
  directors: [],
  accessLogs: [],
  localPreviewUsers: [],
  publicStats: {
    totalVolunteers: 0,
    availableVolunteers: 0,
    bloodGroupsCovered: 0,
    approvedDirectors: 0,
    activeClubs: 0,
    plateletDonors: 0,
    plasmaDonors: 0
  },
  currentUser: null,
  isApproved: false,
  isAdmin: false,
  syncMode: "local",
  activeView: "auth",
  authTab: "signin",
  compatMode: "rbc",
  compatGroup: "O-",
  locationFilter: null,
  radiusKm: "any",
  componentFilter: "ALL",
  bloodGroup: "ALL",
  keyword: "",
  availableOnly: false,
  sortBy: "nearest",
  selectedVolunteerId: null,
  drawerDispatchType: "Whole Blood",
  drilldownDirectorUid: null,
  adminSearch: "",
  adminStatusFilter: "all",
  adminClubFilter: "",
  adminLogFilter: "all",
  theme: "light"
};

/* ==================== DOM HELPERS ==================== */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(message, variant = "default") {
  const container = $("#toast-container");
  const el = document.createElement("div");
  el.className = `toast ${variant === "error" ? "toast--error" : variant === "teal" ? "toast--teal" : ""}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3600);
}

function formatDateTime(iso) {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getBloodFamily(bloodGroup) {
  const g = String(bloodGroup || "").toUpperCase();
  if (g.startsWith("AB")) return "AB";
  if (g.startsWith("A")) return "A";
  if (g.startsWith("B")) return "B";
  return "O";
}

function renderBloodCompatibility(group = state.compatGroup, mode = state.compatMode) {
  state.compatGroup = group || "O-";
  state.compatMode = ["rbc", "plasma", "platelets"].includes(mode) ? mode : "rbc";

  const modeMap = COMPATIBILITY_BY_MODE[state.compatMode] || COMPATIBILITY_BY_MODE.rbc;
  const data = modeMap[state.compatGroup] || modeMap["O-"];

  $$("#compat-mode-tabs .compat-mode-tab").forEach((btn) =>
    btn.classList.toggle("is-active", btn.dataset.compatMode === state.compatMode)
  );
  $$("#compat-pills .compat-pill").forEach((btn) =>
    btn.classList.toggle("is-active", btn.dataset.compat === state.compatGroup)
  );

  const badge = $("#compat-drop-badge");
  if (badge) badge.setAttribute("data-mode", state.compatMode);

  const typeEl = $("#compat-type");
  if (!typeEl) return;
  typeEl.textContent = state.compatGroup;
  $("#compat-tag").textContent = data.tag;
  $("#compat-story").textContent = data.story;
  $("#compat-donate-to").innerHTML = data.donateTo
    .map((g) => `<span class="compat-chip">${escapeHtml(g)}</span>`)
    .join("");
  $("#compat-receive-from").innerHTML = data.receiveFrom
    .map((g) => `<span class="compat-chip">${escapeHtml(g)}</span>`)
    .join("");
}

function renderComponentPills(types = []) {
  const list = Array.isArray(types) && types.length ? types : ["Whole Blood"];
  return list
    .map((t) => {
      const cls =
        t === "Plasma"
          ? "comp-pill--plasma"
          : t === "Platelets"
          ? "comp-pill--platelets"
          : "comp-pill--blood";
      return `<span class="comp-pill ${cls}">${escapeHtml(t)}</span>`;
    })
    .join("");
}

function getEligibilityInfo(lastDonated) {
  if (!lastDonated) return { eligible: true, label: "Eligible to Donate" };
  const last = new Date(lastDonated);
  if (Number.isNaN(last.getTime())) return { eligible: true, label: "Eligible to Donate" };
  const days = Math.floor((Date.now() - last.getTime()) / (1000 * 60 * 60 * 24));
  if (days >= 90) {
    return { eligible: true, label: `Eligible (${days}d since last)` };
  }
  const wait = Math.max(1, 90 - days);
  return { eligible: false, label: `Resting (${wait}d left of 90d)` };
}

function getStatusMeta(status) {
  if (status === "emergency_only") {
    return { label: "Emergency Only", cls: "status-pill--emergency" };
  }
  if (status === "unavailable") {
    return { label: "Unavailable", cls: "status-pill--unavailable" };
  }
  return { label: "Available Now", cls: "status-pill--available" };
}

function getDirectorStatusMeta(status) {
  if (status === "approved") return { label: "Approved", cls: "status-pill--available" };
  if (status === "revoked") return { label: "Revoked", cls: "status-pill--unavailable" };
  return { label: "Pending", cls: "status-pill--emergency" };
}

function getLogActionMeta(action) {
  switch (action) {
    case "access_approved":
      return { label: "Access Approved", cls: "status-pill--available" };
    case "access_revoked":
      return { label: "Access Revoked", cls: "status-pill--unavailable" };
    case "access_requested":
      return { label: "Access Requested", cls: "status-pill--emergency" };
    case "volunteer_added":
      return { label: "Volunteer Added", cls: "status-pill--available" };
    default:
      return { label: "Portal Visit", cls: "status-pill--available" };
  }
}

function telHref(phone) {
  const cleaned = String(phone || "").replace(/[^\d+]/g, "");
  return `tel:${cleaned}`;
}

function waDirectHref(volunteer) {
  const digits = String(volunteer.altPhone || volunteer.phone || "").replace(/\D/g, "");
  const msg = `Hi ${volunteer.name}, reaching out from the PulseCare Blood Donation Network regarding an urgent ${volunteer.bloodGroup} requirement.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

/* ==================== THEME & ROLE-GATED ROUTING ==================== */
function applyTheme(theme) {
  state.theme = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", state.theme);
  localStorage.setItem(THEME_KEY, state.theme);
  const icon = $("#theme-icon");
  if (icon) icon.textContent = state.theme === "dark" ? "☀" : "☾";
}

function canAccessView(viewName) {
  if (viewName === "auth" || viewName === "setup") return true;
  if (viewName === "directory" || viewName === "submit") return state.isApproved;
  if (viewName === "admin") return state.isAdmin;
  return false;
}

function switchView(viewName, { updateHash = true, silent = false } = {}) {
  let target = ["auth", "directory", "submit", "admin", "setup"].includes(viewName)
    ? viewName
    : "auth";

  if (!canAccessView(target)) {
    if (!silent) {
      if (target === "admin") {
        showToast("Admin access required.", "error");
      } else {
        showToast("Sign in with an Admin-approved director account to unlock this section.", "error");
      }
    }
    target = state.isApproved ? "directory" : "auth";
  }

  state.activeView = target;

  $$(".view-section").forEach((sec) => {
    const isMatch = sec.id === `view-${target}`;
    sec.hidden = !isMatch;
    sec.classList.toggle("is-active", isMatch);
  });

  $$(".nav-pill[data-nav]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.nav === target);
  });

  if (updateHash) {
    const targetHash = `#${target}`;
    if (window.location.hash !== targetHash) {
      history.replaceState(null, "", targetHash);
    }
  }
}

function syncRouteFromHash() {
  const h = window.location.hash.replace("#", "").trim();
  if (["auth", "directory", "submit", "admin", "setup"].includes(h)) {
    switchView(h, { updateHash: false, silent: true });
  } else {
    switchView(state.isApproved ? "directory" : "auth", { updateHash: false, silent: true });
  }
}

/* ==================== HEADER & ACCESS VIEW RENDERING ==================== */
function renderHeaderAndRoleBar() {
  const user = state.currentUser;
  const navDir = $('.nav-pill[data-nav="directory"]');
  const navSub = $('.nav-pill[data-nav="submit"]');
  const navAdm = $('.nav-pill[data-nav="admin"]');
  const copyBtn = $("#copy-form-link-btn");
  const userChip = $("#header-user-chip");
  const authBtn = $("#header-auth-btn");

  if (navDir) navDir.hidden = !state.isApproved;
  if (navSub) navSub.hidden = !state.isApproved;
  if (navAdm) navAdm.hidden = !state.isAdmin;
  if (copyBtn) copyBtn.hidden = !state.isApproved;

  const pendingCount = state.isAdmin
    ? state.directors.filter((d) => d.status === "pending").length
    : 0;
  const pendingBadge = $("#admin-pending-badge");
  if (pendingBadge) {
    pendingBadge.hidden = pendingCount === 0;
    pendingBadge.textContent = String(pendingCount);
  }

  if (user) {
    userChip.hidden = false;
    $("#header-user-name").textContent = user.directorName || user.email || "Member";
    $("#header-user-role").textContent =
      user.status !== "approved"
        ? user.status === "needs_profile"
          ? "Incomplete"
          : user.status
        : user.role === "admin"
        ? "Admin"
        : "Director";
    authBtn.textContent = "Sign Out";
  } else {
    userChip.hidden = true;
    authBtn.textContent = "Sign In";
  }

  // Sync badge
  const isLive = state.syncMode === "firebase";
  $("#sync-badge").classList.toggle("is-live", isLive);
  $("#sync-badge-text").textContent = isLive ? "Firebase Live" : "Local Mode";
  const pill = $("#firebase-status-pill");
  if (pill) {
    pill.textContent = isLive ? "Connected: Firebase Firestore Live" : "Not Connected (Local Mode)";
  }
  const discBtn = $("#fb-disconnect-btn");
  if (discBtn) discBtn.hidden = !isLive;

  // Local Mode Role Preview Bar
  const localBar = $("#local-role-bar");
  const roleSelect = $("#local-role-select");
  if (state.syncMode === "local") {
    localBar.hidden = false;
    const options = [
      `<option value="guest">Public Visitor (Signed Out)</option>`,
      ...state.localPreviewUsers.map((d) => {
        const tag =
          d.status !== "approved"
            ? d.status.toUpperCase()
            : d.role === "admin"
            ? "ADMIN"
            : "APPROVED DIRECTOR";
        return `<option value="${escapeHtml(d.uid)}">${tag}: ${escapeHtml(d.directorName)} (${escapeHtml(d.directorClub)})</option>`;
      })
    ];
    roleSelect.innerHTML = options.join("");
    roleSelect.value = user ? user.uid : "guest";
  } else {
    localBar.hidden = true;
  }

  // CSV Lock state in Import & Sync
  const csvLockNote = $("#csv-lock-note");
  const csvGroup = $("#csv-controls-group");
  if (csvLockNote && csvGroup) {
    csvLockNote.hidden = state.isApproved;
    csvGroup.querySelectorAll("button, input").forEach((el) => {
      if (el.id !== "reset-demo-btn") {
        el.disabled = !state.isApproved;
      }
    });
    const fileLabel = csvGroup.querySelector(".file-btn");
    if (fileLabel) {
      fileLabel.style.opacity = state.isApproved ? "1" : "0.5";
      fileLabel.style.pointerEvents = state.isApproved ? "auto" : "none";
    }
  }
}

function renderAuthView() {
  // Public non-personal stats (always visible, zero PII)
  $("#pub-stat-volunteers").textContent = String(state.publicStats.totalVolunteers ?? 0);
  $("#pub-stat-available").textContent = String(state.publicStats.availableVolunteers ?? 0);
  $("#pub-stat-groups").textContent = `${state.publicStats.bloodGroupsCovered ?? 0}/8`;
  $("#pub-stat-clubs").textContent = String(state.publicStats.activeClubs ?? 0);
  const compStat = $("#pub-stat-components");
  if (compStat) {
    compStat.textContent = `${state.publicStats.plateletDonors ?? 0} Platelets · ${state.publicStats.plasmaDonors ?? 0} Plasma`;
  }

  const signedOutGrid = $("#auth-signedout-grid");
  const needsProfileCard = $("#auth-needs-profile-card");
  const pendingCard = $("#auth-pending-card");
  const revokedCard = $("#auth-revoked-card");
  const approvedCard = $("#auth-approved-card");

  signedOutGrid.hidden = true;
  needsProfileCard.hidden = true;
  pendingCard.hidden = true;
  revokedCard.hidden = true;
  approvedCard.hidden = true;

  const u = state.currentUser;
  if (!u) {
    signedOutGrid.hidden = false;
    return;
  }

  if (u.status === "needs_profile") {
    needsProfileCard.hidden = false;
    $("#needs-profile-email").textContent = u.email || "Google Account";
    if (!$("#cp-name").value && u.directorName) {
      $("#cp-name").value = u.directorName;
    }
    return;
  }

  if (u.status === "pending") {
    pendingCard.hidden = false;
    $("#pending-name").textContent = u.directorName || "—";
    $("#pending-club").textContent = u.directorClub || "—";
    $("#pending-email").textContent = u.email || "—";
    $("#pending-date").textContent = formatDateTime(u.requestedAt);
    return;
  }

  if (u.status === "revoked") {
    revokedCard.hidden = false;
    $("#revoked-name").textContent = u.directorName || "—";
    $("#revoked-club").textContent = u.directorClub || "—";
    return;
  }

  if (state.isApproved) {
    approvedCard.hidden = false;
    $("#approved-role-pill").textContent = state.isAdmin ? "Portal Admin" : "Approved Director";
    $("#approved-name").textContent = u.directorName || "Director";
    $("#approved-club").textContent = u.directorClub || "PulseCare Chapter";
    $("#approved-admin-cta").hidden = !state.isAdmin;
  }
}

function setAuthTab(tab) {
  state.authTab = tab === "request" ? "request" : "signin";
  $("#tab-signin-btn").classList.toggle("is-active", state.authTab === "signin");
  $("#tab-request-btn").classList.toggle("is-active", state.authTab === "request");
  $("#email-signin-form").hidden = state.authTab !== "signin";
  $("#request-access-form").hidden = state.authTab !== "request";
}

/* ==================== FILTERING & DIRECTORY RENDERING ==================== */
function getFilteredVolunteers() {
  let list = state.volunteers.map((v) => {
    let distanceKm = null;
    if (state.locationFilter && Number.isFinite(v.lat) && Number.isFinite(v.lng)) {
      distanceKm = haversineKm(state.locationFilter.lat, state.locationFilter.lng, v.lat, v.lng);
    }
    return { ...v, distanceKm };
  });

  if (state.componentFilter !== "ALL") {
    list = list.filter(
      (v) => Array.isArray(v.donationTypes) && v.donationTypes.includes(state.componentFilter)
    );
  }

  if (state.bloodGroup !== "ALL") {
    list = list.filter((v) => v.bloodGroup === state.bloodGroup);
  }

  if (state.availableOnly) {
    list = list.filter((v) => v.status === "available" || v.status === "emergency_only");
  }

  if (state.keyword.trim()) {
    const kw = state.keyword.trim().toLowerCase();
    list = list.filter((v) => {
      const hay = [
        v.name,
        v.phone,
        v.street,
        v.area,
        v.city,
        v.pincode,
        v.landmark,
        v.directorName,
        v.directorClub,
        v.bloodGroup
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(kw);
    });
  }

  if (state.locationFilter && state.radiusKm !== "any") {
    const maxKm = Number(state.radiusKm);
    list = list.filter((v) => v.distanceKm !== null && v.distanceKm <= maxKm);
  }

  if (state.sortBy === "nearest" && state.locationFilter) {
    list.sort((a, b) => {
      if (a.distanceKm === null && b.distanceKm === null) return 0;
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });
  } else if (state.sortBy === "name") {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  return list;
}

function updateDirectoryMetrics() {
  const total = state.volunteers.length;
  const avail = state.volunteers.filter((v) => v.status === "available").length;
  const groups = new Set(state.volunteers.map((v) => v.bloodGroup).filter(Boolean)).size;
  const directors = new Set(state.volunteers.map((v) => v.directorName).filter(Boolean)).size;

  $("#metric-total").textContent = String(total);
  $("#metric-available").textContent = String(avail);
  $("#metric-groups").textContent = `${groups}/8`;
  $("#metric-directors").textContent = String(directors);
}

function renderDirectory() {
  const grid = $("#volunteer-grid");
  const empty = $("#directory-empty");

  if (!state.isApproved) {
    grid.innerHTML = "";
    empty.hidden = true;
    return;
  }

  updateDirectoryMetrics();

  const banner = $("#active-location-banner");
  if (state.locationFilter) {
    banner.hidden = false;
    $("#active-location-label").textContent = state.locationFilter.label;
    $("#active-location-meta").textContent = `${state.locationFilter.lat.toFixed(3)}, ${state.locationFilter.lng.toFixed(3)}`;
  } else {
    banner.hidden = true;
  }

  const list = getFilteredVolunteers();
  const hasFilters =
    Boolean(state.locationFilter) ||
    state.componentFilter !== "ALL" ||
    state.bloodGroup !== "ALL" ||
    Boolean(state.keyword.trim()) ||
    state.availableOnly;

  $("#reset-filters-btn").hidden = !hasFilters;
  $("#results-count").textContent = state.locationFilter
    ? `Showing ${list.length} volunteer${list.length === 1 ? "" : "s"} near ${state.locationFilter.label}`
    : `Showing ${list.length} of ${state.volunteers.length} volunteers`;

  if (list.length === 0) {
    grid.innerHTML = "";
    empty.hidden = false;
    return;
  }

  empty.hidden = true;
  grid.innerHTML = list
    .map((v) => {
      const st = getStatusMeta(v.status);
      const areaCity = [v.area, v.city].filter(Boolean).join(", ");
      const fullAddr = [v.street, v.area, v.city, v.pincode].filter(Boolean).join(", ");
      const distBadge =
        v.distanceKm !== null
          ? `<span class="distance-badge">${v.distanceKm.toFixed(1)} km away</span>`
          : "";
      const directorText = v.directorName
        ? `Added by ${escapeHtml(v.directorName)}${v.directorClub ? ` · ${escapeHtml(v.directorClub)}` : ""}`
        : "Community Volunteer";
      const isUniversal = v.bloodGroup === "O-";

      return `
        <article class="volunteer-card" data-volunteer-id="${escapeHtml(v.id)}" tabindex="0" role="button" aria-label="View details and hospitals nearby for ${escapeHtml(v.name)}">
          <div>
            <div class="card-top">
              <div class="card-identity">
                <h3 class="card-name">${escapeHtml(v.name)}</h3>
                <p class="card-area">${escapeHtml(areaCity || "Address on file")}</p>
              </div>
              <span class="blood-badge" data-blood-universal="${isUniversal}">${escapeHtml(v.bloodGroup)}</span>
            </div>

            <div class="card-meta-row" style="margin-top: 0.65rem;">
              <span class="status-pill ${st.cls}">${st.label}</span>
              ${distBadge}
            </div>
          </div>

          <div>
            <div class="card-actions" style="margin-top: 0.7rem;">
              <a
                href="${telHref(v.phone)}"
                class="btn btn-primary btn-sm call-btn"
                data-stop-card="true"
                aria-label="Call ${escapeHtml(v.name)} at ${escapeHtml(v.phone)}"
              >
                Call ${escapeHtml(v.phone)}
              </a>
              <button
                type="button"
                class="btn btn-outline btn-sm details-btn"
                data-open-id="${escapeHtml(v.id)}"
              >
                Hospitals Nearby
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

/* ==================== ADMIN CONSOLE RENDERING ==================== */
function renderAdminConsole() {
  if (!state.isAdmin) return;

  const directors = state.directors;
  const pending = directors.filter((d) => d.status === "pending");
  const approved = directors.filter((d) => d.status === "approved");
  const clubNames = new Set(approved.map((d) => d.directorClub).filter(Boolean));
  const totalVisits = directors.reduce((sum, d) => sum + (Number(d.portalVisits) || 0), 0);

  $("#admin-kpi-pending").textContent = String(pending.length);
  $("#admin-kpi-approved").textContent = String(approved.length);
  $("#admin-kpi-clubs").textContent = String(clubNames.size);
  $("#admin-kpi-visits").textContent = String(totalVisits);

  // 1. Pending Requests Queue
  const pendingContainer = $("#admin-pending-list");
  if (pending.length === 0) {
    pendingContainer.innerHTML = `<p class="muted">No pending director access requests right now.</p>`;
  } else {
    pendingContainer.innerHTML = pending
      .map(
        (d) => `
      <div class="pending-card">
        <div>
          <div class="pending-card-top">
            <div>
              <h3>${escapeHtml(d.directorName)}</h3>
              <p class="muted">${escapeHtml(d.directorClub)}</p>
            </div>
            <span class="status-pill status-pill--emergency">Pending</span>
          </div>
          <p class="mono-cell" style="margin-top:0.5rem;">${escapeHtml(d.email)}</p>
          ${d.requestNote ? `<p class="card-address" style="margin-top:0.4rem;">${escapeHtml(d.requestNote)}</p>` : ""}
          <p class="muted" style="font-size:0.75rem;margin-top:0.35rem;">Requested: ${escapeHtml(formatDateTime(d.requestedAt))}</p>
        </div>
        <div class="pending-actions">
          <button type="button" class="btn btn-teal btn-sm" data-admin-approve="${escapeHtml(d.uid)}">Approve Access</button>
          <button type="button" class="btn btn-outline btn-sm danger-text" data-admin-revoke="${escapeHtml(d.uid)}">Decline / Revoke</button>
        </div>
      </div>
    `
      )
      .join("");
  }

  // 2. Per-Club Totals
  const clubMap = new Map();
  for (const d of directors) {
    const club = d.directorClub || "Unassigned Club";
    if (!clubMap.has(club)) {
      clubMap.set(club, { club, approvedCount: 0, visits: 0, volunteersCount: 0 });
    }
    const entry = clubMap.get(club);
    if (d.status === "approved") entry.approvedCount += 1;
    entry.visits += Number(d.portalVisits) || 0;
  }

  for (const v of state.volunteers) {
    const club = v.directorClub || "Unassigned Club";
    if (!clubMap.has(club)) {
      clubMap.set(club, { club, approvedCount: 0, visits: 0, volunteersCount: 0 });
    }
    clubMap.get(club).volunteersCount += 1;
  }

  const clubs = Array.from(clubMap.values()).sort((a, b) => b.volunteersCount - a.volunteersCount || b.visits - a.visits);
  $("#admin-clear-club-filter").hidden = !state.adminClubFilter;

  $("#admin-club-totals-body").innerHTML = clubs
    .map(
      (c) => `
      <tr class="club-row-clickable ${state.adminClubFilter === c.club ? "is-selected" : ""}" data-club-filter="${escapeHtml(c.club)}">
        <td><strong>${escapeHtml(c.club)}</strong></td>
        <td class="mono-cell">${c.approvedCount}</td>
        <td class="mono-cell">${c.visits}</td>
        <td class="mono-cell"><strong>${c.volunteersCount}</strong></td>
      </tr>
    `
    )
    .join("");

  // 3. Director & Club Tracker Table
  const searchKw = state.adminSearch.trim().toLowerCase();
  const filteredDirs = directors.filter((d) => {
    if (state.adminStatusFilter !== "all" && d.status !== state.adminStatusFilter) return false;
    if (state.adminClubFilter && (d.directorClub || "Unassigned Club") !== state.adminClubFilter) return false;
    if (searchKw) {
      const hay = `${d.directorName} ${d.directorClub} ${d.email}`.toLowerCase();
      if (!hay.includes(searchKw)) return false;
    }
    return true;
  });

  const trackerBody = $("#admin-director-tracker-body");
  if (filteredDirs.length === 0) {
    trackerBody.innerHTML = `<tr><td colspan="7" class="muted">No directors match the current filters.</td></tr>`;
  } else {
    trackerBody.innerHTML = filteredDirs
      .map((d) => {
        const st = getDirectorStatusMeta(d.status);
        const vols = store.getVolunteersByDirector(d);
        const isSelf = state.currentUser && d.uid === state.currentUser.uid;
        let actionBtns = "";
        if (isSelf) {
          actionBtns = `<span class="mono-tag">Current Admin</span>`;
        } else if (d.status === "approved") {
          actionBtns = `<button type="button" class="btn btn-outline btn-sm danger-text" data-admin-revoke="${escapeHtml(d.uid)}">Revoke</button>`;
        } else if (d.status === "pending") {
          actionBtns = `
            <button type="button" class="btn btn-teal btn-sm" data-admin-approve="${escapeHtml(d.uid)}">Approve</button>
            <button type="button" class="btn btn-ghost btn-sm danger-text" data-admin-revoke="${escapeHtml(d.uid)}">Decline</button>
          `;
        } else {
          actionBtns = `<button type="button" class="btn btn-outline btn-sm" data-admin-approve="${escapeHtml(d.uid)}">Restore</button>`;
        }

        return `
          <tr>
            <td>
              <div><strong>${escapeHtml(d.directorName)}</strong>${d.role === "admin" ? ' <span class="mono-tag">Admin</span>' : ""}</div>
              <div class="muted" style="font-size:0.76rem;">${escapeHtml(d.email)}</div>
            </td>
            <td>${escapeHtml(d.directorClub)}</td>
            <td><span class="status-pill ${st.cls}">${st.label}</span></td>
            <td class="mono-cell">${escapeHtml(formatDateTime(d.lastAccessedAt))}</td>
            <td class="mono-cell">${Number(d.portalVisits) || 0}</td>
            <td>
              <button
                type="button"
                class="drilldown-link-btn"
                data-drilldown-uid="${escapeHtml(d.uid)}"
                title="View volunteers added by ${escapeHtml(d.directorName)}"
              >
                ${vols.length} volunteer${vols.length === 1 ? "" : "s"} ↗
              </button>
            </td>
            <td>${actionBtns}</td>
          </tr>
        `;
      })
      .join("");
  }

  // 4. Access Log
  const logFilter = state.adminLogFilter;
  const filteredLogs = state.accessLogs.filter((l) => logFilter === "all" || l.action === logFilter);
  const logBody = $("#admin-access-log-body");

  if (filteredLogs.length === 0) {
    logBody.innerHTML = `<tr><td colspan="4" class="muted">No access events recorded for this filter.</td></tr>`;
  } else {
    logBody.innerHTML = filteredLogs
      .slice(0, 60)
      .map((l) => {
        const meta = getLogActionMeta(l.action);
        return `
          <tr>
            <td class="mono-cell">${escapeHtml(formatDateTime(l.timestamp))}</td>
            <td>
              <div><strong>${escapeHtml(l.directorName || l.email || "User")}</strong></div>
              <div class="muted" style="font-size:0.76rem;">${escapeHtml(l.directorClub || "")}</div>
            </td>
            <td><span class="status-pill ${meta.cls}">${meta.label}</span></td>
            <td>${escapeHtml(l.detail || "—")}</td>
          </tr>
        `;
      })
      .join("");
  }
}

/* ==================== DIRECTOR VOLUNTEER DRILL-DOWN MODAL ==================== */
function openDirectorDrilldown(uid) {
  const director = state.directors.find((d) => d.uid === uid);
  if (!director) return;

  state.drilldownDirectorUid = uid;
  const vols = store.getVolunteersByDirector(director);

  $("#drilldown-title").textContent = `${director.directorName} — ${vols.length} Volunteer${vols.length === 1 ? "" : "s"} Added`;
  $("#drilldown-sub").textContent = `${director.directorClub} · ${director.email}`;

  const body = $("#drilldown-body");
  if (vols.length === 0) {
    body.innerHTML = `<p class="muted">This director has not added any volunteers yet.</p>`;
  } else {
    body.innerHTML = vols
      .map((v) => {
        const st = getStatusMeta(v.status);
        const isUniversal = v.bloodGroup === "O-";
        return `
          <div class="drilldown-vol-item">
            <div class="drilldown-vol-info">
              <span class="blood-badge" data-blood-universal="${isUniversal}">${escapeHtml(v.bloodGroup)}</span>
              <div>
                <div><strong>${escapeHtml(v.name)}</strong> <span class="status-pill ${st.cls}">${st.label}</span></div>
                <div class="muted" style="font-size:0.82rem;">${escapeHtml([v.area, v.city].filter(Boolean).join(", "))} · ${escapeHtml(v.phone)}</div>
              </div>
            </div>
            <div class="drilldown-vol-actions">
              <a href="${telHref(v.phone)}" class="btn btn-primary btn-sm">Call</a>
              <button type="button" class="btn btn-outline btn-sm" data-jump-volunteer="${escapeHtml(v.id)}">Open Details &amp; Hospitals Nearby</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  $("#drilldown-backdrop").classList.add("is-open");
  $("#drilldown-backdrop").setAttribute("aria-hidden", "false");
  $("#drilldown-modal").classList.add("is-open");
  $("#drilldown-modal").setAttribute("aria-hidden", "false");
}

function closeDirectorDrilldown() {
  state.drilldownDirectorUid = null;
  $("#drilldown-backdrop").classList.remove("is-open");
  $("#drilldown-backdrop").setAttribute("aria-hidden", "true");
  $("#drilldown-modal").classList.remove("is-open");
  $("#drilldown-modal").setAttribute("aria-hidden", "true");
}

/* ==================== VOLUNTEER SLIDE-OVER DRAWER ==================== */
async function loadDrawerHospitals(volunteer, { forceRefresh = false } = {}) {
  const loadingEl = $("#hospitals-loading");
  const noCoordsEl = $("#hospitals-no-coords");
  const listEl = $("#hospitals-list");
  const metaEl = $("#hospitals-meta");
  const gmapsLink = $("#open-gmaps-hospitals-link");

  listEl.innerHTML = "";

  if (!Number.isFinite(Number(volunteer.lat)) || !Number.isFinite(Number(volunteer.lng))) {
    loadingEl.hidden = true;
    noCoordsEl.hidden = false;
    metaEl.textContent = "Address coordinates needed to find hospitals nearby";
    gmapsLink.href = `https://www.google.com/maps/search/hospitals+near+${encodeURIComponent(
      [volunteer.area, volunteer.city].filter(Boolean).join(" ")
    )}`;
    return;
  }

  const lat = Number(volunteer.lat);
  const lng = Number(volunteer.lng);
  noCoordsEl.hidden = true;
  loadingEl.hidden = false;
  metaEl.textContent = "Searching hospitals nearby...";
  gmapsLink.href = getGoogleMapsSearchUrl(lat, lng);

  const result = await fetchNearbyHospitals(lat, lng, 5, { forceRefresh });
  if (state.selectedVolunteerId !== volunteer.id) return;

  loadingEl.hidden = true;
  const hospitals = result.hospitals || [];
  metaEl.textContent = `${hospitals.length} hospital${hospitals.length === 1 ? "" : "s"} nearby · ${result.source}`;

  if (hospitals.length === 0) {
    listEl.innerHTML = `
      <div class="hospital-item">
        <div class="hospital-name">No mapped hospitals nearby found</div>
        <div class="hospital-addr">Use Google Maps above to check newly opened clinics around ${escapeHtml(volunteer.area || volunteer.city)}.</div>
      </div>
    `;
    return;
  }

  listEl.innerHTML = hospitals
    .map((h) => {
      const tags = [];
      if (h.emergency) tags.push(`<span class="hosp-tag">24/7 Emergency</span>`);
      if (h.bloodBank) tags.push(`<span class="hosp-tag">Blood Bank</span>`);
      const dirUrl = getGoogleMapsDirectionsUrl(lat, lng, h.lat, h.lng);
      const waUrl = getWhatsAppDispatchUrl(volunteer, h, state.drawerDispatchType);
      const phoneBtn = h.phone
        ? `<a href="${telHref(h.phone)}" class="btn btn-outline btn-sm">Call Hospital</a>`
        : "";

      return `
        <div class="hospital-item">
          <div class="hospital-top">
            <div class="hospital-name">${escapeHtml(h.name)}</div>
            <span class="hospital-dist">${h.distanceKm.toFixed(2)} km</span>
          </div>
          ${tags.length ? `<div class="hospital-tags">${tags.join("")}</div>` : ""}
          <div class="hospital-addr">${escapeHtml(h.address)}</div>
          <div class="hospital-actions">
            <a href="${dirUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Directions ↗</a>
            <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-teal btn-sm">Send to Donor</a>
            ${phoneBtn}
          </div>
        </div>
      `;
    })
    .join("");
}

function openVolunteerDrawer(id) {
  if (!state.isApproved) return;
  const v = state.volunteers.find((item) => item.id === id);
  if (!v) return;

  state.selectedVolunteerId = id;
  const badgeEl = $("#drawer-blood-badge");
  badgeEl.textContent = v.bloodGroup || "—";
  badgeEl.setAttribute("data-blood-universal", String(v.bloodGroup === "O-"));
  $("#drawer-volunteer-name").textContent = v.name;
  $("#drawer-volunteer-sub").textContent = [v.area, v.city, v.pincode].filter(Boolean).join(" · ");

  $("#drawer-call-link").href = telHref(v.phone);
  $("#drawer-phone-display").textContent = v.phone;
  $("#drawer-wa-link").href = waDirectHref(v);
  $("#drawer-status-select").value = v.status || "available";
  const defaultDispatch =
    state.componentFilter !== "ALL"
      ? state.componentFilter
      : Array.isArray(v.donationTypes) && v.donationTypes.length > 0
      ? v.donationTypes[0]
      : "Whole Blood";
  state.drawerDispatchType = defaultDispatch;
  const dispatchSelect = $("#drawer-dispatch-type");
  if (dispatchSelect) dispatchSelect.value = defaultDispatch;

  const elig = getEligibilityInfo(v.lastDonated);
  const eligEl = $("#drawer-eligibility-badge");
  eligEl.textContent = elig.label;
  eligEl.classList.toggle("is-resting", !elig.eligible);

  const fullAddress = [v.street, v.area, v.city, v.pincode].filter(Boolean).join(", ");
  const donationTypesText =
    Array.isArray(v.donationTypes) && v.donationTypes.length
      ? v.donationTypes.join(" · ")
      : "Whole Blood";
  const details = [
    { label: "Donation Types", value: donationTypesText, span2: true },
    { label: "Full Address", value: fullAddress || "—", span2: true },
    { label: "Nearest Landmark", value: v.landmark || "—" },
    { label: "Alternate / WhatsApp", value: v.altPhone || v.phone || "—" },
    { label: "Last Donated", value: v.lastDonated || "Not recorded" },
    { label: "Age", value: v.age ? `${v.age} yrs` : "—" },
    { label: "Medical / Dispatch Notes", value: v.notes || "No additional notes", span2: true }
  ];

  $("#drawer-details-list").innerHTML = details
    .map(
      (d) => `
      <div class="detail-item ${d.span2 ? "span-2" : ""}">
        <dt>${escapeHtml(d.label)}</dt>
        <dd>${escapeHtml(d.value)}</dd>
      </div>
    `
    )
    .join("");

  const dirCredit = v.directorName
    ? `Added by ${v.directorName}${v.directorClub ? ` (${v.directorClub})` : ""}`
    : "Community Volunteer";
  $("#drawer-director-credit").textContent = dirCredit;

  $("#drawer-backdrop").classList.add("is-open");
  $("#drawer-backdrop").setAttribute("aria-hidden", "false");
  $("#volunteer-drawer").classList.add("is-open");
  $("#volunteer-drawer").setAttribute("aria-hidden", "false");

  loadDrawerHospitals(v);
}

function closeVolunteerDrawer() {
  state.selectedVolunteerId = null;
  $("#drawer-backdrop").classList.remove("is-open");
  $("#drawer-backdrop").setAttribute("aria-hidden", "true");
  $("#volunteer-drawer").classList.remove("is-open");
  $("#volunteer-drawer").setAttribute("aria-hidden", "true");
}

/* ==================== LOCATION SEARCH & GEOLOCATION ==================== */
async function handleLocationSearch(e) {
  if (e) e.preventDefault();
  const query = $("#location-search-input").value.trim();
  if (!query) {
    state.locationFilter = null;
    renderDirectory();
    return;
  }

  const btn = $("#location-search-btn");
  const prevText = btn.textContent;
  btn.textContent = "Searching...";
  btn.disabled = true;

  try {
    const loc = await geocodeLocation(query, state.volunteers);
    if (!loc) {
      showToast(`Could not locate "${query}". Try adding city or pincode.`, "error");
      return;
    }
    state.locationFilter = loc;
    state.sortBy = "nearest";
    $("#sort-select").value = "nearest";
    renderDirectory();
  } finally {
    btn.textContent = prevText;
    btn.disabled = false;
  }
}

function requestGpsCoordinates() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation not supported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}

/* ==================== DIRECTOR FORM ==================== */
function prefillDirectorFormFields() {
  if (!state.currentUser) return;
  if (!$("#f-director").value && state.currentUser.directorName) {
    $("#f-director").value = state.currentUser.directorName;
  }
  if (!$("#f-club").value && state.currentUser.directorClub) {
    $("#f-club").value = state.currentUser.directorClub;
  }
  if (!$("#f-director-phone").value && state.currentUser.directorPhone) {
    $("#f-director-phone").value = state.currentUser.directorPhone;
  }
}

async function handleVerifyFormAddress() {
  const street = $("#f-street").value.trim();
  const area = $("#f-area").value.trim();
  const city = $("#f-city").value.trim();
  const pincode = $("#f-pincode").value.trim();
  const query = [street, area, city, pincode].filter(Boolean).join(", ") || [area, city, pincode].filter(Boolean).join(", ");

  if (!query) {
    showToast("Enter at least Area and City before verifying address.", "error");
    return null;
  }

  const statusEl = $("#geo-status-text");
  statusEl.textContent = "Looking up address coordinates...";
  statusEl.classList.remove("is-ok");

  let loc = await geocodeLocation(query, state.volunteers);
  if (!loc) {
    const fallbackQuery = [area, city, pincode].filter(Boolean).join(", ");
    if (fallbackQuery) loc = await geocodeLocation(fallbackQuery, state.volunteers);
  }

  if (loc) {
    $("#f-lat").value = loc.lat.toFixed(6);
    $("#f-lng").value = loc.lng.toFixed(6);
    statusEl.textContent = `Pinned: ${loc.label} (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)})`;
    statusEl.classList.add("is-ok");
    return loc;
  }

  statusEl.textContent = "Could not pin automatically — check area/city or use GPS.";
  return null;
}

async function handleVolunteerFormSubmit(e) {
  e.preventDefault();
  if (!state.isApproved) {
    showToast("Admin approval required before adding volunteers.", "error");
    return;
  }

  const form = e.currentTarget;
  if (!form.reportValidity()) return;

  const submitBtn = $("#form-submit-btn");
  submitBtn.disabled = true;
  submitBtn.textContent = "Saving Volunteer...";

  try {
    let lat = $("#f-lat").value ? Number($("#f-lat").value) : null;
    let lng = $("#f-lng").value ? Number($("#f-lng").value) : null;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const pinned = await handleVerifyFormAddress();
      if (pinned) {
        lat = pinned.lat;
        lng = pinned.lng;
      }
    }

    const payload = {
      name: $("#f-name").value.trim(),
      bloodGroup: $("#f-blood").value,
      donationTypes: ["Whole Blood"],
      age: $("#f-age").value,
      callWindow: "Any time",
      phone: $("#f-phone").value.trim(),
      altPhone: $("#f-alt-phone").value.trim() || $("#f-phone").value.trim(),
      street: $("#f-street").value.trim(),
      area: $("#f-area").value.trim(),
      city: $("#f-city").value.trim(),
      pincode: $("#f-pincode").value.trim(),
      landmark: $("#f-landmark").value.trim(),
      lat,
      lng,
      status: $("#f-status").value,
      lastDonated: $("#f-last-donated").value,
      transport: "Not specified",
      notes: $("#f-notes").value.trim(),
      directorUid: state.currentUser?.uid || "system",
      directorName: $("#f-director").value.trim() || state.currentUser?.directorName || "",
      directorClub: $("#f-club").value.trim() || state.currentUser?.directorClub || "",
      directorPhone: $("#f-director-phone").value.trim() || state.currentUser?.directorPhone || ""
    };

    const saved = await store.addVolunteer(payload);

    $("#submit-success-title").textContent = `${saved.name} (${saved.bloodGroup}) added to directory!`;
    $("#submit-success-desc").textContent =
      Number.isFinite(saved.lat)
        ? `Address pinned in ${saved.area}, ${saved.city}. Hospitals Nearby matching is ready.`
        : `Saved in ${saved.area}, ${saved.city}.`;
    $("#submit-success-card").hidden = false;

    form.reset();
    $("#f-lat").value = "";
    $("#f-lng").value = "";
    $("#geo-status-text").textContent = "Coordinates will be auto-pinned on submit if not verified manually.";
    $("#geo-status-text").classList.remove("is-ok");
    prefillDirectorFormFields();

    showToast(`Saved ${saved.name} (${saved.bloodGroup})`, "teal");
  } catch (err) {
    showToast(`Failed to save volunteer: ${err.message}`, "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Save Volunteer to Directory";
  }
}

/* ==================== SHARE LINK & CSV ==================== */
function copyShareFormLink() {
  const url = `${window.location.origin}${window.location.pathname}#submit`;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(
      () => showToast("Shareable Director Form link copied!", "teal"),
      () => showToast(`Share link: ${url}`)
    );
  } else {
    showToast(`Share link: ${url}`);
  }
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ==================== UNIFIED EVENT WIRING ==================== */
function bindEvents() {
  document.addEventListener("click", async (e) => {
    const navTrigger = e.target.closest("[data-nav]");
    if (navTrigger) {
      e.preventDefault();
      switchView(navTrigger.dataset.nav);
      return;
    }

    const scrollTrigger = e.target.closest("[data-scroll-to]");
    if (scrollTrigger) {
      e.preventDefault();
      const targetEl = document.querySelector(scrollTrigger.dataset.scrollTo);
      if (targetEl) targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const compatModeBtn = e.target.closest("[data-compat-mode]");
    if (compatModeBtn) {
      renderBloodCompatibility(state.compatGroup, compatModeBtn.dataset.compatMode);
      return;
    }

    const compatBtn = e.target.closest("[data-compat]");
    if (compatBtn) {
      renderBloodCompatibility(compatBtn.dataset.compat, state.compatMode);
      return;
    }

    const authTab = e.target.closest("[data-auth-mode]");
    if (authTab) {
      setAuthTab(authTab.dataset.authMode);
      return;
    }

    const approveBtn = e.target.closest("[data-admin-approve]");
    if (approveBtn) {
      try {
        await store.approveDirector(approveBtn.dataset.adminApprove);
        showToast("Director access approved!", "teal");
      } catch (err) {
        showToast(err.message, "error");
      }
      return;
    }

    const revokeBtn = e.target.closest("[data-admin-revoke]");
    if (revokeBtn) {
      try {
        await store.revokeDirector(revokeBtn.dataset.adminRevoke);
        showToast("Director access revoked.");
      } catch (err) {
        showToast(err.message, "error");
      }
      return;
    }

    const drillBtn = e.target.closest("[data-drilldown-uid]");
    if (drillBtn) {
      openDirectorDrilldown(drillBtn.dataset.drilldownUid);
      return;
    }

    const jumpBtn = e.target.closest("[data-jump-volunteer]");
    if (jumpBtn) {
      const volId = jumpBtn.dataset.jumpVolunteer;
      closeDirectorDrilldown();
      switchView("directory");
      openVolunteerDrawer(volId);
      return;
    }

    const clubRow = e.target.closest("[data-club-filter]");
    if (clubRow) {
      const club = clubRow.dataset.clubFilter;
      state.adminClubFilter = state.adminClubFilter === club ? "" : club;
      renderAdminConsole();
      return;
    }
  });

  $("#brand-link").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("auth");
  });

  window.addEventListener("hashchange", syncRouteFromHash);

  // Header Auth & Local Role Switcher
  $("#header-auth-btn").addEventListener("click", async () => {
    if (state.currentUser) {
      await store.signOutUser();
      closeVolunteerDrawer();
      closeDirectorDrilldown();
      switchView("auth", { silent: true });
      showToast("Signed out.");
    } else {
      switchView("auth");
      setAuthTab("signin");
      const gate = $("#director-access-gate");
      if (gate) {
        gate.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      setTimeout(() => $("#auth-email")?.focus({ preventScroll: true }), 450);
    }
  });

  $("#local-role-select").addEventListener("change", (e) => {
    closeVolunteerDrawer();
    closeDirectorDrilldown();
    store.setLocalPreviewRole(e.target.value);
    if (store.isApprovedMember()) {
      switchView("directory", { silent: true });
    } else {
      switchView("auth", { silent: true });
    }
  });

  // Auth Forms
  $("#google-signin-btn").addEventListener("click", async () => {
    try {
      await store.signInWithGoogle();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  $("#email-signin-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const email = $("#auth-email").value.trim();
      const pw = $("#auth-password").value;
      await store.signInWithEmail(email, pw);
      e.target.reset();
      if (store.isApprovedMember()) {
        switchView("directory", { silent: true });
      }
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  $("#request-access-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await store.signUpAndRequestAccess({
        directorName: $("#req-name").value.trim(),
        directorClub: $("#req-club").value.trim(),
        email: $("#req-email").value.trim(),
        password: $("#req-password").value,
        directorPhone: $("#req-phone").value.trim(),
        requestNote: $("#req-note").value.trim()
      });
      e.target.reset();
      showToast("Access request submitted for Admin approval!", "teal");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  $("#complete-profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await store.submitProfileRequest({
        directorName: $("#cp-name").value.trim(),
        directorClub: $("#cp-club").value.trim(),
        directorPhone: $("#cp-phone").value.trim(),
        requestNote: $("#cp-note").value.trim()
      });
      showToast("Access request submitted for Admin approval!", "teal");
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  const handleGateSignOut = async () => {
    await store.signOutUser();
    showToast("Signed out.");
  };
  $("#cp-signout-btn").addEventListener("click", handleGateSignOut);
  $("#pending-signout-btn").addEventListener("click", handleGateSignOut);
  $("#revoked-signout-btn").addEventListener("click", handleGateSignOut);

  // Admin filters
  $("#admin-director-search").addEventListener("input", (e) => {
    state.adminSearch = e.target.value;
    renderAdminConsole();
  });
  $("#admin-status-filter").addEventListener("change", (e) => {
    state.adminStatusFilter = e.target.value;
    renderAdminConsole();
  });
  $("#admin-clear-club-filter").addEventListener("click", () => {
    state.adminClubFilter = "";
    renderAdminConsole();
  });
  $("#admin-log-filter").addEventListener("change", (e) => {
    state.adminLogFilter = e.target.value;
    renderAdminConsole();
  });

  // Drill-down modal close
  $("#drilldown-close-btn").addEventListener("click", closeDirectorDrilldown);
  $("#drilldown-backdrop").addEventListener("click", closeDirectorDrilldown);

  // Theme toggle
  $("#theme-toggle-btn").addEventListener("click", () => {
    applyTheme(state.theme === "dark" ? "light" : "dark");
  });

  // Share form links
  $("#copy-form-link-btn").addEventListener("click", copyShareFormLink);
  $("#copy-form-link-btn-2").addEventListener("click", copyShareFormLink);

  // Location search
  $("#location-search-form").addEventListener("submit", handleLocationSearch);
  $("#radius-filter").addEventListener("change", (e) => {
    state.radiusKm = e.target.value;
    renderDirectory();
  });
  $("#clear-location-btn").addEventListener("click", () => {
    state.locationFilter = null;
    $("#location-search-input").value = "";
    renderDirectory();
  });

  $("#use-gps-btn").addEventListener("click", async () => {
    try {
      const coords = await requestGpsCoordinates();
      state.locationFilter = {
        ...coords,
        label: "Your Current Location",
        source: "GPS"
      };
      state.sortBy = "nearest";
      $("#sort-select").value = "nearest";
      renderDirectory();
      showToast("Sorted volunteers nearest to your GPS location", "teal");
    } catch {
      showToast("Location permission denied or unavailable. Type an area name instead.", "error");
    }
  });

  // Blood pills
  $("#blood-filter-pills").addEventListener("click", (e) => {
    const pill = e.target.closest(".blood-pill");
    if (!pill) return;
    state.bloodGroup = pill.dataset.blood;
    $$("#blood-filter-pills .blood-pill").forEach((el) =>
      el.classList.toggle("is-active", el === pill)
    );
    renderDirectory();
  });

  // Keyword, availability, sort, reset
  $("#keyword-search").addEventListener("input", (e) => {
    state.keyword = e.target.value;
    renderDirectory();
  });

  $("#available-only-toggle").addEventListener("change", (e) => {
    state.availableOnly = e.target.checked;
    renderDirectory();
  });

  $("#sort-select").addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    renderDirectory();
  });

  const resetAllFilters = () => {
    state.locationFilter = null;
    state.radiusKm = "any";
    state.componentFilter = "ALL";
    state.bloodGroup = "ALL";
    state.keyword = "";
    state.availableOnly = false;
    $("#location-search-input").value = "";
    $("#radius-filter").value = "any";
    $("#keyword-search").value = "";
    $("#available-only-toggle").checked = false;
    $$("#component-filter-pills .comp-filter-pill").forEach((el) =>
      el.classList.toggle("is-active", el.dataset.component === "ALL")
    );
    $$("#blood-filter-pills .blood-pill").forEach((el) =>
      el.classList.toggle("is-active", el.dataset.blood === "ALL")
    );
    renderDirectory();
  };

  $("#reset-filters-btn").addEventListener("click", resetAllFilters);
  $("#empty-reset-btn").addEventListener("click", resetAllFilters);

  // Volunteer grid card click & keyboard open
  $("#volunteer-grid").addEventListener("click", (e) => {
    if (e.target.closest("[data-stop-card]")) return;
    const card = e.target.closest(".volunteer-card");
    if (!card) return;
    openVolunteerDrawer(card.dataset.volunteerId);
  });

  $("#volunteer-grid").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.target.closest("a, button")) return;
    const card = e.target.closest(".volunteer-card");
    if (!card) return;
    e.preventDefault();
    openVolunteerDrawer(card.dataset.volunteerId);
  });

  // Drawer interactions
  $("#drawer-close-btn").addEventListener("click", closeVolunteerDrawer);
  $("#drawer-backdrop").addEventListener("click", closeVolunteerDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (state.drilldownDirectorUid) closeDirectorDrilldown();
      else if (state.selectedVolunteerId) closeVolunteerDrawer();
    }
  });

  $("#drawer-copy-phone-btn").addEventListener("click", () => {
    const v = state.volunteers.find((item) => item.id === state.selectedVolunteerId);
    if (!v) return;
    navigator.clipboard?.writeText(v.phone).then(
      () => showToast(`Copied ${v.phone}`, "teal"),
      () => showToast(v.phone)
    );
  });

  $("#drawer-status-select").addEventListener("change", async (e) => {
    if (!state.selectedVolunteerId) return;
    await store.updateVolunteer(state.selectedVolunteerId, { status: e.target.value });
    showToast("Volunteer availability updated", "teal");
  });

  $("#refresh-hospitals-btn").addEventListener("click", () => {
    const v = state.volunteers.find((item) => item.id === state.selectedVolunteerId);
    if (v) loadDrawerHospitals(v, { forceRefresh: true });
  });

  $("#drawer-locate-btn").addEventListener("click", async () => {
    const v = state.volunteers.find((item) => item.id === state.selectedVolunteerId);
    if (!v) return;
    const query = [v.street, v.area, v.city, v.pincode].filter(Boolean).join(", ");
    const loc = await geocodeLocation(query, state.volunteers);
    if (!loc) {
      showToast("Could not geocode this volunteer's address.", "error");
      return;
    }
    await store.updateVolunteer(v.id, { lat: loc.lat, lng: loc.lng });
    const updated = { ...v, lat: loc.lat, lng: loc.lng };
    loadDrawerHospitals(updated);
    showToast("Address pinned! Loading Hospitals Nearby.", "teal");
  });

  $("#drawer-delete-btn").addEventListener("click", async () => {
    const id = state.selectedVolunteerId;
    if (!id) return;
    const v = state.volunteers.find((item) => item.id === id);
    if (!v) return;
    if (!window.confirm(`Remove ${v.name} (${v.bloodGroup}) from the directory?`)) return;
    closeVolunteerDrawer();
    await store.deleteVolunteer(id);
    showToast(`Removed ${v.name} from directory`);
  });

  // Director Form
  $("#verify-address-btn").addEventListener("click", handleVerifyFormAddress);
  $("#form-gps-btn").addEventListener("click", async () => {
    try {
      const coords = await requestGpsCoordinates();
      $("#f-lat").value = coords.lat.toFixed(6);
      $("#f-lng").value = coords.lng.toFixed(6);
      const statusEl = $("#geo-status-text");
      statusEl.textContent = `GPS pinned (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`;
      statusEl.classList.add("is-ok");
      showToast("Current GPS coordinates attached", "teal");
    } catch {
      showToast("Unable to access GPS. Use 'Verify & Pin Address' instead.", "error");
    }
  });

  $("#volunteer-form").addEventListener("submit", handleVolunteerFormSubmit);
  $("#add-another-btn").addEventListener("click", () => {
    $("#submit-success-card").hidden = true;
    $("#f-name").focus();
  });
  $("#view-in-directory-btn").addEventListener("click", () => {
    switchView("directory");
  });

  // Bulk CSV & Setup
  $("#csv-import-input").addEventListener("change", async (e) => {
    if (!state.isApproved) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCSV(text);
    const count = await store.importMany(parsed);
    e.target.value = "";
    if (count > 0) {
      showToast(`Imported ${count} volunteer${count === 1 ? "" : "s"}!`, "teal");
      switchView("directory");
    } else {
      showToast("No valid volunteer rows found in CSV (require name, bloodGroup, phone).", "error");
    }
  });

  $("#download-csv-template-btn").addEventListener("click", () => {
    const sample = [
      CSV_HEADERS.join(","),
      `"Riya Sen","O+","+91 98300 12345","","14 Park Street","Park Street","Kolkata","700016","Near Park Street Metro","available","2026-06-01","26","Own Vehicle","Any time","Ready for emergency dispatch","Anirban Roy","Rotaract Calcutta","+91 98301 99887","22.5519","88.3529"`
    ].join("\r\n");
    downloadFile("pulsecare-volunteer-template.csv", sample, "text/csv;charset=utf-8");
  });

  $("#export-csv-btn").addEventListener("click", () => {
    if (!state.isApproved) return;
    downloadFile("pulsecare-volunteers.csv", toCSV(state.volunteers), "text/csv;charset=utf-8");
    showToast("Exported directory CSV", "teal");
  });

  $("#export-json-btn").addEventListener("click", () => {
    if (!state.isApproved) return;
    downloadFile(
      "pulsecare-volunteers.json",
      JSON.stringify(state.volunteers, null, 2),
      "application/json"
    );
    showToast("Exported directory JSON", "teal");
  });

  $("#reset-demo-btn").addEventListener("click", () => {
    if (!window.confirm("Restore built-in demo volunteers, directors, and access logs?")) return;
    store.restoreDemoData();
    showToast("Restored demo data", "teal");
  });
}

/* ==================== BOOT ==================== */
async function boot() {
  const savedTheme = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(savedTheme);
  renderBloodCompatibility("O-");
  bindEvents();

  store.subscribe((snap) => {
    state.syncMode = snap.mode;
    state.currentUser = snap.currentUser;
    state.isApproved = snap.isApproved;
    state.isAdmin = snap.isAdmin;
    state.publicStats = snap.publicStats;
    state.volunteers = snap.volunteers;
    state.directors = snap.directors;
    state.accessLogs = snap.accessLogs;
    state.localPreviewUsers = snap.localPreviewUsers;

    renderHeaderAndRoleBar();
    renderAuthView();
    renderDirectory();
    renderAdminConsole();
    prefillDirectorFormFields();

    if (!canAccessView(state.activeView)) {
      switchView(state.isApproved ? "directory" : "auth", { silent: true });
    }
  });

  await store.init();
  syncRouteFromHash();
}

boot();
