import { FALLBACK_HOSPITALS, KNOWN_PLACES } from "./data.js";

const HOSPITAL_CACHE_KEY = "pulsecare_hosp_cache_v1";
const GEO_CACHE_KEY = "pulsecare_geo_cache_v1";

const memoryHospCache = new Map();
const memoryGeoCache = new Map();

/**
 * Great-circle Haversine distance in kilometers.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function readStorageMap(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStorageMap(key, obj) {
  try {
    localStorage.setItem(key, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function matchKnownPlace(query, volunteers = []) {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  for (const place of KNOWN_PLACES) {
    if (place.keywords.some((kw) => q.includes(kw) || kw.includes(q))) {
      return { lat: place.lat, lng: place.lng, label: place.label, source: "local-index" };
    }
  }

  for (const h of FALLBACK_HOSPITALS) {
    if (h.name.toLowerCase().includes(q) || h.address.toLowerCase().includes(q)) {
      return { lat: h.lat, lng: h.lng, label: h.name, source: "hospital-index" };
    }
  }

  for (const v of volunteers) {
    const hay = `${v.area || ""} ${v.city || ""} ${v.pincode || ""} ${v.landmark || ""}`.toLowerCase();
    if (hay.includes(q) && Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lng))) {
      return {
        lat: Number(v.lat),
        lng: Number(v.lng),
        label: [v.area, v.city].filter(Boolean).join(", ") || query,
        source: "volunteer-index"
      };
    }
  }

  return null;
}

/**
 * Geocode a place/area/hospital query using local cache + OpenStreetMap Nominatim,
 * with clean fallback to built-in place & volunteer index.
 */
export async function geocodeLocation(query, volunteers = []) {
  const clean = (query || "").trim();
  if (!clean) return null;

  const cacheKey = clean.toLowerCase();
  if (memoryGeoCache.has(cacheKey)) {
    return memoryGeoCache.get(cacheKey);
  }

  const stored = readStorageMap(GEO_CACHE_KEY);
  if (stored[cacheKey]) {
    memoryGeoCache.set(cacheKey, stored[cacheKey]);
    return stored[cacheKey];
  }

  // Prefer instant match when query clearly matches known curated places
  const known = matchKnownPlace(clean, volunteers);

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&q=${encodeURIComponent(clean)}`;
    const data = await fetchJsonWithTimeout(url, { headers: { Accept: "application/json" } }, 5500);
    if (Array.isArray(data) && data.length > 0) {
      const hit = data[0];
      const result = {
        lat: Number(hit.lat),
        lng: Number(hit.lon),
        label: (hit.display_name || clean).split(",").slice(0, 3).join(", "),
        source: "OpenStreetMap"
      };
      memoryGeoCache.set(cacheKey, result);
      stored[cacheKey] = result;
      writeStorageMap(GEO_CACHE_KEY, stored);
      return result;
    }
  } catch {
    // Graceful fallback below
  }

  if (known) {
    memoryGeoCache.set(cacheKey, known);
    return known;
  }

  return null;
}

function normalizeHospitalName(name) {
  return (name || "")
    .toLowerCase()
    .replace(/\b(hospital|hospitals|medical|centre|center|clinic|and|&|the)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function formatOsmAddress(tags = {}) {
  const parts = [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:suburb"] || tags["addr:neighbourhood"],
    tags["addr:city"] || tags["addr:town"]
  ].filter(Boolean);
  return parts.join(", ") || tags["addr:full"] || "Address listed on OpenStreetMap";
}

function getFallbackHospitalsWithin(lat, lng, radiusKm) {
  return FALLBACK_HOSPITALS
    .map((h) => ({
      ...h,
      distanceKm: haversineKm(lat, lng, h.lat, h.lng),
      source: "Verified Local Directory"
    }))
    .filter((h) => h.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

async function queryOverpass(lat, lng, radiusMeters) {
  const ql = `[out:json][timeout:8];(node["amenity"="hospital"](around:${radiusMeters},${lat},${lng});way["amenity"="hospital"](around:${radiusMeters},${lat},${lng});relation["amenity"="hospital"](around:${radiusMeters},${lat},${lng}););out center tags;`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];

  for (const endpoint of endpoints) {
    try {
      const json = await fetchJsonWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
          body: `data=${encodeURIComponent(ql)}`
        },
        6500
      );
      if (json && Array.isArray(json.elements)) {
        return json.elements;
      }
    } catch {
      // Try next mirror or fallback
    }
  }
  return null;
}

/**
 * Fetch hospitals within radiusKm (default 5 km) of a volunteer's coordinates.
 * Merges live OpenStreetMap Overpass data with verified regional fallback hospitals.
 */
export async function fetchNearbyHospitals(lat, lng, radiusKm = 5, { forceRefresh = false } = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { hospitals: [], source: "none" };
  }

  const key = `${lat.toFixed(3)},${lng.toFixed(3)},${radiusKm}`;
  if (!forceRefresh && memoryHospCache.has(key)) {
    return memoryHospCache.get(key);
  }

  const stored = readStorageMap(HOSPITAL_CACHE_KEY);
  if (!forceRefresh && stored[key] && Date.now() - stored[key].savedAt < 1000 * 60 * 60 * 24) {
    memoryHospCache.set(key, stored[key].payload);
    return stored[key].payload;
  }

  const fallback = getFallbackHospitalsWithin(lat, lng, radiusKm);
  const elements = await queryOverpass(lat, lng, Math.round(radiusKm * 1000));

  let combined = [];
  let source = "Verified Local Directory";

  if (elements && elements.length > 0) {
    const live = elements
      .map((el) => {
        const tags = el.tags || {};
        const hLat = el.lat ?? el.center?.lat;
        const hLng = el.lon ?? el.center?.lon;
        const name = tags.name || tags["name:en"];
        if (!name || !Number.isFinite(hLat) || !Number.isFinite(hLng)) return null;
        const dist = haversineKm(lat, lng, hLat, hLng);
        if (dist > radiusKm) return null;
        return {
          name,
          lat: hLat,
          lng: hLng,
          address: formatOsmAddress(tags),
          phone: tags.phone || tags["contact:phone"] || "",
          emergency: tags.emergency === "yes" || tags["opening_hours"] === "24/7",
          bloodBank: tags["healthcare:speciality"]?.includes("blood") || false,
          distanceKm: dist,
          source: "Live OpenStreetMap"
        };
      })
      .filter(Boolean);

    // Deduplicate live + fallback by normalized name
    const seen = new Set();
    for (const item of [...live, ...fallback]) {
      const norm = normalizeHospitalName(item.name) || item.name.toLowerCase();
      if (seen.has(norm)) continue;
      seen.add(norm);
      combined.push(item);
    }
    combined.sort((a, b) => a.distanceKm - b.distanceKm);
    source = live.length > 0 ? "Live OpenStreetMap + Verified Directory" : "Verified Local Directory";
  } else {
    combined = fallback;
  }

  const payload = { hospitals: combined.slice(0, 15), source };
  memoryHospCache.set(key, payload);
  stored[key] = { savedAt: Date.now(), payload };
  writeStorageMap(HOSPITAL_CACHE_KEY, stored);
  return payload;
}

export function getGoogleMapsSearchUrl(lat, lng) {
  return `https://www.google.com/maps/search/hospitals/@${lat},${lng},14z`;
}

export function getGoogleMapsDirectionsUrl(vLat, vLng, hLat, hLng) {
  if (Number.isFinite(vLat) && Number.isFinite(vLng)) {
    return `https://www.google.com/maps/dir/?api=1&origin=${vLat},${vLng}&destination=${hLat},${hLng}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${hLat},${hLng}`;
}

export function getWhatsAppDispatchUrl(volunteer, hospital, componentType = "Whole Blood") {
  const digits = String(volunteer.altPhone || volunteer.phone || "").replace(/\D/g, "");
  const mapsUrl = getGoogleMapsDirectionsUrl(
    Number(volunteer.lat),
    Number(volunteer.lng),
    hospital.lat,
    hospital.lng
  );
  const text =
    `Hi ${volunteer.name}, there is an urgent ${volunteer.bloodGroup} ${componentType} requirement at ${hospital.name} ` +
    `(${hospital.distanceKm.toFixed(1)} km from your location). Please let us know if you can head there. ` +
    `Directions: ${mapsUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
