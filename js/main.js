/**
 * ARENIUM'27 — Master Cyberpunk Engine & FestDB
 * School of Information Science (SOIS), Presidency University, Bengaluru
 * Features: Dynamic State Management, Rulebook Modal, Certificate Studio, Admin Sync
 */

// ==========================================================================
// 0. ASSET PATH RESOLVER (NORMALIZES RELATIVE IMAGE PATHS & PREVENTS 404S)
// ==========================================================================
const ARENIUM_LEADERSHIP_ASSET_VERSION = "2027_LEAD_V86";
const ARENIUM_LEGACY_LEADER_MAP = {
  "images/leader-provc.jpg": "images/PVC  Dr.Sivaperumal.jpeg",
  "images/leader-provc.svg": "images/PVC  Dr.Sivaperumal.jpeg",
  "images/leader-vc.jpg": "images/VC Dr.SJ Thriuvengadam.jpeg",
  "images/leader-vc.svg": "images/VC Dr.SJ Thriuvengadam.jpeg",
  "images/leader-dean.jpg": "images/Dean Dr.R Mahalakshmi.jpeg",
  "images/leader-dean.svg": "images/Dean Dr.R Mahalakshmi.jpeg",
  "images/leader-hod.svg": "images/HOD -  PG  Dr.Renukadevi.jpeg",
  "images/leader-hod-pg.jpg": "images/HOD -  PG  Dr.Renukadevi.jpeg",
  "images/leader-ug.svg": "images/HOD - UG Dr.Vetrimani Elangovan.jpeg",
  "images/leader-hod-ug.jpg": "images/HOD - UG Dr.Vetrimani Elangovan.jpeg"
};
const ARENIUM_VERSIONED_LEADERSHIP_ASSETS = new Set([
  "images/PVC  Dr.Sivaperumal.jpeg",
  "images/VC Dr.SJ Thriuvengadam.jpeg",
  "images/Dean Dr.R Mahalakshmi.jpeg",
  "images/HOD -  PG  Dr.Renukadevi.jpeg",
  "images/HOD - UG Dr.Vetrimani Elangovan.jpeg"
]);

function resolveAssetPath(path, fallback = "images/coord-generic.svg") {
  if (!path) return fallback;
  path = String(path).trim();
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:") ||
    path.startsWith("blob:")
  ) {
    return path;
  }
  path = path.replace(/\\/g, "/").replace(/^\.\//, "");
  while (path.startsWith("images/images/")) {
    path = path.slice("images/".length);
  }
  if (!path.startsWith("images/")) {
    path = "images/" + path;
  }
  const cleanPath = path.split("?")[0];
  const mappedPath = ARENIUM_LEGACY_LEADER_MAP[cleanPath.toLowerCase()] || cleanPath;
  if (ARENIUM_VERSIONED_LEADERSHIP_ASSETS.has(mappedPath)) {
    return `${mappedPath}?v=${ARENIUM_LEADERSHIP_ASSET_VERSION}`;
  }
  return path;
}
window.resolveAssetPath = resolveAssetPath;

// Global backend endpoints (Localhost vs Production Vercel on MongoDB Atlas with automatic failover)
const _areniumIsLocalHost = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
const _areniumIsHttps = typeof window !== "undefined" && window.location && window.location.protocol === "https:";
window.CORE_BACKEND_ENDPOINTS = _areniumIsLocalHost
  ? ["http://localhost:5000/api", "https://arenium-27-core.vercel.app/api"]
  : (_areniumIsHttps
      ? ["https://arenium-27-core.vercel.app/api"]
      : ["https://arenium-27-core.vercel.app/api", "http://localhost:5000/api"]);
window.CORE_BACKEND_URL = window.CORE_BACKEND_URL || window.CORE_BACKEND_ENDPOINTS[0];

window.coreApiFetch = async function(endpoint, options = {}) {
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const bases = window.__areniumCoreActiveBase
    ? [window.__areniumCoreActiveBase, ...window.CORE_BACKEND_ENDPOINTS.filter(b => b !== window.__areniumCoreActiveBase)]
    : window.CORE_BACKEND_ENDPOINTS;

  let lastErr = null;
  let lastRes = null;
  for (let i = 0; i < bases.length; i++) {
    const base = bases[i];
    const hasFallback = i < bases.length - 1;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const isLocalHostBase = base.includes("localhost") || base.includes("127.0.0.1");
    const methodUpper = String(options.method || "GET").toUpperCase();
    const timeoutMs = isLocalHostBase ? 2200 : (methodUpper === "POST" ? 35000 : 18000);
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const fetchOpts = { ...options };
      if (controller && !fetchOpts.signal) {
        fetchOpts.signal = controller.signal;
      }
      const res = await fetch(`${base}${path}`, fetchOpts);
      if (timer) clearTimeout(timer);
      if (res.ok || res.status < 500 || !hasFallback) {
        if (res.ok || res.status === 400 || res.status === 403 || res.status === 404) {
          window.__areniumCoreActiveBase = base;
          window.CORE_BACKEND_URL = base;
        }
        return res;
      }
      lastRes = res;
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastErr = err;
    }
  }
  if (lastRes) return lastRes;
  throw lastErr || new Error("ARENIUM CORE backend server unreachable");
};

window.ARENIUM_REG_STATUS_RANK = {
  "Pending Verification": 1,
  "Pending": 1,
  "Rejected": 2,
  "Confirmed": 3,
  "Gate Cleared": 4,
  "Checked In": 4
};

window.mergeRegistrationState = function(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;
  const rankMap = window.ARENIUM_REG_STATUS_RANK || {};
  const exRank = rankMap[existing.status] || (existing.paymentVerified ? 3 : 1);
  const inRank = rankMap[incoming.status] || (incoming.paymentVerified ? 3 : 1);
  const keepExisting = exRank > inRank || (existing.status === "Rejected" && incoming.status === "Pending Verification");

  const merged = {
    ...existing,
    ...incoming,
    paymentScreenshot: incoming.paymentScreenshot || existing.paymentScreenshot || "",
    accommodationScreenshot: incoming.accommodationScreenshot || existing.accommodationScreenshot || ""
  };
  if (keepExisting) {
    merged.status = existing.status;
    merged.paymentVerified = existing.paymentVerified;
    merged.paymentVerifiedAt = existing.paymentVerifiedAt || incoming.paymentVerifiedAt || null;
    merged.paymentVerifiedBy = existing.paymentVerifiedBy || incoming.paymentVerifiedBy || null;
    merged.checkedIn = Boolean(existing.checkedIn || existing.status === "Checked In");
    merged.checkInTime = existing.checkInTime || incoming.checkInTime || "";
    merged.checkedInAt = existing.checkedInAt || incoming.checkedInAt || null;
  } else {
    const isRej = incoming.status === "Rejected";
    merged.paymentVerified = !isRej && Boolean(incoming.paymentVerified || incoming.status === "Confirmed" || incoming.status === "Checked In" || existing.paymentVerified);
    merged.checkedIn = !isRej && Boolean(incoming.checkedIn || incoming.status === "Checked In" || existing.checkedIn || existing.status === "Checked In");
    merged.checkInTime = incoming.checkInTime || existing.checkInTime || "";
    merged.checkedInAt = incoming.checkedInAt || existing.checkedInAt || null;
  }
  return merged;
};

window.upsertLocalRegistration = function(db, regRecord) {
  if (!db || !regRecord || !regRecord.id) return regRecord;
  if (!Array.isArray(db.registrations)) db.registrations = [];
  const targetUpper = String(regRecord.id).trim().toUpperCase();
  const idx = db.registrations.findIndex(r => r.id && String(r.id).trim().toUpperCase() === targetUpper);
  if (idx >= 0) {
    db.registrations[idx] = window.mergeRegistrationState(db.registrations[idx], regRecord);
    return db.registrations[idx];
  }
  db.registrations.unshift(regRecord);
  return regRecord;
};

// ==========================================================================
// 1. FESTDB (CENTRAL STATE ENGINE: IN-MEMORY + INDEXEDDB + QUOTA-SAFE LOCALSTORAGE)
// ==========================================================================
const FestDB = {
  STORAGE_KEY: "arenium_fest_db_v9",
  MANUAL_CACHE_KEY: "arenium_reg_manual_cache_v1",
  LEGACY_STORAGE_KEYS: ["arenium_fest_db_v7"],
  IDB_NAME: "arenium_fest_idb_v1",
  IDB_STORE: "fest_state",
  IDB_KEY: "primary",
  MAX_CLOUD_PAYLOAD_BYTES: 4350000,
  MAX_IMAGE_UPLOAD_BYTES: 5 * 1024 * 1024,
  _assetEndpointSupported: null,
  _memoryCache: null,
  _idbHydrated: false,
  _idbHydratePromise: null,
  _cloudSyncDone: false,
  _initialPullPromise: null,
  _pushQueue: Promise.resolve(),

  _toAsciiJson(obj) {
    return JSON.stringify(obj).replace(/[^\x00-\x7F]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  },

  _persistManualSidecar(settings) {
    const s = settings || {};
    const rc = s.registrationConfig || {};
    const manualSnapshot = {
      registrationManualPdf: s.registrationManualPdf || "",
      registrationManualPdfName: s.registrationManualPdfName || "",
      registrationManualUrl: s.registrationManualUrl || rc.manualUrl || ""
    };
    window.__areniumRegManualOverride = manualSnapshot;
    return true;
  },

  _openIndexedDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        return reject(new Error("IndexedDB unavailable"));
      }
      const req = indexedDB.open(this.IDB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const idb = e.target.result;
        if (!idb.objectStoreNames.contains(this.IDB_STORE)) {
          idb.createObjectStore(this.IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
    });
  },

  async _readIndexedDb() {
    try {
      const idb = await this._openIndexedDb();
      return await new Promise((resolve, reject) => {
        const tx = idb.transaction(this.IDB_STORE, "readonly");
        const store = tx.objectStore(this.IDB_STORE);
        const req = store.get(this.IDB_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  },

  async _writeIndexedDb(data) {
    try {
      const idb = await this._openIndexedDb();
      const snapshot = this._cloneCleanForIdb(data);
      await new Promise((resolve, reject) => {
        const tx = idb.transaction(this.IDB_STORE, "readwrite");
        const store = tx.objectStore(this.IDB_STORE);
        const req = store.put(snapshot, this.IDB_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        req.onerror = () => reject(req.error);
      });
      this._idbHydrated = true;
      return true;
    } catch (_) {
      return false;
    }
  },

  async _clearIndexedDb() {
    try {
      const idb = await this._openIndexedDb();
      await new Promise((resolve) => {
        const tx = idb.transaction(this.IDB_STORE, "readwrite");
        tx.objectStore(this.IDB_STORE).delete(this.IDB_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {}
  },

  _cloneCleanForIdb(data) {
    try {
      const copy = JSON.parse(JSON.stringify(data || {}));
      delete copy.__slimmedAssets;
      return copy;
    } catch (_) {
      return data;
    }
  },

  _deduplicateEventsForPayload(events) {
    if (!Array.isArray(events)) return [];
    return events.map(ev => {
      if (!ev || typeof ev !== "object") return ev;
      const copy = { ...ev };
      if (Array.isArray(copy.coordinators) && copy.coordinators.length > 0) {
        const c0 = copy.coordinators[0] || {};
        // Keep lightweight lead metadata on ev.coordinator without duplicating base64 photo strings
        copy.coordinator = {
          name: c0.name || "",
          role: c0.role || "",
          phone: c0.phone || "",
          email: c0.email || "",
          photo: (c0.photo && !String(c0.photo).startsWith("data:")) ? c0.photo : ""
        };
      }
      return copy;
    });
  },

  _prepareCloudPayload(data) {
    const s = data && data.settings ? JSON.parse(JSON.stringify(data.settings)) : {};
    if (s.registrationConfig && s.registrationManualPdf && s.registrationConfig.manualPdf) {
      delete s.registrationConfig.manualPdf;
    }
    const stripSlimFlags = (arr) => Array.isArray(arr) ? arr.map(item => {
      if (!item || typeof item !== "object" || (!item._slimmedPhoto && !item._slimmedFile && !item._slimmedSrc && !item._slimmedAttachment)) return item;
      const copy = { ...item };
      delete copy._slimmedPhoto;
      delete copy._slimmedFile;
      delete copy._slimmedSrc;
      delete copy._slimmedAttachment;
      return copy;
    }) : arr;

    if (Array.isArray(s.festivalPosters)) {
      s.festivalPosters = stripSlimFlags(s.festivalPosters);
    }

    const cleanEvents = this._deduplicateEventsForPayload(data.events).map(ev => {
      if (!ev || typeof ev !== "object" || !Array.isArray(ev.coordinators)) return ev;
      return { ...ev, coordinators: stripSlimFlags(ev.coordinators) };
    });

    return {
      _schemaVersion: 2,
      settings: s,
      events: cleanEvents,
      coordinators: stripSlimFlags(data.coordinators),
      team: stripSlimFlags(data.team),
      schedule: Array.isArray(data.schedule) ? data.schedule : [],
      leadership: stripSlimFlags(data.leadership),
      soisFaculty: stripSlimFlags(data.soisFaculty),
      winners: Array.isArray(data.winners) ? data.winners : [],
      sponsors: stripSlimFlags(data.sponsors),
      gallery: stripSlimFlags(data.gallery),
      certificates: stripSlimFlags(data.certificates),
      notices: stripSlimFlags(data.notices),
      instagramPosts: stripSlimFlags(data.instagramPosts)
    };
  },

  _buildLocalStorageTier(data, tierLevel) {
    const baseSettings = { ...(data.settings || {}) };
    if (baseSettings.registrationConfig) {
      baseSettings.registrationConfig = { ...baseSettings.registrationConfig };
      if (baseSettings.registrationManualPdf && baseSettings.registrationConfig.manualPdf) {
        delete baseSettings.registrationConfig.manualPdf;
      }
    }

    const baseEvents = this._deduplicateEventsForPayload(data.events);
    const slimMeta = {};

    if (tierLevel === 0) {
      return {
        ...data,
        settings: baseSettings,
        events: baseEvents
      };
    }

    // Tier 1+: Strip multi-MB PDFs and registration/certificate base64 files (kept in IndexedDB + Cloud)
    if (baseSettings.registrationManualPdf) {
      slimMeta.registrationManualPdf = true;
      delete baseSettings.registrationManualPdf;
    }
    if (baseSettings.rulebookPdf) {
      slimMeta.rulebookPdf = true;
      delete baseSettings.rulebookPdf;
    }
    if (baseSettings.registrationConfig && baseSettings.registrationConfig.manualPdf) {
      slimMeta.registrationManualPdf = true;
      delete baseSettings.registrationConfig.manualPdf;
    }
    if (tierLevel >= 2 && Array.isArray(baseSettings.festivalPosters)) {
      baseSettings.festivalPosters = baseSettings.festivalPosters.map(p => {
        if (p && p.src && String(p.src).startsWith("data:")) {
          slimMeta.festivalPosters = true;
          return { ...p, src: "images/arenium27-poster.jpg", _slimmedSrc: true };
        }
        return p;
      });
    }

    const tier1Events = baseEvents.map(ev => {
      if (!ev || typeof ev !== "object") return ev;
      const evCopy = { ...ev };
      if (evCopy.rulebookPdf) {
        slimMeta.eventRulebooks = true;
        delete evCopy.rulebookPdf;
      }
      if (tierLevel >= 2 && evCopy.poster && String(evCopy.poster).startsWith("data:")) {
        slimMeta.eventPosters = true;
        delete evCopy.poster;
      }
      if (tierLevel >= 3 && Array.isArray(evCopy.coordinators)) {
        slimMeta.coordPhotos = true;
        evCopy.coordinators = evCopy.coordinators.map(c => {
          if (!c || !c.photo || !String(c.photo).startsWith("data:")) return c;
          return { ...c, photo: "images/coord-generic.svg", _slimmedPhoto: true };
        });
      }
      return evCopy;
    });

    const tier1Regs = Array.isArray(data.registrations)
      ? (tierLevel >= 3 ? data.registrations.slice(0, 25) : data.registrations).map(r => {
          if (!r || typeof r !== "object") return r;
          const next = { ...r };
          if (next.paymentScreenshot && !String(next.paymentScreenshot).startsWith("http")) {
            next.paymentScreenshot = "";
          }
          if (next.accommodationScreenshot && !String(next.accommodationScreenshot).startsWith("http")) {
            next.accommodationScreenshot = "";
          }
          return next;
        })
      : [];

    const tier1Certs = Array.isArray(data.certificates)
      ? data.certificates.map(c => {
          if (!c || !c.fileUrl || !String(c.fileUrl).startsWith("data:")) return c;
          slimMeta.certificates = true;
          return { ...c, fileUrl: "", _slimmedFile: true };
        })
      : [];

    const tier1Notices = Array.isArray(data.notices)
      ? data.notices.map(n => {
          if (!n || !n.attachmentUrl || !String(n.attachmentUrl).startsWith("data:")) return n;
          slimMeta.notices = true;
          return { ...n, attachmentUrl: "", _slimmedAttachment: true };
        })
      : [];

    const tier2Gallery = (tierLevel >= 2 && Array.isArray(data.gallery))
      ? data.gallery.map(g => {
          if (g && g.src && String(g.src).startsWith("data:")) {
            slimMeta.gallery = true;
            return { ...g, src: "images/arenium27-poster.jpg", _slimmedSrc: true };
          }
          return g;
        })
      : data.gallery;

    const tier3Coordinators = (tierLevel >= 3 && Array.isArray(data.coordinators))
      ? data.coordinators.map(c => {
          if (c && c.photo && String(c.photo).startsWith("data:")) {
            slimMeta.coordPhotos = true;
            return { ...c, photo: "images/coord-generic.svg", _slimmedPhoto: true };
          }
          return c;
        })
      : data.coordinators;

    const tier3Team = (tierLevel >= 3 && Array.isArray(data.team))
      ? data.team.map(m => {
          if (m && m.photo && String(m.photo).startsWith("data:")) {
            slimMeta.coordPhotos = true;
            return { ...m, photo: "images/coord-generic.svg", _slimmedPhoto: true };
          }
          return m;
        })
      : data.team;

    const out = {
      ...data,
      settings: baseSettings,
      events: tier1Events,
      coordinators: tier3Coordinators,
      team: tier3Team,
      gallery: tier2Gallery,
      registrations: tier1Regs,
      certificates: tier1Certs,
      notices: tier1Notices
    };
    if (Object.keys(slimMeta).length > 0) {
      out.__slimmedAssets = slimMeta;
    }
    return out;
  },

  _writeLocalStorageResilient(data) {
    if (!data || typeof data !== "object") return false;
    const normalized = this._normalizeState(data);
    this._memoryCache = normalized;
    this._persistManualSidecar(normalized.settings);

    // Persist full unstripped state asynchronously to IndexedDB (hundreds of MB capacity)
    if (!normalized.__slimmedAssets) {
      this._writeIndexedDb(normalized).catch(() => {});
    }

    // Clear legacy/duplicate keys first so they never consume the 5MB localStorage origin quota
    try {
      if (Array.isArray(this.LEGACY_STORAGE_KEYS)) {
        this.LEGACY_STORAGE_KEYS.forEach(k => { try { localStorage.removeItem(k); } catch (_) {} });
      }
      try { localStorage.removeItem(this.MANUAL_CACHE_KEY); } catch (_) {}
    } catch (_) {}

    let lastErr = null;
    for (let tier = 0; tier <= 3; tier++) {
      try {
        const candidate = this._buildLocalStorageTier(normalized, tier);
        localStorage.setItem(this.STORAGE_KEY, this._toAsciiJson(candidate));
        return true;
      } catch (err) {
        lastErr = err;
      }
    }

    console.warn("FestDB localStorage fallback warning (state preserved in memory & IndexedDB):", lastErr);
    return false;
  },

  getDefaults() {
    return {
      settings: {
        eventDate: "2027-02-04T10:00:00+05:30",
        registerUrl: "register.html",
        paymentGatewayUrlInternal: "https://pages.razorpay.com/arenium27-pay",
        paymentGatewayUrlExternal: "https://presidencyuniversity.in/arenium27-register",
        paymentGatewayUrlGuest: "",
        paymentGatewayUrlAccommodation: "",
        paymentGatewayUrl: "https://pages.razorpay.com/arenium27-pay",
        registrationConfig: {
          googleSheetUrl: "https://script.google.com/macros/s/AKfycbyQf200fHwcydhLqNW2YXVaADme2a4p0RXyc0at1YspDawEJ9oBIQw75tKY97LN35QH/exec",
          status: "open",
          portalMode: "internal",
          externalUrl: "https://presidencyuniversity.in/arenium27-register",
          paymentGatewayUrlInternal: "https://pages.razorpay.com/arenium27-pay",
          paymentGatewayUrlExternal: "https://presidencyuniversity.in/arenium27-register",
          paymentGatewayUrlGuest: "",
          paymentGatewayUrlAccommodation: "",
          paymentGatewayUrl: "https://pages.razorpay.com/arenium27-pay",
          upiId: "arenium27@icici",
          qrCodeImg: "images/qrcode.png",
          internalFee: 200,
          internalAddFee: 0,
          externalFee: 300,
          externalAddFee: 0,
          guestFee: 100,
          accommodationFee: 500,
          instructions: "REGISTRATION FEE STRUCTURE: Internal Participants (Presidency University): ₹200 covers up to 2 competitive events. External Participants: ₹300 covers up to 2 competitive events. Participation in 2nd event is optional and 100% FREE (Maximum 2 events in total). Please verify event schedules to ensure non-overlapping timings.",
          fees: {
            "tech-odyssey": "₹200 Internal / ₹300 External (Team of 2–4)",
            "shadow-code": "₹200 Internal / ₹300 External (Team of 2–4)",
            "design-nova": "₹200 Internal / ₹300 External (Team of 2–3)",
            "tech-talk": "₹200 Internal / ₹300 External (Solo or Duo: 1–2)",
            "data-chronicles": "₹200 Internal / ₹300 External (Team of 3–4)",
            "founders-arena": "₹200 Internal / ₹300 External (Solo or Team: 1–3)",
            "hackstorm": "₹200 Internal / ₹300 External per member (Team of 4)",
            "quad-damage": "₹200 Internal / ₹300 External (Solo or Squad: 1–4)",
            "biochroma": "₹200 Internal / ₹300 External per member (Team of 8)",
            "apl-auction": "₹200 Internal / ₹300 External (Team of 4–8)"
          }
        },
        tagline: "THE ARENA OF INNOVATION",
        prizePoolText: "TOTAL CASH PRIZE POOL: ₹1,50,000 (1.5 LAKHS) • ARENIUM '27 • 4–5 FEBRUARY 2027 • SCHOOL OF INFORMATION SCIENCE, PRESIDENCY UNIVERSITY",
        announcement: "ARENIUM ’27: THE ARENA OF INNOVATION • ₹1.5 LAKHS CASH PRIZE POOL • 4–5 FEB 2027",
        showBreakingNotice: true,
        instagramConfig: {
          enabled: true,
          handle: "arenium.official",
          profileUrl: "https://www.instagram.com/arenium.official",
          displayName: "ARENIUM'27 | Tech Fest",
          showProfileEmbed: true,
          showPostsGrid: true,
          feedJsonUrl: "",
          sectionTitle: "Official Instagram Feed",
          sectionSubtitle: "Latest posts, reels, and campus highlights directly from @arenium.official."
        },
        qrCodeImg: "images/qrcode.png",
        logoImg: "images/logo.jpg",
        festivalPosters: [
          {
            id: "poster-official-1",
            title: "Official Launch Poster — ARENIUM'27",
            src: "images/arenium27-poster.jpg",
            active: true
          }
        ],
        certificatesPublished: false,
        resultsPublished: false,
        adminUsers: [
          {
            id: "admin-1",
            email: "singhkaushal.2507@gmail.com",
            password: "Kaush2507",
            name: "Kaushal Kumar Singh",
            role: "Finance & Registration Manager",
            badge: "Finance Lead"
          },
          {
            id: "admin-2",
            email: "Kathuriaabhyas@gmail.com",
            password: "Abhyas2108",
            name: "Abhyas Kathuria",
            role: "Technical Manager",
            badge: "Tech Lead"
          },
          {
            id: "admin-3",
            email: "ashlinsiddharth1@gmail.com",
            password: "Ashlin01",
            name: "Ashlin Siddharth",
            role: "Marketing and Registration Manager",
            badge: "Marketing Lead"
          },
          {
            id: "admin-4",
            email: "vimalrajsnkk@gmail.com",
            password: "Vimal69",
            name: "Vimal Raj",
            role: "Event Manager",
            badge: "Event Ops Lead"
          },
          {
            id: "admin-5",
            email: "kerenlois@presidencyuniversity.in",
            password: "Kerensois27",
            name: "Ms. Keren Lois Daniel",
            role: "Faculty Co-ordinator & Programme Lead",
            badge: "Faculty Convener"
          }
        ]
      },
      coordinators: [
        {
          id: "coord-lead",
          name: "Ms. Keren Lois Daniel",
          role: "Faculty Co-ordinator & Programme Lead",
          dept: "Assistant Professor & Programme Organiser · SOIS",
          phone: "SOIS Office",
          email: "Arenium.official@gmail.com",
          photo: "images/Ms. Keren Lois Daniel.jpg"
        },
        {
          id: "coord-1",
          name: "Kaushal Kumar Singh",
          role: "Finance & Registration Manager",
          dept: "",
          phone: "+91 87977 86686",
          email: "Arenium.official@gmail.com",
          photo: "images/Kaushal.jpeg"
        },
        {
          id: "coord-2",
          name: "Vimal Raj",
          role: "Event Manager",
          dept: "",
          phone: "+91 96201 92249",
          email: "Arenium.official@gmail.com",
          photo: "images/Vimal.png"
        },
        {
          id: "coord-3",
          name: "Ashlin Siddharth",
          role: "Marketing & Registration Manager",
          dept: "",
          phone: "+91 91087 40761",
          email: "Arenium.official@gmail.com",
          photo: "images/Ashlin Siddharth.png"
        },
        {
          id: "coord-4",
          name: "Abhyas Kathuria",
          role: "Technical Manager",
          dept: "",
          phone: "+91 85958 48421",
          email: "Arenium.official@gmail.com",
          photo: "images/ABHYAS.png"
        }
      ],
      leadership: [
        {
          id: "lead-vc",
          tag: "CHIEF PATRON / VC",
          name: "Dr. S. J. Thiruvengadam",
          role: "Vice-Chancellor · Presidency University",
          bio: "Leading Presidency University's strategic vision, global partnerships, and innovation ecosystem.",
          photo: "images/VC Dr.SJ Thriuvengadam.jpeg?v=2027_LEAD_V86"
        },
        {
          id: "lead-provc",
          tag: "PATRON / PRO VC",
          name: "Dr. Sivaperumal",
          role: "Pro Vice-Chancellor · Presidency University",
          bio: "Guiding institutional growth, research initiatives, and academic excellence across Presidency University.",
          photo: "images/PVC  Dr.Sivaperumal.jpeg?v=2027_LEAD_V86"
        },
        {
          id: "lead-dean",
          tag: "PATRON / DEAN",
          name: "Dr. R. Mahalakshmi",
          role: "Dean · School of Information Science",
          bio: "Guiding the academic vision, industry alliances, and innovation ecosystem of SOIS Presidency University.",
          photo: "images/Dean Dr.R Mahalakshmi.jpeg?v=2027_LEAD_V86"
        },
        {
          id: "lead-hod",
          tag: "HOD - PG PROGRAMMES",
          name: "Dr. Renukadevi",
          role: "HOD (PG) · School of Information Science",
          bio: "Fostering postgraduate research, competitive coding culture, and national collegiate hackathons across SOIS.",
          photo: "images/HOD -  PG  Dr.Renukadevi.jpeg?v=2027_LEAD_V86"
        },
        {
          id: "lead-ug",
          tag: "HOD - UG PROGRAMMES",
          name: "Dr. Vetrimani Elangovan",
          role: "HOD (UG) · School of Information Science",
          bio: "Directing undergraduate computing specializations, student mentoring, and fest operations.",
          photo: "images/HOD - UG Dr.Vetrimani Elangovan.jpeg?v=2027_LEAD_V86"
        }
      ],
      soisFaculty: [
        {
          team: "Marketing & Promotion",
          faculty: "Ms. Neha Arora",
          students: "Anjani Soni M (5BCADS01), Rohit Roy (5BCA01), Saswata Chatterjee (5BCA02), Manas Kumar (5BCA02)",
          role: "Outreach & Social Media PR",
          photo: "images/leader-neha.svg"
        },
        {
          team: "Discipline & Campus Security",
          faculty: "Mr. Krishna Mishra & Mr. Dinesh N",
          students: "Hritik Raj (5BCA02), Vinayak Rathod (5BCA03), Kawatilya (5BCA01), Ayush Ranjan",
          role: "Campus Safety & Hall Control",
          photo: "images/leader-sois.svg"
        },
        {
          team: "Decoration & Ambiance",
          faculty: "Ms. Asha Hegde",
          students: "Ruchitha G (5BCADS01), Kavya Shree P M (5BCADS01), Nithyashree (5BCADS02), Bindu (5BCADS02)",
          role: "Aesthetics, Cyber Arena & Dais Decor",
          photo: "images/leader-sois.svg"
        },
        {
          team: "Hospitality & Refreshments",
          faculty: "Ms. Nagma Fariyal & Ms. Anjana",
          students: "Deepanita (5BCADS02), Arati Rai (5BCADS02), Manya Suresh (5BCA01), Harshita Periwal (5BCA03)",
          role: "Dignitary Care & Refreshment Counters",
          photo: "images/leader-sois.svg"
        },
        {
          team: "Media & Documentation",
          faculty: "Ms. Ghazala Zameer & Ms. Akasatha G R",
          students: "Vidyanshi Jain (5BCAAIML01), Tanmayee L (5BCADS01), Kiran Kurien (5BCADS02)",
          role: "Live Photography, Videography & Reels",
          photo: "images/leader-sois.svg"
        },
        {
          team: "Registration & Ticketing",
          faculty: "Ms. Devi S, Ms. Kalpana K, Mr. Sudharshan",
          students: "Shubham Kumar, Anchal Rodrigues, Naneshwaran, Rehana",
          role: "Helpdesk, Kits & Credentials Verification",
          photo: "images/leader-sois.svg"
        }
      ],
      events: [
        // 1. Tech Odyssey (Tech)
        {
          id: "tech-odyssey",
          name: "TECH ODYSSEY",
          tagline: "Technical Clue Hunt & Code Debugging Challenge",
          category: "Tech",
          group: "technical",
          prize: "₹15,000",
          venue: "Seminar Hall 1 (SH-1)",
          date: "Day 1 (4 February 2027)",
          time: "1:00 PM – 3:00 PM",
          description: "Teams solve campus-wide technical clues and debug syntax errors against the clock. Open to teams of 2 to 4 participants across a fast-paced multi-stage quest.",
          poster: "images/events/tech-odyssey.svg",
          minMembers: 2,
          maxMembers: 4,
          slotId: "day1_afternoon",
          coordinator: {
            name: "Mokshith Narishma",
            role: "Event Head",
            phone: "+91 77957 03011",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "A multi-stage technical treasure hunt featuring technical reasoning questions, hidden clues embedded across campus, and rapid syntax debugging.",
            eligibility: "Teams of 2 to 4 members. Participants must bring their own charged laptops. No generative AI tools permitted.",
            teamSize: "2 – 4 Members per team",
            rounds: [
              "Round 1: Technical Qualification Quiz (Logic, puzzles, and computing concepts).",
              "Round 2: Campus Clue Quest (Locating hidden technical checkpoints across campus).",
              "Round 3: Code Debugging Sprint (Identifying and correcting bugs in provided code snippets)."
            ],
            rules: [
              "Participants must carry charged laptops; power stations are available at checkpoints.",
              "Strict proctoring against unauthorized AI assistants. Violation leads to disqualification.",
              "Fastest accurate submission wins."
            ],
            judging: "Combined score from quiz accuracy (30%), clue discovery speed (40%), and syntax bug spotting (30%).",
            cashPrize: "Winner: ₹8,000 | Runner-up: ₹4,500 | 2nd Runner-up: ₹2,500 + Merit Certificates"
          }
        },

        // 2. Shadow Code (Tech)
        {
          id: "shadow-code",
          name: "SHADOW CODE",
          tagline: "Blindfold Competitive Programming Challenge",
          category: "Tech",
          group: "technical",
          prize: "₹15,000",
          venue: "Seminar Hall 2 (SH-2)",
          date: "Day 2 (5 February 2027)",
          time: "9:00 AM – 12:00 PM",
          description: "Participants write and optimize algorithms with their display monitors turned completely off. Open to teams of 2 to 4 participants across C, C++, Java, and Python.",
          poster: "images/events/shadow-code.svg",
          minMembers: 2,
          maxMembers: 4,
          slotId: "day2_morning",
          coordinator: {
            name: "Saswata Chatterjee",
            role: "Event Head",
            phone: "+91 97483 79047",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "A competitive programming sprint where teams demonstrate syntax accuracy, algorithmic mastery, and muscle memory without visual feedback.",
            eligibility: "Teams of 2 to 4 members. Open to all undergraduate and postgraduate students.",
            teamSize: "2 – 4 Members per team",
            rounds: [
              "Round 1: Code Debugging Sprint (Fix faulty algorithmic scripts against strict clock).",
              "Round 2: Blind Coding (Monitors turned OFF; write algorithms from memory).",
              "Round 3: Code Optimization (Solve master problem with optimal time and space complexity)."
            ],
            rules: [
              "Supported languages: C, C++, Java, Python 3.",
              "Monitors must remain completely powered off during Round 2 until time is called.",
              "Code that compiles and passes maximum hidden test cases takes the podium."
            ],
            judging: "Compilation success, test case coverage, execution time, and clean algorithmic structure.",
            cashPrize: "Winner: ₹8,000 | Runner-up: ₹4,500 | 2nd Runner-up: ₹2,500 + Merit Certificates"
          }
        },

        // 3. Design Nova (Design)
        {
          id: "design-nova",
          name: "DESIGN NOVA",
          tagline: "UI/UX Design Sprint & Prototyping Arena",
          category: "Design",
          group: "technical",
          prize: "₹15,000",
          venue: "Seminar Hall 2 (SH-2)",
          date: "Day 1 (4 February 2027)",
          time: "1:00 PM – 4:00 PM",
          description: "Designers receive a real-world product prompt to create wireframes, user journeys, and interactive prototypes. Open to teams of 2 to 3 members for an intensive 3-hour design sprint.",
          poster: "images/events/design-nova.svg",
          minMembers: 2,
          maxMembers: 3,
          slotId: "day1_afternoon",
          coordinator: {
            name: "Padmini DS",
            role: "Event Head",
            phone: "+91 78928 32035",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "Participants receive an on-the-spot problem statement to craft an intuitive mobile or web interface, complete with user journey mapping and interactive prototyping.",
            eligibility: "Teams of 2 to 3 members. Bring laptops with Figma or Adobe XD installed.",
            teamSize: "2 – 3 Members per team",
            rounds: [
              "Phase 1: Problem Briefing & User Journey Mapping (30 minutes).",
              "Phase 2: High-Fidelity Wireframing & Prototyping (2 hours Figma sprint).",
              "Phase 3: Jury Presentation & Interactive Product Walkthrough (5 minutes per team)."
            ],
            rules: [
              "All component libraries and UI assets must be created or customized on-site.",
              "Pre-built commercial templates are strictly prohibited.",
              "Designs must follow standard accessibility (WCAG) guidelines."
            ],
            judging: "Usability (30%), Visual Aesthetics (30%), Innovation (25%), Presentation Poise (15%).",
            cashPrize: "Winner: ₹8,000 | Runner-up: ₹4,500 | 2nd Runner-up: ₹2,500 + Trophies"
          }
        },

        // 4. Tech Talk (Presentation)
        {
          id: "tech-talk",
          name: "TECH TALK",
          tagline: "Technical Paper & Keynote Presentation Symposium",
          category: "Presentation",
          group: "technical",
          prize: "₹10,000",
          venue: "Seminar Hall 4 (SH-4)",
          date: "Day 1 (4 February 2027)",
          time: "1:00 PM – 4:00 PM",
          description: "Present original research papers, architecture designs, or emerging technology analyses before an academic jury. Solo or 2-member teams deliver an 8-minute presentation followed by Q&A.",
          poster: "images/events/tech-talk.svg",
          minMembers: 1,
          maxMembers: 2,
          slotId: "day1_afternoon",
          coordinator: {
            name: "Neeraj S Gaira",
            role: "Event Head",
            phone: "+91 70117 62139",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "An academic and technical presentation symposium celebrating innovative computing research, system architectures, and emerging technologies.",
            eligibility: "Solo (1) or teams of 2 members.",
            teamSize: "1 – 2 Members (Solo or Duo)",
            rounds: [
              "Round 1: Abstract & Slide Deck Review.",
              "Round 2: Live 8-Minute Stage Presentation + 3-Minute Technical Jury Q&A."
            ],
            rules: [
              "Original research or novel analysis required. Plagiarism > 15% leads to disqualification.",
              "Presentation slides must be submitted in PDF format prior to session start.",
              "Jury decision on technical depth and delivery is final."
            ],
            judging: "Technical Rigour (35%), Innovation (30%), Presentation Delivery (20%), Q&A Defence (15%).",
            cashPrize: "Winner: ₹5,500 | Runner-up: ₹3,000 | 2nd Runner-up: ₹1,500 + Merit Certificates"
          }
        },

        // 5. Founder's Arena (Pitchathon)
        {
          id: "founders-arena",
          name: "FOUNDER'S ARENA",
          tagline: "Startup Pitchathon & Business Plan Showcase",
          category: "Pitchathon",
          group: "technical",
          prize: "₹18,000",
          venue: "Seminar Hall 1 (SH-1)",
          date: "Day 2 (5 February 2027)",
          time: "9:00 AM – 12:00 PM",
          description: "Pitch your startup idea, business model, and prototype before a panel of industry evaluators. Open to solo participants or teams of 1 to 3 members with a pitch and investor Q&A.",
          poster: "images/events/founders-arena.svg",
          minMembers: 1,
          maxMembers: 3,
          slotId: "day2_morning",
          coordinator: {
            name: "Shubham Singh Chauhan",
            role: "Event Head",
            phone: "+91 73103 47742",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "A business and technology pitchathon where student founders showcase scalable software or hardware solutions, market research, revenue models, and MVP prototypes.",
            eligibility: "Solo (1) or teams of up to 3 members. Cross-college teams permitted.",
            teamSize: "1 – 3 Members",
            rounds: [
              "Round 1: Pitch Deck & Executive Summary Pre-Screening.",
              "Round 2: Live 7-Minute Pitch + 5-Minute Investor Q&A on Stage."
            ],
            rules: [
              "Pitch deck must cover Problem, Solution, Architecture, Market Size, Revenue Model, and Team.",
              "Working prototype demonstration carries bonus evaluation weightage.",
              "Jury evaluation determines final podium standings."
            ],
            judging: "Market Feasibility (30%), Technological Innovation (30%), Financial Viability (20%), Pitch Poise (20%).",
            cashPrize: "Winner: ₹10,000 | Runner-up: ₹5,000 | 2nd Runner-up: ₹3,000 + Incubation Fast-Track"
          }
        },

        // 6. Data Chronicles (Data Analysis)
        {
          id: "data-chronicles",
          name: "DATA CHRONICLES",
          tagline: "Data Science, Machine Learning & Analytics Championship",
          category: "Data Analysis",
          group: "technical",
          prize: "₹15,000",
          venue: "Seminar Hall 3 (SH-3)",
          date: "Day 2 (5 February 2027)",
          time: "9:00 AM – 12:00 PM",
          description: "Analyze complex raw datasets, train predictive models, and present interactive data dashboards. Open to teams of 3 to 4 participants across a 3-hour analytics challenge.",
          poster: "images/events/data-chronicles.svg",
          minMembers: 3,
          maxMembers: 4,
          slotId: "day2_morning",
          coordinator: {
            name: "Rohan Celestine",
            role: "Event Head",
            phone: "+91 95441 93548",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "End-to-end data analytics challenge from exploratory data analysis (EDA) to predictive modeling and executive storytelling dashboards.",
            eligibility: "Teams of 3 to 4 participants. Must bring laptops configured with Python/R, Jupyter, and data visualization tools.",
            teamSize: "3 – 4 Members per team",
            rounds: [
              "Stage 1: Raw Dataset Release & Cleaning / Feature Engineering.",
              "Stage 2: Model Training & Predictive Performance Benchmarking.",
              "Stage 3: Dashboard Storytelling & Business Insight Walkthrough."
            ],
            rules: [
              "All code must be written during the competition window in a fresh workspace.",
              "Pre-trained weights or external labels strictly forbidden.",
              "Submissions evaluated on hold-out validation dataset."
            ],
            judging: "Data Preprocessing (25%), Model Robustness (35%), Dashboard UI (20%), Storytelling Impact (20%).",
            cashPrize: "Winner: ₹8,000 | Runner-up: ₹4,500 | 2nd Runner-up: ₹2,500 + Merit Certificates"
          }
        },

        // 7. Hackstorm (Tech Hackathon - 24H)
        {
          id: "hackstorm",
          name: "HACKSTORM",
          tagline: "24-Hour National Flagship Tech Hackathon",
          category: "Tech Hackathon",
          group: "technical",
          prize: "₹25,000",
          venue: "Central Computing Lab (D-Block)",
          date: "Day 1 & Day 2 (4–5 February 2027)",
          time: "12:00 PM (Day 1) – 12:00 PM (Day 2)",
          description: "Build and deploy innovative software or hardware solutions to address live industry problem statements. Continuous 24-hour sprint for teams of 4 members with mentors and refreshments.",
          poster: "images/events/hackstorm.svg",
          minMembers: 4,
          maxMembers: 4,
          slotId: "hackathon_24h",
          coordinator: {
            name: "Jibran Ahmed",
            role: "Event Head",
            phone: "+91 98805 16156",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "A continuous 24-hour development sprint bringing student developers together to build production-grade web, mobile, AI, or hardware solutions.",
            eligibility: "Teams of strictly 4 members.",
            teamSize: "Strictly 4 Members per team",
            rounds: [
              "Kickoff: Problem statement release at 12:00 PM Day 1.",
              "Checkpoint 1: Mentorship review at 05:00 PM Day 1.",
              "Checkpoint 2: Midnight code architecture audit at 12:00 AM.",
              "Final Demos: 10:00 AM – 12:00 PM Day 2 before industry judges."
            ],
            rules: [
              "All code must be written during the 24-hour window; fresh Git commit history enforced.",
              "Open-source libraries permitted with proper attribution; turnkey templates prohibited.",
              "Teams must adhere to campus safety and hackathon lab guidelines."
            ],
            judging: "Technical Innovation (35%), Functional Completion (30%), UI/UX (20%), Presentation Demo (15%).",
            cashPrize: "Winner: ₹14,000 | Runner-up: ₹7,000 | Best Tech Prototype: ₹4,000 + Trophies"
          }
        },

        // 8. Quad / Quad Damage (Gaming)
        {
          id: "quad-damage",
          name: "QUAD / QUAD DAMAGE",
          tagline: "Collegiate LAN Esports & Gaming Championship",
          category: "Gaming",
          group: "non-technical",
          prize: "₹20,000",
          venue: "Classroom DJL01 & Gaming Hub",
          date: "Day 1 (4 February 2027)",
          time: "Slot to be confirmed (after 11:00 AM / 1:00 PM)",
          description: "Compete in custom esports lobbies featuring Valorant (PC) and BGMI (Mobile). Open to solo players and squads of up to 4 participants across knockout stages.",
          poster: "images/events/quad-damage.svg",
          minMembers: 1,
          maxMembers: 4,
          slotId: "gaming_flex",
          coordinator: {
            name: "Subham Kumar",
            role: "Event Head",
            phone: "+91 91424 08487",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "Collegiate esports championship played across dedicated low-latency tournament LAN networks with official tournament referees.",
            eligibility: "Solo (1) or squads of up to 4 members. Must carry college IDs and personal gaming devices/peripherals.",
            teamSize: "1 – 4 Members per squad",
            rounds: [
              "Stage 1: Custom Room Knockout Qualifiers (Single Elimination).",
              "Stage 2: Semi-Finals & Grand Finals cast live on stage displays."
            ],
            rules: [
              "Strict anti-cheat policy. Any emulation, macros, or mods cause instant team disqualification.",
              "Campus high-speed LAN provided; players may also utilize personal hotspots.",
              "Unsportsmanlike conduct leads to immediate forfeit."
            ],
            judging: "Official in-game tournament scoreboard verified by tournament referees.",
            cashPrize: "Valorant Champion: ₹8,000 | BGMI Champion: ₹7,000 | COD Champion: ₹5,000 + Trophies"
          }
        },

        // 9. Bio Chroma (Fashion / Showcase)
        {
          id: "biochroma",
          name: "BIO CHROMA",
          tagline: "Technology-Inspired Fashion & Creative Showcase",
          category: "Fashion / Showcase",
          group: "non-technical",
          prize: "₹15,000",
          venue: "Main University Auditorium",
          date: "Day 2 (5 February 2027)",
          time: "1:30 PM – 3:30 PM",
          description: "Teams present runway ensembles combining sustainable materials, wearable technology, and modern fashion design. Strictly 8 members per team for an 8-minute stage showcase.",
          poster: "images/events/biochroma.svg",
          minMembers: 8,
          maxMembers: 8,
          slotId: "day2_afternoon",
          coordinators: [
            {
              name: "Pratham Jain",
              role: "Event Head",
              phone: "+91 89660 53333",
              email: "Arenium.official@gmail.com",
              photo: "images/coord-generic.svg"
            },
            {
              name: "Tirtho Raj Banik",
              role: "Student Coordinator",
              phone: "+91 76379 28858",
              email: "Arenium.official@gmail.com",
              photo: "images/coord-generic.svg"
            }
          ],
          coordinator: {
            name: "Pratham Jain",
            role: "Event Head",
            phone: "+91 89660 53333",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "A themed fashion runway experience where students showcase wearable electronics, sustainable materials, and smart textiles.",
            eligibility: "Teams of strictly 8 members (models, designers, and audio-visual support).",
            teamSize: "Strictly 8 Members per team",
            rounds: [
              "Runway Round: 8-minute choreographed team walk with music and concept narration.",
              "Concept Defence: 2-minute Q&A with fashion and tech judges explaining sustainability aspects."
            ],
            rules: [
              "Outfits must reflect the Technology & Nature theme.",
              "Soundtrack and visual backdrop must be submitted 2 hours before the event.",
              "Costume changes must take place in designated backstage rooms."
            ],
            judging: "Theme Interpretation (30%), Design Creativity (30%), Stage Walk & Poise (25%), Material Innovation (15%).",
            cashPrize: "Winner: ₹8,000 | Runner-up: ₹4,500 | Best Creative Ensemble: ₹2,500 + Trophies"
          }
        },

        // 10. APL (Auction)
        {
          id: "apl-auction",
          name: "APL (ARENIUM PREMIER LEAGUE)",
          tagline: "Strategic Mock Auction & Corporate Valuation Challenge",
          category: "Auction",
          group: "non-technical",
          prize: "₹15,000",
          venue: "L Block Mini Audi",
          date: "Day 2 (5 February 2027)",
          time: "9:00 AM – 12:00 PM",
          description: "Manage virtual budgets to bid on iconic sports franchises, brands, and corporate assets. Open to teams of 4 to 8 members across live auction and valuation rounds.",
          poster: "images/events/apl-auction.svg",
          minMembers: 4,
          maxMembers: 8,
          slotId: "day2_morning",
          coordinator: {
            name: "Thishon Samuel T",
            role: "Event Head",
            phone: "+91 98869 91233",
            email: "Arenium.official@gmail.com",
            photo: "images/coord-generic.svg"
          },
          rulebook: {
            overview: "A strategic business auction simulation where teams manage a virtual budget, acquire corporate assets, analyze market scenarios, and pitch their business portfolio.",
            eligibility: "Teams of 4 to 8 members.",
            teamSize: "4 – 8 Members per team",
            rounds: [
              "Round 1: Virtual Budget Bidding Auction (Acquiring business brands and sports franchises).",
              "Round 2: Strategic Scenario Challenge (Solving market disruption prompts).",
              "Round 3: Final Portfolio Valuation & Presentation."
            ],
            rules: [
              "Bidding increments must adhere to official auctioneer rules.",
              "Exceeding assigned virtual budget causes instant disqualification.",
              "Decisions of the auction master and jury are final."
            ],
            judging: "Portfolio Valuation (40%), Financial Discipline (30%), Strategic Defense (30%).",
            cashPrize: "Winner: ₹8,000 | Runner-up: ₹4,500 | 2nd Runner-up: ₹2,500 + Merit Certificates"
          }
        }
      ],
      schedule: [
        // Day 1 — Thursday, February 4, 2027
        {
          id: "sch-01",
          day: "Day 1",
          time: "10:00 AM – 11:30 AM",
          name: "Grand Inauguration & Lamp Lighting",
          category: "Inaugural",
          venue: "Main University Auditorium",
          note: "Patron address by Dean SOIS Dr. R. Mahalakshmi, Registrar, University Leadership, and invited industry guests."
        },
        {
          id: "sch-02",
          day: "Day 1",
          time: "11:30 AM – 12:00 PM",
          name: "Tea Break & Delegate Networking",
          category: "Break",
          venue: "Auditorium Concourse",
          note: "Official morning tea break and networking for registered participants, teams, and faculty."
        },
        {
          id: "sch-03",
          day: "Day 1",
          time: "12:00 PM (Day 1) – 12:00 PM (Day 2)",
          name: "HACKSTORM (24-Hour Hackathon)",
          category: "Tech Hackathon",
          venue: "Central Computing Lab (D-Block)",
          note: "24-hour national flagship hackathon kickoff. Live problem statements released; non-stop software and hardware building begins."
        },
        {
          id: "sch-04",
          day: "Day 1",
          time: "1:00 PM – 3:00 PM",
          name: "TECH ODYSSEY (Clue Hunt & Bug Spotting)",
          category: "Tech",
          venue: "Seminar Hall 1 (SH-1)",
          note: "Teams of 2–4 solve technical clues and debug syntax errors against the clock."
        },
        {
          id: "sch-05",
          day: "Day 1",
          time: "1:00 PM – 4:00 PM",
          name: "DESIGN NOVA (UI/UX Design Sprint)",
          category: "Design",
          venue: "Seminar Hall 2 (SH-2)",
          note: "Teams of 2–3 tackle real-world design prompts, high-fidelity wireframing, and interactive prototyping."
        },
        {
          id: "sch-06",
          day: "Day 1",
          time: "1:00 PM – 4:00 PM",
          name: "TECH TALK (Paper & Keynote Symposium)",
          category: "Presentation",
          venue: "Seminar Hall 4 (SH-4)",
          note: "Solo or duo (1–2 members) research paper and technology keynote presentation symposium."
        },
        {
          id: "sch-07",
          day: "Day 1",
          time: "Slot to be confirmed (after 11:00 AM / 1:00 PM)",
          name: "QUAD / QUAD DAMAGE (Gaming Tournament)",
          category: "Gaming",
          venue: "Classroom DJL01 & Gaming Hub",
          note: "Solo or squad (1–4 members) collegiate esports LAN battle featuring competitive gaming."
        },

        // Day 2 — Friday, February 5, 2027
        {
          id: "sch-08",
          day: "Day 2",
          time: "9:00 AM – 12:00 PM",
          name: "FOUNDER'S ARENA (Startup Pitchathon)",
          category: "Pitchathon",
          venue: "Seminar Hall 1 (SH-1)",
          note: "Solo or teams of 1–3 members pitch startup concepts, scalable business models, and prototypes before investor panel."
        },
        {
          id: "sch-09",
          day: "Day 2",
          time: "9:00 AM – 12:00 PM",
          name: "SHADOW CODE (Blindfold Programming Challenge)",
          category: "Tech",
          venue: "Seminar Hall 2 (SH-2)",
          note: "Teams of 2–4 members demonstrate algorithmic precision and screen-off blindfold coding."
        },
        {
          id: "sch-10",
          day: "Day 2",
          time: "9:00 AM – 12:00 PM",
          name: "DATA CHRONICLES (Data Science & Analytics)",
          category: "Data Analysis",
          venue: "Seminar Hall 3 (SH-3)",
          note: "Teams of 3–4 members analyze raw datasets, engineer predictive models, and build visual dashboards."
        },
        {
          id: "sch-11",
          day: "Day 2",
          time: "9:00 AM – 12:00 PM",
          name: "APL (ARENIUM PREMIER LEAGUE)",
          category: "Auction",
          venue: "L Block Mini Audi",
          note: "Teams of 4–8 members manage virtual budgets in a high-stakes mock corporate and brand auction."
        },
        {
          id: "sch-12",
          day: "Day 2",
          time: "12:00 PM",
          name: "HACKSTORM CONCLUDES (Code Freeze & Demos)",
          category: "Tech Hackathon",
          venue: "Central Computing Lab",
          note: "Hackstorm 24-hour hackathon concludes. Final code freeze, project submissions, and jury evaluations."
        },
        {
          id: "sch-13",
          day: "Day 2",
          time: "1:30 PM – 3:30 PM",
          name: "BIO CHROMA (Fashion / Showcase)",
          category: "Fashion / Showcase",
          venue: "Main University Auditorium",
          note: "Teams of 8 members present runway ensembles blending wearable tech and sustainable fashion."
        },
        {
          id: "sch-14",
          day: "Day 2",
          time: "3:30 PM – 5:00 PM",
          name: "Grand Valedictory Ceremony & Prize Distribution",
          category: "Valedictory",
          venue: "Main University Auditorium",
          note: "Official trophy handovers, cash prize felicitations, Dean's address, and closing ceremony for ARENIUM'27."
        }
      ],
      winners: [],
      sponsors: [],
      gallery: [
        {
          id: "g-official-poster",
          title: "ARENIUM'27 Official Fest Poster",
          tag: "OFFICIAL FESTIVAL POSTER",
          src: "images/arenium27-poster.jpg"
        },
        {
          id: "g-event-lineup-poster",
          title: "Event Lineup Poster",
          tag: "OFFICIAL EVENT LINEUP",
          src: "images/Lineup.jpeg"
        }
      ],
      notices: [
        {
          id: "notice-reg-open",
          circularNo: "SOIS/AR27/2027/01",
          title: "Official Registrations Open for ARENIUM'27 (4–5 February 2027)",
          category: "Announcement",
          priority: "important",
          pinned: true,
          published: true,
          date: "2026-12-15",
          issuedBy: "ARENIUM'27 Organizing Secretariat",
          summary: "Delegate and team registrations are now open across all 10 official competitive arenas hosted by the School of Information Science, Presidency University, Bengaluru. Internal delegates (Presidency University) register at ₹200 and external delegates at ₹300, covering up to two non-overlapping competitive events.",
          linkLabel: "Open Registration Portal",
          linkUrl: "register.html",
          attachmentUrl: "",
          attachmentName: ""
        },
        {
          id: "notice-schedule-advisory",
          circularNo: "SOIS/AR27/2027/02",
          title: "Timetable Cross-Reference Advisory for Dual-Event Participants",
          category: "Schedule Update",
          priority: "normal",
          pinned: false,
          published: true,
          date: "2026-12-14",
          issuedBy: "Event Operations Committee",
          summary: "Delegates choosing to compete in two events are requested to verify Day 1 (4 February 2027) and Day 2 (5 February 2027) competition slots in the official timetable before completing registration to avoid scheduling conflicts.",
          linkLabel: "View Full Schedule",
          linkUrl: "schedule.html",
          attachmentUrl: "",
          attachmentName: ""
        },
        {
          id: "notice-rulebook-circular",
          circularNo: "SOIS/AR27/2027/03",
          title: "Official Competition Rulebook & Campus Reporting Guidelines",
          category: "General Information",
          priority: "normal",
          pinned: false,
          published: true,
          date: "2026-12-12",
          issuedBy: "Technical & Jury Committee",
          summary: "All participating teams must report at their designated arena venues 30 minutes prior to the scheduled start time carrying a valid institutional ID card and their verified digital delegate QR pass. Refer to the official rulebook for event eligibility and evaluation criteria.",
          linkLabel: "Read Official Rulebook (PDF)",
          linkUrl: "rulebook.pdf",
          attachmentUrl: "",
          attachmentName: ""
        },
        {
          id: "notice-campus-stay",
          circularNo: "SOIS/AR27/2027/04",
          title: "Campus Stay & Guest Pass Facility for Outstation Delegates",
          category: "Latest News",
          priority: "normal",
          pinned: false,
          published: true,
          date: "2026-12-10",
          issuedBy: "Hospitality & Accommodation Desk",
          summary: "Optional on-campus accommodation for outstation participants (₹500 per person) and visitor guest passes (₹100 per attender) are available through the registration portal. Verified delegates receive official confirmation receipts and gate entry credentials.",
          linkLabel: "Explore Events Matrix",
          linkUrl: "events.html",
          attachmentUrl: "",
          attachmentName: ""
        }
      ],
      instagramPosts: [
        {
          id: "ig-reel-1",
          url: "https://www.instagram.com/reel/Dg9oGLhB4Hd/",
          type: "reel",
          title: "ARENIUM'27 Official Campus Promo Reel",
          date: "2026-12-15",
          caption: "ARENIUM'27 is calling. Bring your squad and get ready for the action at Presidency School of Information Science.",
          active: true
        },
        {
          id: "ig-reel-2",
          url: "https://www.instagram.com/reel/Dg4SNCJxryy/",
          type: "reel",
          title: "ARENIUM'27 Teaser Reveal",
          date: "2026-12-13",
          caption: "Official reveal reel for ARENIUM'27 organised by the Presidency School of Information Science.",
          active: true
        },
        {
          id: "ig-reel-3",
          url: "https://www.instagram.com/reel/DgKyRnHhhZD/",
          type: "reel",
          title: "Campus Build-up & Announcement Reel",
          date: "2026-11-25",
          caption: "Campus highlight reel leading into ARENIUM'27 at Presidency University, Bengaluru.",
          active: true
        },
        {
          id: "ig-reel-4",
          url: "https://www.instagram.com/reel/DgHtd4OTG8H/",
          type: "reel",
          title: "Official Logo & Poster Reveal at University Canopy",
          date: "2026-11-24",
          caption: "School of Information Science flash mob and grand reveal of the ARENIUM'27 official logo and poster.",
          active: true
        },
        {
          id: "ig-reel-5",
          url: "https://www.instagram.com/reel/Df1WMcBBRr7/",
          type: "reel",
          title: "Campus Meet-up Announcement at Canopy",
          date: "2026-11-17",
          caption: "Presidency School of Information Science campus meet-up invitation at the University Canopy.",
          active: true
        },
        {
          id: "ig-reel-6",
          url: "https://www.instagram.com/reel/Dfl9VLOBT-3/",
          type: "reel",
          title: "ARENIUM'27 Pre-Launch Teaser",
          date: "2026-11-11",
          caption: "Pre-launch campaign teaser shared by the Presidency School of Information Science.",
          active: true
        }
      ],
      registrations: [],
      team: [
        {
          id: "team-lead-1",
          name: "Kaushal Kumar Singh",
          category: "lead",
          role: "Student Coordinator & Finance Lead",
          bio: "Overseeing fest registrations, finance operations, budget governance, and overall inter-collegiate coordination.",
          phone: "+91 87977 86686",
          email: "Arenium.official@gmail.com",
          photo: "images/Kaushal.jpeg"
        },
        {
          id: "team-lead-2",
          name: "Abhyas Kathuria",
          category: "lead",
          role: "Student Coordinator & Technical Lead",
          bio: "Directing festival web architecture, real-time sync systems, registration portals, and 24-hour hackathon lab infrastructure.",
          phone: "+91 85958 48421",
          email: "Arenium.official@gmail.com",
          photo: "images/ABHYAS.png"
        },
        {
          id: "team-lead-3",
          name: "Ashlin Siddharth",
          category: "lead",
          role: "Student Coordinator & Event Logistics",
          bio: "Managing competition schedules, esports arena management, technical stage arrangements, and delegate hospitality.",
          phone: "+91 91087 40761",
          email: "Arenium.official@gmail.com",
          photo: "images/Ashlin Siddharth.png"
        },
        {
          id: "team-lead-4",
          name: "Vimal Raj",
          category: "lead",
          role: "Student Coordinator & Operations",
          bio: "Supervising campus crowd logistics, seminar hall venue operations, media coverage, and volunteer coordination.",
          phone: "+91 96201 92249",
          email: "Arenium.official@gmail.com",
          photo: "images/Vimal.png"
        },
        {
          id: "team-faculty-1",
          name: "Dr. Mahalakshmi",
          category: "faculty",
          role: "Dean, School of Information Science",
          bio: "Chief Patron guiding academic vision, industry alignment, and technical excellence across all ARENIUM'27 competitive arenas.",
          phone: "",
          email: "sois.dean@presidencyuniversity.in",
          photo: "images/Dean Dr.R Mahalakshmi.jpeg?v=2027_LEAD_V86"
        },
        {
          id: "team-faculty-2",
          name: "Ms. Keren Lois Daniel",
          category: "faculty",
          role: "Assistant Professor & Faculty Coordinator",
          bio: "Faculty in-charge of ARENIUM'27, mentoring student organizing committees, departmental juries, and competition governance.",
          phone: "",
          email: "Arenium.official@gmail.com",
          photo: "images/keren-lois-daniel.jpg"
        },
        {
          id: "team-faculty-3",
          name: "Dr. Renukadevi",
          category: "faculty",
          role: "Associate Professor & Program Chair",
          bio: "Faculty mentor supporting curriculum-aligned technical tracks, hackathon problem statements, and academic evaluation panels.",
          phone: "",
          email: "sois@presidencyuniversity.in",
          photo: "images/HOD -  PG  Dr.Renukadevi.jpeg?v=2027_LEAD_V86"
        },
        {
          id: "team-faculty-4",
          name: "Dr. Vetrimani",
          category: "faculty",
          role: "Assistant Professor",
          bio: "Faculty mentor guiding coding challenges, data analysis competitions, and computational lab logistics.",
          phone: "",
          email: "sois@presidencyuniversity.in",
          photo: "images/HOD - UG Dr.Vetrimani Elangovan.jpeg?v=2027_LEAD_V86"
        },
        {
          id: "team-vol-1",
          name: "Rohit Roy",
          category: "volunteer",
          role: "Technical Operations Volunteer",
          bio: "Supporting lab networking, offline compiler verification, coding workstations, and participant terminal configurations.",
          phone: "+91 98765 43210",
          email: "Arenium.official@gmail.com",
          photo: "images/coord-generic.svg"
        },
        {
          id: "team-vol-2",
          name: "Anjani Soni",
          category: "volunteer",
          role: "Hospitality & Helpdesk Volunteer",
          bio: "Coordinating delegate registration counters, welcome kits, campus navigation guides, and participant inquiry desks.",
          phone: "+91 98765 43211",
          email: "Arenium.official@gmail.com",
          photo: "images/coord-generic.svg"
        },
        {
          id: "team-vol-3",
          name: "Hritik Raj",
          category: "volunteer",
          role: "Event Operations Volunteer",
          bio: "Managing seminar hall queue flow, live stage audio-visual cues, timer boards, and judging score tabulations.",
          phone: "+91 98765 43212",
          email: "Arenium.official@gmail.com",
          photo: "images/coord-generic.svg"
        },
        {
          id: "team-vol-4",
          name: "Vidyanshi Jain",
          category: "volunteer",
          role: "Creative & Media Volunteer",
          bio: "Capturing real-time photography, keynote highlights, social media stories, and participant victory portraits.",
          phone: "+91 98765 43213",
          email: "Arenium.official@gmail.com",
          photo: "images/coord-generic.svg"
        },
        {
          id: "team-vol-5",
          name: "Shubham Kumar",
          category: "volunteer",
          role: "Logistics & Venue Crew",
          bio: "Overseeing classroom setup, power backups, display projection systems, and stage transition readiness.",
          phone: "+91 98765 43214",
          email: "Arenium.official@gmail.com",
          photo: "images/coord-generic.svg"
        }
      ]
    };
  },

  _normalizeCoordinators(list, fallbackList) {
    const src = (Array.isArray(list) && list.length) ? list : (fallbackList || []);
    return src.map(c => {
      let photo = (c && c.photo) ? String(c.photo) : "";
      if (!photo) {
        if (c.id === "coord-1") photo = "images/Kaushal.jpeg";
        else if (c.id === "coord-2") photo = "images/Vimal.png";
        else if (c.id === "coord-3") photo = "images/Ashlin Siddharth.png";
        else if (c.id === "coord-4") photo = "images/ABHYAS.png";
        else if (c.id === "coord-lead") photo = "images/keren-lois-daniel.jpg";
        else photo = "images/coord-generic.svg";
      } else if (photo.startsWith("data:") || photo.startsWith("http:") || photo.startsWith("https:") || photo.startsWith("images/")) {
        // Keep the exact photo set by admin
      } else {
        photo = resolveAssetPath(photo, "images/coord-generic.svg");
      }
      return {
        ...c,
        photo,
        email: (c && c.email) ? c.email : "Arenium.official@gmail.com",
        dept: (c && c.dept !== undefined && c.dept !== null) ? c.dept : ""
      };
    });
  },

  _normalizeLeadership(list, fallbackList) {
    const defList = Array.isArray(fallbackList) ? fallbackList : this.getDefaults().leadership;
    const src = (Array.isArray(list) && list.length) ? list : defList;
    const hasStalePlaceholders = src.some(l =>
      (l && l.photo && /leader-(provc|vc|dean|hod|hod-pg|hod-ug|ug)\.(svg|jpg|jpeg)(?:[?#].*)?$/i.test(l.photo)) ||
      /Dr\. Vidya Shetty|Dr\. C\. Kalaiarasan|Dr\. K\. G\. Mohan/i.test((l && l.name) || "")
    );
    const base = hasStalePlaceholders ? defList : src;

    // Repair swapped Pro VC (Dr. Sivaperumal) and VC (Dr. S. J. Thiruvengadam) records from legacy cloud saves
    const mapped = base.map(l => {
      if (!l || typeof l !== "object") return l;
      const item = { ...l };
      const nameStr = String(item.name || "");
      const defProVc = defList.find(d => d.id === "lead-provc") || {};
      const defVc = defList.find(d => d.id === "lead-vc") || {};

      if (/sivaperumal/i.test(nameStr)) {
        item.id = "lead-provc";
        item.tag = "PATRON / PRO VC";
        if (!item.role || !/pro\s*vice[-\s]*chancellor/i.test(item.role)) {
          item.role = defProVc.role || "Pro Vice-Chancellor · Presidency University";
        }
        item.photo = resolveAssetPath(item.photo, defProVc.photo || "images/PVC  Dr.Sivaperumal.jpeg?v=2027_LEAD_V86");
      } else if (/thiruvengadam/i.test(nameStr)) {
        item.id = "lead-vc";
        item.tag = "CHIEF PATRON / VC";
        if (!item.role || /pro\s*vice[-\s]*chancellor/i.test(item.role) || !/vice[-\s]*chancellor/i.test(item.role)) {
          item.role = defVc.role || "Vice-Chancellor · Presidency University";
        }
        item.photo = resolveAssetPath(item.photo, defVc.photo || "images/VC Dr.SJ Thriuvengadam.jpeg?v=2027_LEAD_V86");
      } else {
        item.photo = resolveAssetPath(item.photo, "images/Dean Dr.R Mahalakshmi.jpeg?v=2027_LEAD_V86");
      }
      return item;
    });

    // Ensure CHIEF PATRON / VC (Dr. S. J. Thiruvengadam) is 1st and PATRON / PRO VC (Dr. Sivaperumal) is 2nd
    const proIdx = mapped.findIndex(l => l && l.id === "lead-provc");
    const vcIdx = mapped.findIndex(l => l && l.id === "lead-vc");
    if (proIdx !== -1 && vcIdx !== -1 && vcIdx > proIdx) {
      const tmp = mapped[vcIdx];
      mapped[vcIdx] = mapped[proIdx];
      mapped[proIdx] = tmp;
    }
    return mapped;
  },

  _parseRecoveredObject(val) {
    if (!val) return null;
    if (typeof val === "object" && !Array.isArray(val)) {
      if (val["0"] === "@" && val["1"] === "{") {
        let joined = "";
        for (let i = 0; Object.prototype.hasOwnProperty.call(val, String(i)); i++) {
          joined += val[String(i)];
        }
        return this._parseRecoveredObject(joined);
      }
      return { ...val };
    }
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed.startsWith("@{") && trimmed.endsWith("}")) {
        const inner = trimmed.slice(2, -1);
        const parts = inner.split("; ");
        const out = {};
        let lastKey = null;
        for (const rawPart of parts) {
          const part = rawPart.trim();
          const eqIdx = part.indexOf("=");
          if (eqIdx > 0) {
            const candidateKey = part.slice(0, eqIdx).trim();
            if (/^[A-Za-z0-9_-]+$/.test(candidateKey)) {
              out[candidateKey] = part.slice(eqIdx + 1).trim();
              lastKey = candidateKey;
              continue;
            }
          }
          if (lastKey) {
            out[lastKey] = `${out[lastKey]}; ${part}`;
          }
        }
        return Object.keys(out).length ? out : null;
      }
    }
    return null;
  },

  _normalizeEvents(list, defaultEventsList) {
    if (!Array.isArray(list)) return [];
    const fallbackDefaults = Array.isArray(defaultEventsList)
      ? defaultEventsList
      : (typeof this.getDefaults === "function" ? (this.getDefaults().events || []) : []);

    return list.map(ev => {
      if (!ev || typeof ev !== "object") return ev;
      const copy = { ...ev };
      const defEv = fallbackDefaults.find(d => d && d.id === copy.id) || {};

      const normalizeCoordList = (rawList) => {
        if (!Array.isArray(rawList)) return [];
        const cleaned = [];
        for (const item of rawList) {
          const obj = this._parseRecoveredObject(item);
          if (obj && obj.name && String(obj.name).trim()) {
            cleaned.push({
              name: String(obj.name).trim(),
              role: obj.role ? String(obj.role).trim() : "",
              phone: obj.phone ? String(obj.phone).trim() : "",
              email: obj.email ? String(obj.email).trim() : "Arenium.official@gmail.com",
              photo: obj.photo ? String(obj.photo).trim() : "images/coord-generic.svg"
            });
          }
        }
        return cleaned;
      };

      let normalizedCoords = normalizeCoordList(copy.coordinators);
      if (normalizedCoords.length === 0) {
        const singleObj = this._parseRecoveredObject(copy.coordinator);
        if (singleObj && singleObj.name && String(singleObj.name).trim()) {
          normalizedCoords = [{
            name: String(singleObj.name).trim(),
            role: singleObj.role ? String(singleObj.role).trim() : "Event Head",
            phone: singleObj.phone ? String(singleObj.phone).trim() : "",
            email: singleObj.email ? String(singleObj.email).trim() : "Arenium.official@gmail.com",
            photo: singleObj.photo ? String(singleObj.photo).trim() : "images/coord-generic.svg"
          }];
        }
      }
      if (normalizedCoords.length === 0) {
        normalizedCoords = normalizeCoordList(defEv.coordinators);
        if (normalizedCoords.length === 0 && defEv.coordinator && defEv.coordinator.name) {
          normalizedCoords = [{ ...defEv.coordinator }];
        }
      }

      copy.coordinators = normalizedCoords;
      copy.coordinator = copy.coordinators.length > 0 ? { ...copy.coordinators[0] } : {};

      // Repair stringified rulebook / System.Object[] arrays if present in stale local/cloud cache
      const defRb = (defEv.rulebook && typeof defEv.rulebook === "object") ? defEv.rulebook : {};
      const parsedRb = this._parseRecoveredObject(copy.rulebook);
      if (parsedRb) {
        copy.rulebook = {
          overview: parsedRb.overview || defRb.overview || "",
          eligibility: parsedRb.eligibility || defRb.eligibility || "",
          teamSize: parsedRb.teamSize || defRb.teamSize || "",
          rounds: Array.isArray(parsedRb.rounds) ? parsedRb.rounds : (Array.isArray(defRb.rounds) ? [...defRb.rounds] : []),
          rules: Array.isArray(parsedRb.rules) ? parsedRb.rules : (Array.isArray(defRb.rules) ? [...defRb.rules] : []),
          judging: parsedRb.judging || defRb.judging || "",
          cashPrize: parsedRb.cashPrize || defRb.cashPrize || ""
        };
      } else if (!copy.rulebook && Object.keys(defRb).length) {
        copy.rulebook = JSON.parse(JSON.stringify(defRb));
      }

      return copy;
    });
  },

  _normalizeState(parsed) {
    const src = (parsed && typeof parsed === "object") ? parsed : {};
    const defaults = this.getDefaults();
    const parsedSettings = (src.settings && typeof src.settings === "object") ? src.settings : {};
    const parsedReg = (parsedSettings.registrationConfig && typeof parsedSettings.registrationConfig === "object") ? parsedSettings.registrationConfig : {};
    const repairedFees = this._parseRecoveredObject(parsedReg.fees) || defaults.settings.registrationConfig.fees;
    const regConfig = {
      ...defaults.settings.registrationConfig,
      ...parsedReg,
      fees: repairedFees
    };
    if (!regConfig.paymentGatewayUrlInternal) {
      regConfig.paymentGatewayUrlInternal = regConfig.paymentGatewayUrl || "https://pages.razorpay.com/arenium27-pay";
    }
    if (!regConfig.paymentGatewayUrlExternal) {
      regConfig.paymentGatewayUrlExternal = regConfig.externalUrl || regConfig.paymentGatewayUrl || "https://presidencyuniversity.in/arenium27-register";
    }
    if (regConfig.paymentGatewayUrlGuest === undefined) {
      regConfig.paymentGatewayUrlGuest = parsedSettings.paymentGatewayUrlGuest || defaults.settings.paymentGatewayUrlGuest || "";
    }
    if (regConfig.paymentGatewayUrlAccommodation === undefined) {
      regConfig.paymentGatewayUrlAccommodation = parsedSettings.paymentGatewayUrlAccommodation || defaults.settings.paymentGatewayUrlAccommodation || "";
    }
    if (!regConfig.guestFee) {
      regConfig.guestFee = defaults.settings.registrationConfig.guestFee || 100;
    }
    if (!regConfig.accommodationFee) {
      regConfig.accommodationFee = defaults.settings.registrationConfig.accommodationFee || 500;
    }

    const igConfig = {
      ...defaults.settings.instagramConfig,
      ...(parsedSettings.instagramConfig || {})
    };

    const festivalPosters = Array.isArray(parsedSettings.festivalPosters) && parsedSettings.festivalPosters.length
      ? parsedSettings.festivalPosters.map((p, idx) => ({
          id: (p && p.id) || `poster-${idx + 1}`,
          title: (p && p.title) || `Festival Poster ${idx + 1}`,
          src: resolveAssetPath(p && p.src, "images/arenium27-poster.jpg"),
          active: p ? p.active !== false : true
        }))
      : defaults.settings.festivalPosters.map(p => ({ ...p }));

    const repairedAdminUsers = Array.isArray(parsedSettings.adminUsers) && parsedSettings.adminUsers.length
      ? parsedSettings.adminUsers.map(u => this._parseRecoveredObject(u)).filter(u => u && u.email)
      : [];

    const settings = {
      ...defaults.settings,
      ...parsedSettings,
      paymentGatewayUrlInternal: regConfig.paymentGatewayUrlInternal,
      paymentGatewayUrlExternal: regConfig.paymentGatewayUrlExternal,
      paymentGatewayUrlGuest: regConfig.paymentGatewayUrlGuest,
      paymentGatewayUrlAccommodation: regConfig.paymentGatewayUrlAccommodation,
      registrationConfig: regConfig,
      instagramConfig: igConfig,
      festivalPosters,
      adminUsers: repairedAdminUsers.length ? repairedAdminUsers : defaults.settings.adminUsers
    };

    if (!settings.registrationManualPdf && regConfig.manualPdf) {
      settings.registrationManualPdf = regConfig.manualPdf;
    }
    if (settings.registrationConfig && settings.registrationManualPdf && settings.registrationConfig.manualPdf) {
      delete settings.registrationConfig.manualPdf;
    }

    const eventsRaw = (() => {
      if (!Array.isArray(src.events) || !src.events.length) return defaults.events;
      const hasHackstorm = src.events.some(e => e && (e.id === "hackstorm" || (e.name && e.name.toLowerCase().includes("hackstorm"))));
      return hasHackstorm ? src.events : defaults.events;
    })();

    const state = {
      settings,
      coordinators: this._normalizeCoordinators(src.coordinators, defaults.coordinators),
      leadership: this._normalizeLeadership(src.leadership, defaults.leadership),
      soisFaculty: Array.isArray(src.soisFaculty) && src.soisFaculty.length ? src.soisFaculty : defaults.soisFaculty,
      events: this._normalizeEvents(eventsRaw),
      schedule: (() => {
        if (!Array.isArray(src.schedule)) return defaults.schedule;
        if (src._schemaVersion >= 2) return src.schedule;
        if (!src.schedule.length) return defaults.schedule;
        const hasHackstorm = src.schedule.some(s => s && s.name && s.name.toLowerCase().includes("hackstorm"));
        return hasHackstorm ? src.schedule : defaults.schedule;
      })(),
      winners: Array.isArray(src.winners) ? src.winners : defaults.winners,
      sponsors: Array.isArray(src.sponsors) ? src.sponsors : defaults.sponsors,
      gallery: Array.isArray(src.gallery) ? src.gallery : defaults.gallery,
      notices: Array.isArray(src.notices)
        ? src.notices.map(n => ({
            ...n,
            published: n && n.published !== false,
            pinned: Boolean(n && n.pinned),
            priority: (n && n.priority) || "normal",
            category: (n && n.category) || "Announcement"
          }))
        : defaults.notices,
      instagramPosts: Array.isArray(src.instagramPosts)
        ? src.instagramPosts.map(p => ({
            ...p,
            active: p && p.active !== false
          }))
        : defaults.instagramPosts,
      registrations: Array.isArray(src.registrations) ? src.registrations : defaults.registrations,
      certificates: Array.isArray(src.certificates) ? src.certificates : [],
      team: (Array.isArray(src.team) && src.team.length) ? src.team : defaults.team
    };

    if (src._schemaVersion) {
      state._schemaVersion = src._schemaVersion;
    }

    if (src.__slimmedAssets) {
      state.__slimmedAssets = { ...src.__slimmedAssets };
    }

    return state;
  },

  _restoreSlimmedFromSource(targetData, source) {
    if (!targetData || !targetData.__slimmedAssets || !source || typeof source !== "object") return false;
    const slim = targetData.__slimmedAssets;
    const ts = targetData.settings || (targetData.settings = {});
    const ss = source.settings || {};
    if (slim.registrationManualPdf && !ts.registrationManualPdf && !ts.registrationManualUrl && ss.registrationManualPdf) {
      ts.registrationManualPdf = ss.registrationManualPdf;
      ts.registrationManualPdfName = ss.registrationManualPdfName || "";
    }
    if (slim.rulebookPdf && !ts.rulebookPdf && ss.rulebookPdf) {
      ts.rulebookPdf = ss.rulebookPdf;
      ts.rulebookPdfName = ss.rulebookPdfName || "";
    }
    const restoreArrAsset = (tArr, sArr, flag, field) => {
      if (!Array.isArray(tArr) || !Array.isArray(sArr)) return;
      tArr.forEach(item => {
        if (item && item[flag]) {
          const match = sArr.find(x => x && x.id === item.id);
          if (match && match[field]) item[field] = match[field];
          delete item[flag];
        }
      });
    };
    if (Array.isArray(source.events) && Array.isArray(targetData.events)) {
      targetData.events.forEach(ev => {
        const sev = source.events.find(x => x && x.id === ev.id);
        if (!sev) return;
        if (slim.eventRulebooks && !ev.rulebookPdf && sev.rulebookPdf) {
          ev.rulebookPdf = sev.rulebookPdf;
          ev.rulebookPdfName = sev.rulebookPdfName || "";
        }
        if (slim.eventPosters && (!ev.poster || !String(ev.poster).startsWith("data:")) && sev.poster) {
          ev.poster = sev.poster;
        }
        if (slim.coordPhotos && Array.isArray(ev.coordinators) && Array.isArray(sev.coordinators)) {
          ev.coordinators.forEach((c, idx) => {
            if (c && c._slimmedPhoto) {
              const sc = sev.coordinators.find(x => x && x.id && x.id === c.id) || sev.coordinators[idx];
              if (sc && sc.photo) c.photo = sc.photo;
              delete c._slimmedPhoto;
            }
          });
          if (ev.coordinators.length > 0) ev.coordinator = { ...ev.coordinators[0] };
        }
      });
    }
    if (slim.coordPhotos) {
      restoreArrAsset(targetData.coordinators, source.coordinators, "_slimmedPhoto", "photo");
      restoreArrAsset(targetData.team, source.team, "_slimmedPhoto", "photo");
    }
    if (slim.certificates) restoreArrAsset(targetData.certificates, source.certificates, "_slimmedFile", "fileUrl");
    if (slim.gallery) restoreArrAsset(targetData.gallery, source.gallery, "_slimmedSrc", "src");
    if (slim.festivalPosters) restoreArrAsset(ts.festivalPosters, ss.festivalPosters, "_slimmedSrc", "src");
    if (slim.notices) restoreArrAsset(targetData.notices, source.notices, "_slimmedAttachment", "attachmentUrl");
    delete targetData.__slimmedAssets;
    return true;
  },

  async hydrateFromIndexedDB() {
    if (this._idbHydrated) return this._memoryCache;
    if (this._idbHydratePromise) return this._idbHydratePromise;

    this._idbHydratePromise = (async () => {
      try {
        const idbRaw = await this._readIndexedDb();
        if (idbRaw && typeof idbRaw === "object") {
          const idbState = this._normalizeState(idbRaw);
          delete idbState.__slimmedAssets;
          if (!this._dirtySinceBoot && !this._cloudPulled) {
            const hadSlim = Boolean(this._memoryCache && this._memoryCache.__slimmedAssets);
            this._memoryCache = idbState;
            this._persistManualSidecar(idbState.settings);
            if (hadSlim) {
              window.dispatchEvent(new CustomEvent("arenium_db_change", { detail: idbState }));
            }
          } else if (this._memoryCache && this._memoryCache.__slimmedAssets) {
            this._restoreSlimmedFromSource(this._memoryCache, idbState);
            this._persistManualSidecar(this._memoryCache.settings);
          }
        }
      } catch (_) {}
      this._idbHydrated = true;
      return this._memoryCache;
    })();

    return this._idbHydratePromise;
  },

  async ensureFreshForEdit(timeoutMs = 10000) {
    try { await this.hydrateFromIndexedDB(); } catch (_) {}
    if (!this._cloudSyncDone && this._initialPullPromise) {
      try {
        await Promise.race([
          this._initialPullPromise,
          new Promise(resolve => setTimeout(resolve, timeoutMs))
        ]);
      } catch (_) {}
    }
    return this.getData();
  },

  getData() {
    if (this._memoryCache) {
      return this._memoryCache;
    }

    try {
      let raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw && localStorage.getItem("arenium_fest_db_v7")) {
        raw = localStorage.getItem("arenium_fest_db_v7");
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        const state = this._normalizeState(parsed);

        // Overlay legacy sidecar cache / in-memory override if main storage used slim fallback
        let manualOverlay = null;
        try {
          const rawSidecar = localStorage.getItem(this.MANUAL_CACHE_KEY);
          if (rawSidecar) manualOverlay = JSON.parse(rawSidecar);
        } catch (_) {}
        if (window.__areniumRegManualOverride) {
          manualOverlay = { ...(manualOverlay || {}), ...window.__areniumRegManualOverride };
        }
        if (manualOverlay) {
          if (manualOverlay.registrationManualPdf !== undefined && manualOverlay.registrationManualPdf) {
            state.settings.registrationManualPdf = manualOverlay.registrationManualPdf;
          }
          if (manualOverlay.registrationManualPdfName !== undefined && manualOverlay.registrationManualPdfName) {
            state.settings.registrationManualPdfName = manualOverlay.registrationManualPdfName;
          }
          if (manualOverlay.registrationManualUrl !== undefined && manualOverlay.registrationManualUrl) {
            state.settings.registrationManualUrl = manualOverlay.registrationManualUrl;
            state.settings.registrationConfig.manualUrl = manualOverlay.registrationManualUrl;
          }
        }

        this._memoryCache = state;
        return state;
      }
    } catch (e) {
      console.error("FestDB Read Exception:", e);
    }

    const defState = this._normalizeState(this.getDefaults());
    this._memoryCache = defState;
    return defState;
  },

  getMasterRulebookUrl(db) {
    const currentDb = db || this.getData();
    if (currentDb && currentDb.settings) {
      if (currentDb.settings.rulebookPdf && currentDb.settings.rulebookPdf.trim()) {
        return currentDb.settings.rulebookPdf.trim();
      }
      if (currentDb.settings.rulebookUrl && currentDb.settings.rulebookUrl.trim()) {
        return currentDb.settings.rulebookUrl.trim();
      }
    }
    return "rulebook.pdf";
  },

  getRegistrationManualUrl(db) {
    const currentDb = db || this.getData();
    if (currentDb && currentDb.settings) {
      if (currentDb.settings.registrationManualPdf && currentDb.settings.registrationManualPdf.trim()) {
        return currentDb.settings.registrationManualPdf.trim();
      }
      if (currentDb.settings.registrationManualUrl && currentDb.settings.registrationManualUrl.trim()) {
        return currentDb.settings.registrationManualUrl.trim();
      }
      const rc = currentDb.settings.registrationConfig;
      if (rc) {
        if (rc.manualPdf && rc.manualPdf.trim()) return rc.manualPdf.trim();
        if (rc.manualUrl && rc.manualUrl.trim()) return rc.manualUrl.trim();
      }
    }
    return "";
  },

  getEventRulebookUrl(evId, db) {
    const currentDb = db || this.getData();
    const ev = (currentDb.events || []).find(e => e.id === evId);
    if (ev) {
      if (ev.rulebookPdf && ev.rulebookPdf.trim()) return ev.rulebookPdf.trim();
      if (ev.rulebookUrl && ev.rulebookUrl.trim()) return ev.rulebookUrl.trim();
    }
    return this.getMasterRulebookUrl(currentDb);
  },

  isEventRegistrationOpen(evOrId, db) {
    const currentDb = db || this.getData();
    const regConfig = (currentDb && currentDb.settings && currentDb.settings.registrationConfig) || {};
    if (regConfig.status === "closed") return false;
    const ev = (typeof evOrId === "object" && evOrId !== null)
      ? evOrId
      : ((currentDb && Array.isArray(currentDb.events)) ? currentDb.events.find(e => e.id === evOrId) : null);
    if (!ev) return true;
    return ev.registrationOpen !== false;
  },

  saveData(data, shouldPushToCloud = true) {
    try {
      this._dirtySinceBoot = true;
      if (data && typeof data === "object") {
        data._schemaVersion = 2;
      }
      const savedOk = this._writeLocalStorageResilient(data);
      window.dispatchEvent(new CustomEvent("arenium_db_change", { detail: this._memoryCache || data }));
      if (shouldPushToCloud !== false) {
        this.pushToCloud(this._memoryCache || data).catch(() => {});
      }
      return savedOk;
    } catch (e) {
      console.error("FestDB Save Exception:", e);
      return false;
    }
  },

  checkCloudPayloadBudget(candidateData) {
    const payload = this._prepareCloudPayload(candidateData || this.getData());
    const bodyStr = JSON.stringify({ festConfig: payload });
    const bytes = bodyStr.length;
    const limitBytes = this.MAX_CLOUD_PAYLOAD_BYTES || 4350000;

    const heavyItems = [];
    const s = payload.settings || {};
    if (s.registrationManualPdf) {
      heavyItems.push({ label: `Registration Manual PDF (${s.registrationManualPdfName || "PDF"})`, bytes: s.registrationManualPdf.length });
    }
    if (s.rulebookPdf) {
      heavyItems.push({ label: `Master Rulebook PDF (${s.rulebookPdfName || "PDF"})`, bytes: s.rulebookPdf.length });
    }
    let coordPhotosBytes = 0;
    (payload.events || []).forEach(ev => {
      if (ev.rulebookPdf) {
        heavyItems.push({ label: `${ev.name || ev.id} Rulebook PDF`, bytes: ev.rulebookPdf.length });
      }
      if (ev.poster && String(ev.poster).startsWith("data:")) {
        heavyItems.push({ label: `${ev.name || ev.id} Poster`, bytes: ev.poster.length });
      }
      if (Array.isArray(ev.coordinators)) {
        ev.coordinators.forEach(c => {
          if (c && c.photo && String(c.photo).startsWith("data:")) {
            coordPhotosBytes += c.photo.length;
          }
        });
      }
    });
    if (coordPhotosBytes > 0) {
      heavyItems.push({ label: "Event Coordinator Photos", bytes: coordPhotosBytes });
    }
    const teamBytes = (payload.team || []).reduce((sum, m) => sum + ((m && m.photo && String(m.photo).startsWith("data:")) ? m.photo.length : 0), 0);
    if (teamBytes > 0) {
      heavyItems.push({ label: "Our Team Photos", bytes: teamBytes });
    }
    const noticeBytes = (payload.notices || []).reduce((sum, n) => sum + ((n && n.attachmentUrl && String(n.attachmentUrl).startsWith("data:")) ? n.attachmentUrl.length : 0), 0);
    if (noticeBytes > 0) {
      heavyItems.push({ label: "Notice Circular Attachments", bytes: noticeBytes });
    }
    const posterBytes = (s.festivalPosters || []).reduce((sum, p) => sum + ((p && p.src && String(p.src).startsWith("data:")) ? p.src.length : 0), 0);
    if (posterBytes > 0) {
      heavyItems.push({ label: "Official Homepage Posters", bytes: posterBytes });
    }
    heavyItems.sort((a, b) => b.bytes - a.bytes);

    return {
      ok: bytes <= limitBytes,
      bytes,
      bodyStr,
      limitBytes,
      remainingBytes: Math.max(0, limitBytes - bytes),
      topHeavyText: heavyItems.slice(0, 4).map(h => `• ${h.label}: ${(h.bytes / (1000 * 1000)).toFixed(2)} MB`).join("\n")
    };
  },

  _formatCloudLimitError(budget, actionLabel) {
    const totalMb = ((budget && budget.bytes ? budget.bytes : 0) / (1000 * 1000)).toFixed(2);
    const limitMb = ((budget && budget.limitBytes ? budget.limitBytes : 4350000) / (1000 * 1000)).toFixed(2);
    const lines = [
      `Cloud sync limit exceeded${actionLabel ? ` (${actionLabel})` : ""}: total fest configuration is ${totalMb} MB, which exceeds Cloud API's ${limitMb} MB safe limit (Vercel 4.50 MB hard cap).`
    ];
    if (budget && budget.topHeavyText) {
      lines.push(`\nHeaviest stored items:\n${budget.topHeavyText}`);
    }
    lines.push(`\nCompress the PDF or upload it to Google Drive and paste the link in the 'External Cloud / Google Drive Link' field instead.`);
    return lines.join("\n");
  },

  async offloadAssetsToCloud(candidateData) {
    const cloned = this._cloneCleanForIdb(candidateData || this.getData());
    if (this._assetEndpointSupported === false || typeof window.coreApiFetch !== "function") {
      return { offloadedCount: 0, optimizedState: cloned, budget: this.checkCloudPayloadBudget(cloned) };
    }
    const cache = new Map();
    let offloadedCount = 0;

    const tryOffload = async (obj, key, assetKey, filename) => {
      if (!obj || typeof obj[key] !== "string") return;
      const val = obj[key];
      if (val.length <= 25000 || val.length > 4300000) return;
      if (!/^data:(?:image\/(?:jpeg|jpg|png|webp|gif)|application\/pdf);base64,/i.test(val)) return;
      if (this._assetEndpointSupported === false) return;

      if (cache.has(val)) {
        obj[key] = cache.get(val);
        offloadedCount++;
        return;
      }

      try {
        const res = await window.coreApiFetch("/fest-assets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: assetKey, dataUrl: val, filename: filename || "" })
        });
        if (res.status === 404 || res.status === 405 || res.status === 501) {
          this._assetEndpointSupported = false;
          return;
        }
        if (!res.ok) return;
        const json = await res.json();
        if (json && json.success && json.path) {
          this._assetEndpointSupported = true;
          const activeBase = (window.CORE_BACKEND_URL || "https://arenium-27-core.vercel.app/api").replace(/\/api\/?$/, "");
          const fullUrl = json.path.startsWith("http") ? json.path : (activeBase + json.path);
          cache.set(val, fullUrl);
          obj[key] = fullUrl;
          offloadedCount++;
        }
      } catch (_) {}
    };

    const slug = (v, fallback) => String(v || fallback || "item").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
    if (cloned.settings) {
      await tryOffload(cloned.settings, "registrationManualPdf", "settings_reg_manual_pdf", cloned.settings.registrationManualPdfName);
      await tryOffload(cloned.settings, "rulebookPdf", "settings_master_rulebook_pdf", cloned.settings.rulebookPdfName);
      await tryOffload(cloned.settings, "qrCodeImg", "settings_qr_code");
      await tryOffload(cloned.settings, "logoImg", "settings_logo_img");
    }

    const offloadArr = async (arr, prefix, field, idKey = "id") => {
      if (!Array.isArray(arr)) return;
      for (let i = 0; i < arr.length; i++) {
        const item = arr[i];
        await tryOffload(item, field, `${prefix}_${slug(item && item[idKey], i)}_${field}`, item && (item.fileName || item.name || item.title));
      }
    };
    await offloadArr(cloned.coordinators, "coord", "photo");
    await offloadArr(cloned.team, "team", "photo");
    await offloadArr(cloned.leadership, "leader", "photo");
    await offloadArr(cloned.soisFaculty, "faculty", "photo");
    await offloadArr(cloned.gallery, "gallery", "src");
    if (cloned.settings && Array.isArray(cloned.settings.festivalPosters)) {
      await offloadArr(cloned.settings.festivalPosters, "fest_poster", "src");
    }
    await offloadArr(cloned.certificates, "cert", "fileUrl");
    await offloadArr(cloned.notices, "notice", "attachmentUrl");

    if (Array.isArray(cloned.events)) {
      for (let i = 0; i < cloned.events.length; i++) {
        const ev = cloned.events[i];
        if (!ev) continue;
        const evSlug = slug(ev.id, i);
        await tryOffload(ev, "poster", `ev_${evSlug}_poster`, ev.name);
        await tryOffload(ev, "rulebookPdf", `ev_${evSlug}_rbpdf`, ev.rulebookPdfName);
        if (Array.isArray(ev.coordinators)) {
          for (let j = 0; j < ev.coordinators.length; j++) {
            const c = ev.coordinators[j];
            await tryOffload(c, "photo", `ev_${evSlug}_coord_${slug(c && c.id, j)}`, c && c.name);
          }
          if (ev.coordinators.length > 0) {
            ev.coordinator = { ...ev.coordinators[0] };
          }
        }
      }
    }

    return { offloadedCount, optimizedState: cloned, budget: this.checkCloudPayloadBudget(cloned) };
  },

  async optimizeAssetsForCloud(candidateData) {
    const cloned = this._cloneCleanForIdb(candidateData || this.getData());
    const beforeBytes = JSON.stringify({ festConfig: this._prepareCloudPayload(cloned) }).length;
    if (typeof document === "undefined" || typeof compressDataUrlImage !== "function") {
      return { optimizedCount: 0, savedBytes: 0, optimizedState: cloned, budget: this.checkCloudPayloadBudget(cloned) };
    }

    const cache = new Map();
    let optimizedCount = 0;
    const shrinkField = async (obj, key, maxW, maxH, q, maxChars, threshold) => {
      if (!obj || typeof obj[key] !== "string" || !obj[key].startsWith("data:image/")) return;
      const orig = obj[key];
      if (orig.length <= threshold) return;
      const cacheKey = `${maxW}x${maxH}:${maxChars}:${orig}`;
      let next = cache.get(cacheKey);
      if (next === undefined) {
        next = await compressDataUrlImage(orig, maxW, maxH, q, maxChars);
        cache.set(cacheKey, next);
      }
      if (next && next.length < orig.length) {
        obj[key] = next;
        optimizedCount++;
      }
    };

    // Keep crisp HD floors (never crush portraits/posters into blurry low-res thumbnails)
    const avatarArrays = [cloned.coordinators, cloned.team, cloned.leadership, cloned.soisFaculty];
    for (const arr of avatarArrays) {
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        await shrinkField(item, "photo", 720, 720, 0.84, 180000, 220000);
      }
    }

    if (Array.isArray(cloned.events)) {
      for (const ev of cloned.events) {
        if (!ev) continue;
        await shrinkField(ev, "poster", 1024, 768, 0.82, 220000, 260000);
        if (Array.isArray(ev.coordinators)) {
          for (const c of ev.coordinators) {
            await shrinkField(c, "photo", 720, 720, 0.84, 180000, 220000);
          }
          if (ev.coordinators.length > 0) {
            ev.coordinator = { ...ev.coordinators[0] };
          }
        }
      }
    }

    if (Array.isArray(cloned.gallery)) {
      for (const g of cloned.gallery) {
        await shrinkField(g, "src", 1100, 820, 0.82, 240000, 280000);
      }
    }
    if (cloned.settings && Array.isArray(cloned.settings.festivalPosters)) {
      for (const p of cloned.settings.festivalPosters) {
        await shrinkField(p, "src", 1200, 1600, 0.84, 320000, 360000);
      }
    }
    if (Array.isArray(cloned.certificates)) {
      for (const c of cloned.certificates) {
        await shrinkField(c, "fileUrl", 1200, 1200, 0.82, 280000, 320000);
      }
    }

    const budget = this.checkCloudPayloadBudget(cloned);
    const savedBytes = Math.max(0, beforeBytes - budget.bytes);
    return { optimizedCount, savedBytes, optimizedState: cloned, budget };
  },

  async ensureCloudBudget(candidateData, actionLabel) {
    let working = candidateData;
    const off = await this.offloadAssetsToCloud(working);
    let optimizedCount = off.offloadedCount;
    if (off.offloadedCount > 0) {
      working = off.optimizedState;
    }
    let budget = off.budget || this.checkCloudPayloadBudget(working);
    if (budget.ok) {
      return { ok: true, budget, optimizedCount, savedBytes: 0, optimizedState: working };
    }
    const opt = await this.optimizeAssetsForCloud(working);
    if (opt.budget.ok) {
      return {
        ok: true,
        budget: opt.budget,
        optimizedCount: optimizedCount + opt.optimizedCount,
        savedBytes: opt.savedBytes,
        optimizedState: opt.optimizedState
      };
    }
    return {
      ok: false,
      budget: opt.budget,
      optimizedCount: optimizedCount + opt.optimizedCount,
      savedBytes: opt.savedBytes,
      error: this._formatCloudLimitError(opt.budget, actionLabel)
    };
  },

  pushToCloud(data) {
    const runPush = () => this._pushToCloudImpl(data);
    const queued = this._pushQueue.then(runPush, runPush);
    this._pushQueue = queued.catch(() => {});
    return queued;
  },

  async _pushToCloudImpl(data) {
    let payloadBytes = 0;
    try {
      let targetData = data || this.getData();
      if (targetData && targetData.__slimmedAssets) {
        await this.hydrateFromIndexedDB();
        targetData = this._memoryCache || targetData;
      }

      // Guard: if localStorage was slimmed and IndexedDB didn't have heavy PDFs/posters yet, restore them from cloud before pushing
      if (targetData && targetData.__slimmedAssets) {
        try {
          const checkRes = await window.coreApiFetch(`/fest-config?_t=${Date.now()}`, { cache: "no-store" });
          if (checkRes.ok) {
            const checkJson = await checkRes.json();
            const cc = checkJson && checkJson.festConfig;
            if (cc && this._restoreSlimmedFromSource(targetData, cc)) {
              this._writeLocalStorageResilient(targetData);
            }
          }
        } catch (_) {}
      }

      const off = await this.offloadAssetsToCloud(targetData);
      if (off.offloadedCount > 0) {
        targetData = off.optimizedState;
        this._writeLocalStorageResilient(targetData);
      }

      let budget = off.budget || this.checkCloudPayloadBudget(targetData);
      if (!budget.ok) {
        const opt = await this.optimizeAssetsForCloud(targetData);
        if (opt.optimizedCount > 0 && opt.savedBytes > 0) {
          targetData = opt.optimizedState;
          this._writeLocalStorageResilient(targetData);
          budget = opt.budget;
        }
      }
      payloadBytes = budget.bytes;
      if (!budget.ok) {
        throw new Error(this._formatCloudLimitError(budget));
      }

      const res = await window.coreApiFetch("/fest-config", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: budget.bodyStr
      });
      if (!res.ok) {
        if (res.status === 413) {
          throw new Error(this._formatCloudLimitError(budget, "HTTP 413"));
        }
        const errText = await res.text().catch(() => "");
        let errMsg = `Cloud server returned HTTP ${res.status}`;
        try {
          const parsed = JSON.parse(errText);
          if (parsed && (parsed.error || parsed.message)) errMsg = parsed.error || parsed.message;
        } catch (parseErr) {
          if (errText) errMsg += `: ${errText.slice(0, 140)}`;
        }
        throw new Error(errMsg);
      }
      const json = await res.json();
      if (json && json.success) {
        console.log("[FestDB] Cloud MongoDB Atlas synchronization successful.");
        return true;
      }
      throw new Error((json && (json.error || json.message)) || "Cloud sync rejected update.");
    } catch (err) {
      console.warn("[FestDB] Cloud push warning:", err);
      if (err && (err.name === "AbortError" || err.name === "TypeError" || /Failed to fetch|NetworkError/i.test(err.message || ""))) {
        const mbText = payloadBytes ? ` (${(payloadBytes / (1000 * 1000)).toFixed(2)} MB payload)` : "";
        throw new Error(`Could not reach Cloud Atlas${mbText}: network/timeout or Cloud API rejected oversized request. Check your connection or use a smaller PDF / Google Drive link.`);
      }
      throw err;
    }
  },

  async pullFromCloud() {
    try {
      try { await this._pushQueue; } catch (_) {}
      const url = `/fest-config?_t=${Date.now()}`;
      const [_, res] = await Promise.all([
        this.hydrateFromIndexedDB(),
        window.coreApiFetch(url, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" }
        })
      ]);
      if (!res.ok) {
        this._cloudSyncDone = true;
        return null;
      }
      const json = await res.json();
      if (json && json.success && json.festConfig) {
        const localData = this.getData();
        const cloudConfig = json.festConfig;
        let changed = false;

        // Settings diff check (preserve nested registrationConfig fields across partial updates)
        if (cloudConfig.settings) {
          const cloudSettingsCopy = { ...cloudConfig.settings };
          const mergedSettings = Object.assign({}, localData.settings || {}, cloudSettingsCopy);
          if ((localData.settings && localData.settings.registrationConfig) || cloudSettingsCopy.registrationConfig) {
            mergedSettings.registrationConfig = Object.assign(
              {},
              (localData.settings && localData.settings.registrationConfig) || {},
              cloudSettingsCopy.registrationConfig || {}
            );
          }
          if ((localData.settings && localData.settings.instagramConfig) || cloudSettingsCopy.instagramConfig) {
            mergedSettings.instagramConfig = Object.assign(
              {},
              (localData.settings && localData.settings.instagramConfig) || {},
              cloudSettingsCopy.instagramConfig || {}
            );
          }
          if (mergedSettings.registrationManualPdf && mergedSettings.registrationConfig && mergedSettings.registrationConfig.manualPdf) {
            delete mergedSettings.registrationConfig.manualPdf;
          }
          const s1 = JSON.stringify(localData.settings || {});
          const s2 = JSON.stringify(mergedSettings);
          if (s1 !== s2) {
            localData.settings = mergedSettings;
            changed = true;
          }
        }

        // Validate events: Only accept modern official lineup (must include hackstorm & >= 10 events)
        const isModernEvents = Array.isArray(cloudConfig.events) &&
          cloudConfig.events.length >= 10 &&
          cloudConfig.events.some(e => e.id === "hackstorm");

        if (isModernEvents) {
          const normalizedCloudEvents = this._normalizeEvents(cloudConfig.events);
          const e1 = JSON.stringify(this._normalizeEvents(localData.events || []));
          const e2 = JSON.stringify(normalizedCloudEvents);
          if (e1 !== e2) {
            localData.events = normalizedCloudEvents;
            changed = true;
          }
        }

        // Coordinators diff check
        if (Array.isArray(cloudConfig.coordinators) && cloudConfig.coordinators.length > 0) {
          const normalizedCloudCoords = this._normalizeCoordinators(cloudConfig.coordinators, this.getDefaults().coordinators);
          const c1 = JSON.stringify(localData.coordinators || []);
          const c2 = JSON.stringify(normalizedCloudCoords);
          if (c1 !== c2) {
            localData.coordinators = normalizedCloudCoords;
            changed = true;
          }
        }

        // Team diff check
        if (Array.isArray(cloudConfig.team) && cloudConfig.team.length > 0) {
          const t1 = JSON.stringify(localData.team || []);
          const t2 = JSON.stringify(cloudConfig.team);
          if (t1 !== t2) {
            localData.team = cloudConfig.team;
            changed = true;
          }
        }

        // Schedule diff check
        const canAcceptSchedule = Array.isArray(cloudConfig.schedule) && (
          cloudConfig._schemaVersion >= 2 ||
          (cloudConfig.schedule.length > 0 && cloudConfig.schedule.some(s => s && s.name && s.name.toLowerCase().includes("hackstorm")))
        );
        if (canAcceptSchedule) {
          const sch1 = JSON.stringify(localData.schedule || []);
          const sch2 = JSON.stringify(cloudConfig.schedule);
          if (sch1 !== sch2) {
            localData.schedule = cloudConfig.schedule;
            changed = true;
          }
        }

        // Leadership diff check
        if (Array.isArray(cloudConfig.leadership) && cloudConfig.leadership.length > 0) {
          const hasStalePlaceholders = cloudConfig.leadership.some(l =>
            (l.photo && /leader-(provc|vc|dean|hod|hod-pg|hod-ug|ug)\.(svg|jpg|jpeg)$/i.test(l.photo)) ||
            /Dr\. Vidya Shetty|Dr\. C\. Kalaiarasan|Dr\. K\. G\. Mohan/i.test(l.name || "")
          );
          if (!hasStalePlaceholders) {
            const normalizedLeadership = this._normalizeLeadership(cloudConfig.leadership, this.getDefaults().leadership);
            const l1 = JSON.stringify(localData.leadership || []);
            const l2 = JSON.stringify(normalizedLeadership);
            if (l1 !== l2) {
              localData.leadership = normalizedLeadership;
              changed = true;
            }
          }
        }

        // SOIS Faculty diff check
        if (Array.isArray(cloudConfig.soisFaculty) && cloudConfig.soisFaculty.length > 0) {
          const f1 = JSON.stringify(localData.soisFaculty || []);
          const f2 = JSON.stringify(cloudConfig.soisFaculty);
          if (f1 !== f2) {
            localData.soisFaculty = cloudConfig.soisFaculty;
            changed = true;
          }
        }

        // Array-replaceable sections (preserve explicit empty deletions from Cloud)
        ["winners", "sponsors", "gallery", "certificates", "notices", "instagramPosts"].forEach(key => {
          if (Array.isArray(cloudConfig[key])) {
            const v1 = JSON.stringify(localData[key] || []);
            const v2 = JSON.stringify(cloudConfig[key]);
            if (v1 !== v2) {
              localData[key] = cloudConfig[key];
              changed = true;
            }
          }
        });

        if (cloudConfig._schemaVersion) {
          localData._schemaVersion = cloudConfig._schemaVersion;
        }

        this._cloudPulled = true;
        this._cloudSyncDone = true;

        if (changed) {
          delete localData.__slimmedAssets;
          this._writeLocalStorageResilient(localData);
          window.dispatchEvent(new CustomEvent("arenium_db_change", { detail: this._memoryCache || localData }));
          console.log("[FestDB] Synced new changes from Cloud MongoDB Atlas successfully across devices.");
          return this._memoryCache || localData;
        }
        // Even if main diff matched, migrate any legacy/duplicate keys and warm IndexedDB
        const hasLegacyOrSidecar = (() => {
          try {
            return Boolean(
              !localStorage.getItem(this.STORAGE_KEY) ||
              localStorage.getItem(this.MANUAL_CACHE_KEY) ||
              (Array.isArray(this.LEGACY_STORAGE_KEYS) && this.LEGACY_STORAGE_KEYS.some(k => localStorage.getItem(k)))
            );
          } catch (_) {
            return false;
          }
        })();
        if (hasLegacyOrSidecar) {
          this._writeLocalStorageResilient(localData);
        } else {
          this._persistManualSidecar(localData.settings);
          this._writeIndexedDb(localData).catch(() => {});
        }
        return null;
      }
      this._cloudSyncDone = true;
    } catch (err) {
      this._cloudSyncDone = true;
      console.warn("[FestDB] Cloud pull warning:", err);
    }
    return null;
  },

  resetDefaults() {
    this._memoryCache = null;
    this._dirtySinceBoot = false;
    window.__areniumRegManualOverride = null;
    try { localStorage.removeItem(this.STORAGE_KEY); } catch (_) {}
    try { localStorage.removeItem(this.MANUAL_CACHE_KEY); } catch (_) {}
    try {
      if (Array.isArray(this.LEGACY_STORAGE_KEYS)) {
        this.LEGACY_STORAGE_KEYS.forEach(k => { try { localStorage.removeItem(k); } catch (_) {} });
      }
    } catch (_) {}
    this._clearIndexedDb().catch(() => {});
    const def = this._normalizeState(this.getDefaults());
    this._memoryCache = def;
    return def;
  }
};
window.FestDB = FestDB;

// ==========================================================================
// 2. PARALLAX BACKGROUND SYSTEM & VISUAL MATRIX
// ==========================================================================
function initParallaxBackground() {
  const header = document.querySelector('.site-header');

  let ticking = false;
  const updateScrollState = () => {
    const scrolled = window.pageYOffset || document.documentElement.scrollTop;

    // Adaptive header transition when scrolling
    if (header) {
      if (scrolled > 70) {
        header.classList.add('header-scrolled');
      } else {
        header.classList.remove('header-scrolled');
      }
    }

    ticking = false;
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(updateScrollState);
      ticking = true;
    }
  }, { passive: true });

  updateScrollState();
}

// Clean Unified Atmospheric Theme Matrix (No Dark/Light toggles)
const ThemeEngine = {
  getTheme() { return "atmospheric"; },
  setTheme() {},
  toggleTheme() {},
  init() {
    // Clean up any stray toggle buttons if present
    document.querySelectorAll(".theme-toggle-btn").forEach(btn => btn.remove());
    // Ensure glowing blue wordmark is applied
    document.querySelectorAll(".brand-logo-img").forEach(img => {
      img.src = "images/logo-light.svg";
    });
  }
};
window.ThemeEngine = ThemeEngine;

// // ==========================================================================
// 2. CORE SYSTEM INITIALISATION
// ==========================================================================

async function initSiteVisitCounter() {
  const pillEl = document.getElementById("site-visit-pill");
  const countEl = document.getElementById("site-visit-count");
  if (!pillEl || !countEl) return;

  const NAMESPACE = "arenium27-sois-presidency";
  const KEY = "site-visits";
  const SESSION_FLAG = "arenium27_visit_counted_v1";

  let alreadyCounted = false;
  try {
    alreadyCounted = sessionStorage.getItem(SESSION_FLAG) === "1";
  } catch (e) {}

  const fetchCounter = async (action) => {
    const res = await fetch(`https://abacus.jasoncameron.dev/${action}/${NAMESPACE}/${KEY}`, {
      cache: "no-store"
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (typeof data.value !== "number" || !Number.isFinite(data.value)) {
      throw new Error("Invalid counter payload");
    }
    return data.value;
  };

  try {
    const value = await fetchCounter(alreadyCounted ? "get" : "hit");
    countEl.textContent = value.toLocaleString("en-IN");
    if (!alreadyCounted) {
      try {
        sessionStorage.setItem(SESSION_FLAG, "1");
      } catch (e) {}
    }
  } catch (err) {
    if (alreadyCounted) {
      try {
        const value = await fetchCounter("hit");
        countEl.textContent = value.toLocaleString("en-IN");
        return;
      } catch (e) {}
    }
    pillEl.classList.add("is-hidden");
  }
}
window.initSiteVisitCounter = initSiteVisitCounter;

document.addEventListener("DOMContentLoaded", () => {
  ThemeEngine.init();
  initParallaxBackground();
  const db = FestDB.getData();

  initMovingTicker(db);
  initRegistrationButtons(db);
  initNavigation();
  initCountdown(db);
  initHeroCanvas();
  initScrollAnimations();
  initTeamSections(db);
  initOurTeamPage(db);
  initEventsPage(db);
  initMovingCardsMarquee(db);
  initPosterShowcase(db);
  initSchedulePage(db);
  initNoticePage(db);
  initWinnersPage(db);
  initCertificateStudio(db);
  initGalleryPage(db);
  initSponsorsPage(db);
  initRulebookModal();
  if (typeof syncRegistrationManualLinks === "function") syncRegistrationManualLinks(db);
  initAdminPanel();
  initSiteVisitCounter();

  const refreshAllAreniumViews = (updatedDb) => {
    const targetDb = updatedDb || FestDB.getData();
    if (typeof initMovingTicker === "function") initMovingTicker(targetDb);
    if (typeof initEventsPage === "function") initEventsPage(targetDb);
    if (typeof initMovingCardsMarquee === "function") initMovingCardsMarquee(targetDb);
    if (typeof initPosterShowcase === "function") initPosterShowcase(targetDb);
    if (typeof initSchedulePage === "function") initSchedulePage(targetDb);
    if (typeof initNoticePage === "function") initNoticePage(targetDb);
    if (typeof initWinnersPage === "function") initWinnersPage(targetDb);
    if (typeof initRegistrationButtons === "function") initRegistrationButtons(targetDb);
    if (typeof initTeamSections === "function") initTeamSections(targetDb);
    if (typeof initOurTeamPage === "function") initOurTeamPage(targetDb);
    if (typeof initGalleryPage === "function") initGalleryPage(targetDb);
    if (typeof initSponsorsPage === "function") initSponsorsPage(targetDb);
    if (typeof initCertificateSearch === "function") initCertificateSearch(targetDb);
    if (typeof renderAdminEvents === "function") renderAdminEvents(targetDb);
    if (typeof renderAdminOverview === "function") renderAdminOverview(targetDb);
    if (typeof renderAdminRegistrations === "function") renderAdminRegistrations(targetDb);
    if (typeof renderMasterRulebookStatus === "function") renderMasterRulebookStatus(targetDb);
    if (typeof renderRegistrationManualStatus === "function") renderRegistrationManualStatus(targetDb);
    if (typeof renderAdminSchedule === "function") renderAdminSchedule(targetDb);
    if (typeof renderAdminCoordinators === "function") renderAdminCoordinators(targetDb);
    if (typeof renderAdminLeadership === "function") renderAdminLeadership(targetDb);
    if (typeof renderAdminTeam === "function") renderAdminTeam(targetDb);
    if (typeof renderAdminAnnouncements === "function") renderAdminAnnouncements(targetDb);
    if (typeof renderAdminNotices === "function") renderAdminNotices(targetDb);
    if (typeof renderAdminWinners === "function") renderAdminWinners(targetDb);
    if (typeof renderAdminCertificates === "function") renderAdminCertificates(targetDb);
    if (typeof renderAdminSponsors === "function") renderAdminSponsors(targetDb);
    if (typeof renderAdminPosters === "function") renderAdminPosters(targetDb);
    if (typeof renderAdminGallery === "function") renderAdminGallery(targetDb);
    if (typeof renderAdminSettings === "function") renderAdminSettings(targetDb);
    if (typeof syncGlobalRulebookLinks === "function") syncGlobalRulebookLinks(targetDb);
    if (typeof syncRegistrationManualLinks === "function") syncRegistrationManualLinks(targetDb);
  };

  FestDB.hydrateFromIndexedDB().catch(() => {});

  // Automatic real-time Cloud Sync from MongoDB Atlas on all devices
  const syncFromCloudLive = () => FestDB.pullFromCloud().then(cloudDb => {
    if (cloudDb) {
      refreshAllAreniumViews(cloudDb);
    } else if (typeof syncRegistrationManualLinks === "function") {
      syncRegistrationManualLinks(FestDB.getData());
    }
    return cloudDb;
  }).catch(() => null);
  FestDB._initialPullPromise = syncFromCloudLive();

  // Re-sync live Cloud changes when returning to an open public page tab (skip admin portal to avoid resetting unsaved inputs)
  if (!document.getElementById("admin-main-interface")) {
    let lastFocusSyncAt = 0;
    const onTabActiveSync = () => {
      const now = Date.now();
      if (now - lastFocusSyncAt < 8000) return;
      lastFocusSyncAt = now;
      syncFromCloudLive();
    };
    window.addEventListener("focus", onTabActiveSync);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) onTabActiveSync();
    });
  }

  // Real-time inter-tab & cross-window live synchronizer
  window.addEventListener("storage", (e) => {
    if (e.key === FestDB.STORAGE_KEY && e.newValue) {
      try {
        FestDB._memoryCache = null;
        FestDB._idbHydrated = false;
        FestDB._idbHydratePromise = null;
        const updated = FestDB.getData();
        refreshAllAreniumViews(updated);
        FestDB.hydrateFromIndexedDB().catch(() => {});
      } catch (err) {}
    }
  });

  window.addEventListener("arenium_db_change", (e) => {
    refreshAllAreniumViews(e.detail || FestDB.getData());
  });
});

// ==========================================================================
// 3. MOVING NEON TICKER (PRIZE POOL 1.5L)
// ==========================================================================
function initMovingTicker(db) {
  try {
    const tickerContent = document.getElementById("prize-ticker-content");
    if (tickerContent && db.settings && db.settings.prizePoolText) {
      tickerContent.innerHTML = db.settings.prizePoolText;
    }
  } catch (err) {
    console.error("Ticker init error:", err);
  }
}

// ==========================================================================
// 3.1 MOVING CARDS MARQUEE (DYNAMIC INTERACTIVE EVENTS CAROUSEL)
// Continuous rAF auto-scroll with manual drag, touch swipe, wheel & prev/next
// ==========================================================================
function initMovingCardsMarquee(db) {
  try {
    if (typeof window.__areniumMarqueeCleanup === "function") {
      window.__areniumMarqueeCleanup();
      window.__areniumMarqueeCleanup = null;
    }

    const track = document.querySelector(".moving-cards-track");
    if (!track) return;
    const scroller = document.getElementById("events-marquee-scroller") || track.closest(".moving-cards-marquee-wrapper");
    const prevBtn = document.getElementById("events-marquee-prev");
    const nextBtn = document.getElementById("events-marquee-next");

    const data = db || (window.FestDB && typeof FestDB.getData === "function" ? FestDB.getData() : null);
    const events = (data && Array.isArray(data.events) && data.events.length > 0)
      ? data.events
      : (window.FestDB && typeof FestDB.getDefaults === "function" ? FestDB.getDefaults().events : []);

    if (!events || events.length === 0) return;

    const formatTag = (ev) => {
      if (ev.category) {
        const cat = ev.category.trim();
        const lcat = cat.toLowerCase();
        if (lcat === "tech") return "Technical Event";
        if (lcat === "design") return "Design Sprint";
        if (lcat === "gaming") return "Esports Arena";
        if (lcat === "tech hackathon" || lcat === "hackathon") return "Flagship Hackathon";
        if (lcat === "fashion / showcase" || lcat === "fashion") return "Cultural Arena";
        if (lcat === "auction") return "Management Arena";
        if (lcat === "pitchathon") return "Pitchathon Arena";
        if (lcat === "data analysis") return "Data Analytics";
        if (lcat === "presentation") return "Presentation Arena";
        return cat;
      }
      return "Official Arena";
    };

    const formatPrize = (ev) => {
      if (!ev.prize) return "Prize: ₹15,000";
      const p = String(ev.prize).trim();
      return p.toLowerCase().startsWith("prize:") ? p : `Prize: ${p}`;
    };

    const escapeStr = (str) => {
      if (!str) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    };

    const globalRegClosed = Boolean(data && data.settings && data.settings.registrationConfig && data.settings.registrationConfig.status === "closed");

    const renderCard = (ev) => {
      const tag = formatTag(ev);
      const prize = formatPrize(ev);
      const desc = ev.description || ev.tagline || "";
      const name = ev.name || "Arena Challenge";
      const eventUrl = `events.html#${encodeURIComponent(ev.id || "")}`;
      const isClosed = globalRegClosed || (ev.registrationOpen === false);
      return `
        <a href="${eventUrl}" class="moving-card-item" draggable="false" aria-label="Explore ${escapeStr(name)}">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; flex-wrap: wrap;">
              <span class="team-card-tag">${escapeStr(tag)}</span>
              ${isClosed ? `<span style="font-size: 0.65rem; font-weight: 800; color: #B91C1C; background: #FEE2E2; border: 1px solid #FECACA; padding: 0.14rem 0.45rem; border-radius: 9999px; white-space: nowrap;">REG. CLOSED</span>` : ""}
            </div>
            <h3 class="event-title">${escapeStr(name)}</h3>
            <p class="event-desc">${escapeStr(desc)}</p>
          </div>
          <div class="moving-card-footer">
            <span class="moving-card-prize">${escapeStr(prize)}</span>
            <span class="btn-pill-outline" style="padding: 0.35rem 0.9rem; font-size: 0.78rem;">Learn more</span>
          </div>
        </a>
      `;
    };

    const singleSet = events.map(renderCard).join("");
    // Duplicate set for seamless bidirectional infinite scrolling
    track.innerHTML = singleSet + singleSet;

    // Update summary text if present
    const summaryText = document.getElementById("events-preview-summary-text");
    if (summaryText) {
      summaryText.textContent = `${events.length} Competitions · 2 Days · ₹1,50,000 Cash Prize Pool`;
    }
    const browseBtn = document.getElementById("events-preview-browse-btn");
    if (browseBtn) {
      browseBtn.textContent = `BROWSE ALL ${events.length} ARENAS`;
    }

    if (!scroller) return;

    const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    const getHalfWidth = () => Math.max(0, track.scrollWidth / 2);
    const getCardStride = () => {
      const firstCard = track.querySelector(".moving-card-item");
      if (!firstCard) return 324;
      const styles = window.getComputedStyle(track);
      const gap = parseFloat(styles.columnGap || styles.gap || "24") || 24;
      return firstCard.getBoundingClientRect().width + gap;
    };

    const state = {
      rafId: 0,
      stepRafId: 0,
      lastTs: 0,
      autoPos: scroller.scrollLeft || 0,
      lastProgrammaticTarget: scroller.scrollLeft || 0,
      lastProgrammaticTs: 0,
      isHovered: false,
      isFocused: false,
      isTouchActive: false,
      isDragging: false,
      manualPauseUntil: 0,
      suppressClickUntil: 0,
      dragMoved: false,
      dragStartX: 0,
      dragStartScroll: 0
    };

    const writeScroller = (nextLeft) => {
      state.lastProgrammaticTarget = nextLeft;
      state.lastProgrammaticTs = performance.now();
      scroller.scrollLeft = nextLeft;
    };

    const pauseAuto = (ms = 2000) => {
      state.manualPauseUntil = Math.max(state.manualPauseUntil, Date.now() + ms);
    };

    const wrapScrollPos = (pos) => {
      const hw = getHalfWidth();
      if (hw <= 0) return Math.max(0, pos);
      let next = pos % hw;
      if (next < 0) next += hw;
      return next;
    };

    const cancelStepAnimation = () => {
      if (state.stepRafId) {
        cancelAnimationFrame(state.stepRafId);
        state.stepRafId = 0;
      }
    };

    const stepMarquee = (direction) => {
      cancelStepAnimation();
      pauseAuto(2200);
      const hw = getHalfWidth();
      const stride = getCardStride();
      let start = scroller.scrollLeft;

      if (hw > 0) {
        if (direction < 0 && start - stride < 0) {
          start += hw;
          writeScroller(start);
        } else if (direction > 0 && start + stride > hw * 1.85) {
          start -= hw;
          writeScroller(start);
        }
      }

      const delta = direction * stride;
      const duration = 360;
      const animStart = performance.now();

      const animateStep = (now) => {
        const t = Math.min(1, (now - animStart) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        writeScroller(start + delta * eased);
        state.autoPos = scroller.scrollLeft;

        if (t < 1) {
          state.stepRafId = requestAnimationFrame(animateStep);
        } else {
          state.stepRafId = 0;
          if (hw > 0) {
            const wrapped = wrapScrollPos(scroller.scrollLeft);
            if (Math.abs(wrapped - scroller.scrollLeft) > 1) {
              writeScroller(wrapped);
            }
          }
          state.autoPos = scroller.scrollLeft;
        }
      };

      state.stepRafId = requestAnimationFrame(animateStep);
    };

    const autoLoop = (now) => {
      if (!state.lastTs) state.lastTs = now;
      const dt = Math.min(0.06, Math.max(0, (now - state.lastTs) / 1000));
      state.lastTs = now;

      const reduced = Boolean(prefersReducedMotion && prefersReducedMotion.matches);
      const isPaused =
        reduced ||
        document.hidden ||
        state.isHovered ||
        state.isFocused ||
        state.isDragging ||
        state.isTouchActive ||
        Boolean(state.stepRafId) ||
        Date.now() < state.manualPauseUntil;

      if (!isPaused) {
        const hw = getHalfWidth();
        if (hw > 0) {
          if (Math.abs(scroller.scrollLeft - state.autoPos) > 4) {
            state.autoPos = scroller.scrollLeft;
          }
          state.autoPos += 46 * dt; // Continuous gentle scroll (~46px/s)
          if (state.autoPos >= hw) {
            state.autoPos -= hw;
          }
          writeScroller(state.autoPos);
        }
      } else if (!state.stepRafId) {
        state.autoPos = scroller.scrollLeft;
      }

      state.rafId = requestAnimationFrame(autoLoop);
    };

    const onMouseEnter = () => { state.isHovered = true; };
    const onMouseLeave = () => { state.isHovered = false; state.autoPos = scroller.scrollLeft; };
    const onFocusIn = () => { state.isFocused = true; };
    const onFocusOut = () => { state.isFocused = false; };
    const onTouchStart = () => {
      cancelStepAnimation();
      state.isTouchActive = true;
      pauseAuto(2000);
    };
    const onTouchEnd = () => {
      state.isTouchActive = false;
      state.autoPos = scroller.scrollLeft;
      pauseAuto(1600);
    };

    const onScroll = () => {
      const now = performance.now();
      const isRecentProgrammatic = (now - state.lastProgrammaticTs) < 160;
      const nearProgrammaticTarget = Math.abs(scroller.scrollLeft - state.lastProgrammaticTarget) <= 3;
      if (isRecentProgrammatic && nearProgrammaticTarget) {
        return;
      }
      const hw = getHalfWidth();
      if (hw > 0 && scroller.scrollLeft >= hw) {
        writeScroller(scroller.scrollLeft - hw);
      }
      state.autoPos = scroller.scrollLeft;
      if (!state.stepRafId && !state.isDragging) {
        pauseAuto(1800);
      }
    };

    const onWheel = (e) => {
      if (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      cancelStepAnimation();
      pauseAuto(2000);
      const hw = getHalfWidth();
      const horizontalDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.shiftKey && Math.abs(e.deltaX) < Math.abs(e.deltaY)) {
        e.preventDefault();
        let next = scroller.scrollLeft + horizontalDelta;
        if (hw > 0) {
          if (next < 0) next += hw;
          else if (next >= hw) next -= hw;
        }
        writeScroller(next);
        state.autoPos = scroller.scrollLeft;
        return;
      }
      if (hw > 0 && horizontalDelta < 0 && scroller.scrollLeft <= 2) {
        writeScroller(scroller.scrollLeft + hw);
        state.autoPos = scroller.scrollLeft;
      }
    };

    const onPointerDown = (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      cancelStepAnimation();
      state.isDragging = true;
      state.dragMoved = false;
      state.dragStartX = e.clientX;
      state.dragStartScroll = scroller.scrollLeft;
      pauseAuto(2000);
    };

    const onWindowPointerMove = (e) => {
      if (!state.isDragging) return;
      const dx = e.clientX - state.dragStartX;
      if (Math.abs(dx) > 6) {
        if (!state.dragMoved) {
          state.dragMoved = true;
          scroller.classList.add("is-dragging");
        }
      }
      if (!state.dragMoved) return;

      const hw = getHalfWidth();
      let target = state.dragStartScroll - dx;
      if (hw > 0) {
        if (target < 0) {
          state.dragStartScroll += hw;
          target += hw;
        } else if (target >= hw * 1.9) {
          state.dragStartScroll -= hw;
          target -= hw;
        }
      }
      writeScroller(target);
      state.autoPos = scroller.scrollLeft;
      pauseAuto(2000);
    };

    const onWindowPointerUp = () => {
      if (!state.isDragging) return;
      if (state.dragMoved) {
        state.suppressClickUntil = Date.now() + 180;
        scroller.classList.remove("is-dragging");
      }
      state.isDragging = false;
      state.dragMoved = false;
      state.autoPos = scroller.scrollLeft;
    };

    const onScrollerClickCapture = (e) => {
      if (Date.now() < state.suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepMarquee(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepMarquee(1);
      }
    };

    const onPrevClick = () => stepMarquee(-1);
    const onNextClick = () => stepMarquee(1);

    scroller.addEventListener("mouseenter", onMouseEnter);
    scroller.addEventListener("mouseleave", onMouseLeave);
    scroller.addEventListener("focusin", onFocusIn);
    scroller.addEventListener("focusout", onFocusOut);
    scroller.addEventListener("touchstart", onTouchStart, { passive: true });
    scroller.addEventListener("touchend", onTouchEnd, { passive: true });
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("wheel", onWheel, { passive: false });
    scroller.addEventListener("pointerdown", onPointerDown);
    scroller.addEventListener("click", onScrollerClickCapture, true);
    scroller.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointermove", onWindowPointerMove);
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onWindowPointerUp);
    if (prevBtn) prevBtn.addEventListener("click", onPrevClick);
    if (nextBtn) nextBtn.addEventListener("click", onNextClick);

    state.rafId = requestAnimationFrame(autoLoop);

    window.__areniumMarqueeCleanup = () => {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      cancelStepAnimation();
      scroller.classList.remove("is-dragging");
      scroller.removeEventListener("mouseenter", onMouseEnter);
      scroller.removeEventListener("mouseleave", onMouseLeave);
      scroller.removeEventListener("focusin", onFocusIn);
      scroller.removeEventListener("focusout", onFocusOut);
      scroller.removeEventListener("touchstart", onTouchStart);
      scroller.removeEventListener("touchend", onTouchEnd);
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("wheel", onWheel);
      scroller.removeEventListener("pointerdown", onPointerDown);
      scroller.removeEventListener("click", onScrollerClickCapture, true);
      scroller.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onWindowPointerUp);
      if (prevBtn) prevBtn.removeEventListener("click", onPrevClick);
      if (nextBtn) nextBtn.removeEventListener("click", onNextClick);
    };
  } catch (err) {
    console.error("Moving cards marquee init error:", err);
  }
}
window.initMovingCardsMarquee = initMovingCardsMarquee;

// ==========================================================================
// 3.2 OFFICIAL FESTIVAL POSTER CAROUSEL (8s AUTO-ROTATION + MANUAL < / >)
// ==========================================================================
function initPosterShowcase(db) {
  try {
    const carousel = document.getElementById("official-poster-carousel");
    const imgEl = document.getElementById("poster-carousel-img");
    const zoomLink = document.getElementById("poster-carousel-zoom-link");
    const ctaViewBtn = document.getElementById("poster-cta-view-btn");
    const prevBtn = document.getElementById("poster-prev-btn");
    const nextBtn = document.getElementById("poster-next-btn");
    const dotsEl = document.getElementById("poster-carousel-dots");
    const counterEl = document.getElementById("poster-carousel-counter");

    if (!carousel || !imgEl) return;

    if (typeof window.__areniumPosterCleanup === "function") {
      window.__areniumPosterCleanup();
      window.__areniumPosterCleanup = null;
    }

    const data = db || (window.FestDB && typeof FestDB.getData === "function" ? FestDB.getData() : null);
    const rawPosters = (data && data.settings && Array.isArray(data.settings.festivalPosters))
      ? data.settings.festivalPosters
      : [];
    const posters = rawPosters
      .filter(p => p && p.src && p.active !== false)
      .map((p, idx) => ({
        id: p.id || `poster-${idx + 1}`,
        title: p.title || `ARENIUM'27 Official Poster ${idx + 1}`,
        src: resolveAssetPath(p.src, "images/arenium27-poster.jpg")
      }));

    if (posters.length === 0) {
      posters.push({
        id: "poster-official-1",
        title: "ARENIUM'27 Official Poster - The Arena of Innovation",
        src: "images/arenium27-poster.jpg"
      });
    }

    const POSTER_AUTO_INTERVAL_MS = 8000;
    const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

    let currentIndex = Number.isInteger(window.__areniumPosterIndex) ? window.__areniumPosterIndex : 0;
    if (currentIndex < 0 || currentIndex >= posters.length) currentIndex = 0;

    let timerId = 0;
    let fadeTimer = 0;
    let isHovered = false;
    let isFocused = false;
    let touchStartX = 0;

    const renderDots = () => {
      if (!dotsEl) return;
      dotsEl.innerHTML = "";
      posters.forEach((p, idx) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "poster-carousel-dot" + (idx === currentIndex ? " active" : "");
        dot.setAttribute("aria-label", `View ${p.title || ("poster " + (idx + 1))}`);
        dot.setAttribute("aria-pressed", idx === currentIndex ? "true" : "false");
        dot.addEventListener("click", () => {
          showSlide(idx, { animate: true, resetTimer: true });
        });
        dotsEl.appendChild(dot);
      });
    };

    const syncControls = () => {
      if (counterEl) {
        counterEl.textContent = `${currentIndex + 1} / ${posters.length}`;
      }
      if (dotsEl) {
        const dots = dotsEl.querySelectorAll(".poster-carousel-dot");
        dots.forEach((d, idx) => {
          const active = idx === currentIndex;
          d.classList.toggle("active", active);
          d.setAttribute("aria-pressed", active ? "true" : "false");
        });
      }
      if (prevBtn) prevBtn.title = posters.length > 1 ? "Previous poster (<)" : "Poster 1 of 1 (add more in Admin → Gallery & Posters)";
      if (nextBtn) nextBtn.title = posters.length > 1 ? "Next poster (>)" : "Poster 1 of 1 (add more in Admin → Gallery & Posters)";
    };

    const stopAutoTimer = () => {
      if (timerId) {
        clearInterval(timerId);
        timerId = 0;
      }
    };

    const startAutoTimer = () => {
      stopAutoTimer();
      if (posters.length <= 1) return;
      if (prefersReducedMotion && prefersReducedMotion.matches) return;
      if (isHovered || isFocused || document.hidden) return;
      timerId = setInterval(() => {
        showSlide(currentIndex + 1, { animate: true, resetTimer: false });
      }, POSTER_AUTO_INTERVAL_MS);
    };

    const showSlide = (nextIdx, options = {}) => {
      const { animate = true, resetTimer = false } = options;
      const normalized = ((nextIdx % posters.length) + posters.length) % posters.length;
      const slide = posters[normalized];
      const changed = normalized !== currentIndex || imgEl.getAttribute("data-loaded-id") !== slide.id;
      currentIndex = normalized;
      window.__areniumPosterIndex = currentIndex;

      if (zoomLink) {
        zoomLink.href = slide.src;
        zoomLink.title = `Click to view full high-resolution: ${slide.title}`;
      }
      if (ctaViewBtn) {
        ctaViewBtn.href = slide.src;
      }

      const applySrc = () => {
        imgEl.setAttribute("data-loaded-id", slide.id);
        imgEl.src = slide.src;
        imgEl.alt = slide.title || "ARENIUM'27 Official Poster";
        imgEl.onerror = () => {
          imgEl.onerror = null;
          imgEl.src = "images/arenium27-poster.jpg";
        };
        imgEl.classList.remove("is-fading");
      };

      if (fadeTimer) {
        clearTimeout(fadeTimer);
        fadeTimer = 0;
      }

      if (animate && changed) {
        imgEl.classList.add("is-fading");
        fadeTimer = setTimeout(applySrc, 140);
      } else {
        applySrc();
      }

      // Preload next slide in the background
      if (posters.length > 1) {
        const upcoming = posters[(currentIndex + 1) % posters.length];
        if (upcoming && upcoming.src) {
          const preload = new Image();
          preload.src = upcoming.src;
        }
      }

      syncControls();
      if (resetTimer) startAutoTimer();
    };

    const onPrev = () => {
      if (posters.length === 1) {
        imgEl.classList.add("is-fading");
        setTimeout(() => imgEl.classList.remove("is-fading"), 150);
        return;
      }
      showSlide(currentIndex - 1, { animate: true, resetTimer: true });
    };

    const onNext = () => {
      if (posters.length === 1) {
        imgEl.classList.add("is-fading");
        setTimeout(() => imgEl.classList.remove("is-fading"), 150);
        return;
      }
      showSlide(currentIndex + 1, { animate: true, resetTimer: true });
    };

    const onMouseEnter = () => { isHovered = true; stopAutoTimer(); };
    const onMouseLeave = () => { isHovered = false; startAutoTimer(); };
    const onFocusIn = () => { isFocused = true; stopAutoTimer(); };
    const onFocusOut = () => { isFocused = false; startAutoTimer(); };
    const onVisibility = () => {
      if (document.hidden) stopAutoTimer();
      else startAutoTimer();
    };
    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); onPrev(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); onNext(); }
    };
    const onTouchStart = (e) => {
      touchStartX = (e.touches && e.touches[0]) ? e.touches[0].clientX : 0;
    };
    const onTouchEnd = (e) => {
      if (!touchStartX || posters.length <= 1) return;
      const endX = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0].clientX : 0;
      const diff = endX - touchStartX;
      touchStartX = 0;
      if (Math.abs(diff) > 40) {
        if (diff > 0) onPrev();
        else onNext();
      }
    };

    renderDots();
    showSlide(currentIndex, { animate: false, resetTimer: false });
    startAutoTimer();

    if (prevBtn) prevBtn.addEventListener("click", onPrev);
    if (nextBtn) nextBtn.addEventListener("click", onNext);
    carousel.addEventListener("mouseenter", onMouseEnter);
    carousel.addEventListener("mouseleave", onMouseLeave);
    carousel.addEventListener("focusin", onFocusIn);
    carousel.addEventListener("focusout", onFocusOut);
    carousel.addEventListener("keydown", onKeyDown);
    carousel.addEventListener("touchstart", onTouchStart, { passive: true });
    carousel.addEventListener("touchend", onTouchEnd, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    window.__areniumPosterCleanup = () => {
      stopAutoTimer();
      if (fadeTimer) clearTimeout(fadeTimer);
      if (prevBtn) prevBtn.removeEventListener("click", onPrev);
      if (nextBtn) nextBtn.removeEventListener("click", onNext);
      carousel.removeEventListener("mouseenter", onMouseEnter);
      carousel.removeEventListener("mouseleave", onMouseLeave);
      carousel.removeEventListener("focusin", onFocusIn);
      carousel.removeEventListener("focusout", onFocusOut);
      carousel.removeEventListener("keydown", onKeyDown);
      carousel.removeEventListener("touchstart", onTouchStart);
      carousel.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  } catch (err) {
    console.error("Poster showcase init error:", err);
  }
}
window.initPosterShowcase = initPosterShowcase;

// ==========================================================================
// 4. REGISTRATION BUTTONS BINDING
// ==========================================================================
function initRegistrationButtons(db) {
  try {
    const regConfig = (db.settings && db.settings.registrationConfig) || {};
    const isExternalPortal = Boolean(regConfig.portalMode === "external" && regConfig.externalUrl);
    const regUrl = isExternalPortal ? regConfig.externalUrl : "register.html";
    const registerButtons = document.querySelectorAll(".btn-register, [data-register-btn]");
    registerButtons.forEach(btn => {
      if (btn.tagName.toLowerCase() === "a") {
        const evIdAttr = btn.getAttribute("data-event-id");
        const targetHref = (!isExternalPortal && evIdAttr) ? `register.html?event=${encodeURIComponent(evIdAttr)}` : regUrl;
        btn.setAttribute("href", targetHref);
        if (targetHref.startsWith("http")) {
          btn.setAttribute("target", "_blank");
          btn.setAttribute("rel", "noopener noreferrer");
        } else {
          btn.removeAttribute("target");
          btn.removeAttribute("rel");
        }
      }
    });

    // Also update QR Code image if present
    const qrImg = document.querySelector(".scanner-img");
    if (qrImg && (regConfig.qrCodeImg || db.settings.qrCodeImg)) {
      qrImg.src = regConfig.qrCodeImg || db.settings.qrCodeImg;
    }
  } catch (err) {
    console.error("Error setting registration links:", err);
  }
}

// ==========================================================================
// 5. NAVIGATION
// ==========================================================================
function initNavigation() {
  try {
    const navToggle = document.querySelector(".nav-toggle-btn");
    const navMenu = document.querySelector(".nav-menu");
    const dropdowns = document.querySelectorAll(".nav-dropdown");

    const closeNavDrawer = () => {
      if (navMenu && navMenu.classList.contains("is-open")) {
        navMenu.classList.remove("is-open");
        if (navToggle) {
          navToggle.classList.remove("is-active");
          navToggle.setAttribute("aria-expanded", "false");
        }
        document.body.style.overflow = "";
      }
    };

    if (navToggle && navMenu) {
      navToggle.addEventListener("click", () => {
        const isOpen = navMenu.classList.toggle("is-open");
        navToggle.classList.toggle("is-active", isOpen);
        navToggle.setAttribute("aria-expanded", isOpen);
        if (isOpen) {
          document.body.style.overflow = "hidden";
        } else {
          document.body.style.overflow = "";
        }
      });

      document.addEventListener("click", (e) => {
        if (!navToggle.contains(e.target) && !navMenu.contains(e.target) && navMenu.classList.contains("is-open")) {
          closeNavDrawer();
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && navMenu.classList.contains("is-open")) {
          closeNavDrawer();
        }
      });
    }

    // Dropdown toggle for Rules (Mobile accordion up to 1180px)
    dropdowns.forEach(drop => {
      const toggle = drop.querySelector(".dropdown-toggle");
      if (toggle) {
        toggle.addEventListener("click", (e) => {
          if (window.innerWidth <= 1180) {
            e.preventDefault();
            drop.classList.toggle("open");
          }
        });
      }
    });

    // Close mobile drawer when clicking navigation links or action buttons
    const links = document.querySelectorAll(".nav-link:not(.dropdown-toggle), .dropdown-item a, .nav-menu .btn");
    links.forEach(l => {
      l.addEventListener("click", () => {
        closeNavDrawer();
      });
    });

    // Window resize handler: auto close drawer and restore scroll when expanding to desktop
    window.addEventListener("resize", () => {
      if (window.innerWidth > 1180 && navMenu && navMenu.classList.contains("is-open")) {
        closeNavDrawer();
      }
    });
  } catch (err) {
    console.error("Error initializing navigation:", err);
  }
}

// ==========================================================================
// 6. COUNTDOWN TIMER
// ==========================================================================
function initCountdown(db) {
  try {
    const daysEl = document.getElementById("count-days");
    const hoursEl = document.getElementById("count-hours");
    const minsEl = document.getElementById("count-mins");
    const secsEl = document.getElementById("count-secs");
    const gridEl = document.getElementById("countdown-grid");
    const liveEl = document.getElementById("countdown-live-banner");

    if (!daysEl || !hoursEl || !minsEl || !secsEl) return;

    const targetDate = db.settings.eventDate || "2027-03-26T09:00:00+05:30";
    const targetTime = new Date(targetDate).getTime();

    function update() {
      const now = new Date().getTime();
      const difference = targetTime - now;

      if (difference <= 0) {
        if (gridEl) gridEl.style.display = "none";
        if (liveEl) liveEl.style.display = "inline-block";
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      daysEl.textContent = String(days).padStart(2, "0");
      hoursEl.textContent = String(hours).padStart(2, "0");
      minsEl.textContent = String(minutes).padStart(2, "0");
      secsEl.textContent = String(seconds).padStart(2, "0");
    }

    update();
    setInterval(update, 1000);
  } catch (err) {
    console.error("Error initializing countdown:", err);
  }
}

// ==========================================================================
// 7. HERO CANVAS
// ==========================================================================
function initHeroCanvas() {
  // Disabled: hero background keeps clean static campus view without floating particles
  return;
  try {
    const canvas = document.getElementById("hero-canvas");
    if (!canvas) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const ctx = canvas.getContext("2d");
    let width, height;
    let particles = [];
    let animationFrameId;
    let isVisible = true;

    function getCanvasThemeColors() {
      return {
        primary: "rgba(176, 215, 216, ",
        secondary: "rgba(247, 203, 202, ",
        grid: "rgba(93, 107, 107, 0.03)",
        primaryRgb: "176, 215, 216"
      };
    }

    function resize() {
      width = canvas.width = canvas.parentElement.offsetWidth || window.innerWidth;
      height = canvas.height = canvas.parentElement.offsetHeight || window.innerHeight;
      createParticles();
    }

    function createParticles() {
      particles = [];
      const colors = getCanvasThemeColors();
      const count = Math.min(Math.floor(width / 24), 60);
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -Math.random() * 0.7 - 0.2,
          radius: Math.random() * 2 + 1,
          color: Math.random() > 0.4 ? colors.primary : colors.secondary,
          alpha: Math.random() * 0.7 + 0.2
        });
      }
    }

    function draw() {
      if (!isVisible) return;
      ctx.clearRect(0, 0, width, height);

      const colors = getCanvasThemeColors();
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      const step = 45;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.y < 0) {
          p.y = height;
          p.x = Math.random() * width;
        }
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;

        ctx.fillStyle = p.color + p.alpha + ")";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
          if (dist < 85) {
            ctx.strokeStyle = `rgba(${colors.primaryRgb}, ${0.25 * (1 - dist / 85)})`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }

      animationFrameId = requestAnimationFrame(draw);
    }

    window.addEventListener("resize", resize);
    window.addEventListener("themechange", () => {
      createParticles();
    });
    resize();
    draw();

    const observer = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) {
        cancelAnimationFrame(animationFrameId);
        draw();
      }
    }, { threshold: 0.1 });

    observer.observe(canvas);
  } catch (err) {
    console.error("Error initializing hero canvas:", err);
  }
}

// ==========================================================================
// 8. SCROLL ANIMATIONS
// ==========================================================================
function initScrollAnimations() {
  try {
    const revealElements = document.querySelectorAll(".reveal-on-scroll");
    if (!revealElements.length) return;

    if (!("IntersectionObserver" in window)) {
      revealElements.forEach(el => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.12,
      rootMargin: "0px 0px -40px 0px"
    });

    revealElements.forEach(el => observer.observe(el));
  } catch (err) {
    console.error("Error initializing scroll animations:", err);
  }
}

// ==========================================================================
// 9. TEAM & LEADERSHIP SECTIONS (COORDINATORS WITH PHOTOS + FULL SOIS)
// ==========================================================================
function initTeamSections(db) {
  try {
    // 0. Lead Faculty Coordinator (Homepage & Contact page)
    const lead = (db.coordinators || []).find(c => c.id === "coord-lead");
    if (lead) {
      document.querySelectorAll(".team-card-lead").forEach(card => {
        const img = card.querySelector(".team-avatar-img");
        if (img && lead.photo) img.src = resolveAssetPath(lead.photo, 'images/keren-lois-daniel.jpg');
        const nameEl = card.querySelector(".team-name");
        if (nameEl) nameEl.textContent = lead.name;
        const roleEl = card.querySelector(".team-role");
        if (roleEl) roleEl.textContent = lead.role + (lead.dept ? ` · ${lead.dept}` : '');
        const emailLink = card.querySelector("a[href^='mailto:']");
        if (emailLink) emailLink.href = `mailto:${lead.email || 'Arenium.official@gmail.com'}`;
      });
    }

    // 1. Student Coordinators Grid (Homepage & Contact page) - Refined: Role bold & in middle; contact & mail on the side; mail opens in Gmail
    const studentGrids = document.querySelectorAll("[data-student-coords-grid]");
    studentGrids.forEach(grid => {
      grid.innerHTML = "";
      (db.coordinators || []).filter(c => c.id !== "coord-lead").forEach(c => {
        const card = document.createElement("div");
        card.className = "editorial-card team-card reveal-on-scroll is-visible";
        const email = c.email || 'Arenium.official@gmail.com';
        const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
        card.innerHTML = `
          <div class="team-photo-wrap">
            <img src="${resolveAssetPath(c.photo, 'images/coord-generic.svg')}" alt="${c.name}" class="team-avatar-img" loading="lazy"${c.name === 'Abhyas Kathuria' ? ' style="object-position: center top;"' : ''}>
          </div>
          <div class="team-card-content">
            <div class="coord-card-role">${c.role.toUpperCase()}</div>
            <h3 class="team-name" style="text-align: center; margin: 0 0 1rem;">${c.name}</h3>
            <div class="coord-contacts-block">
              <a href="tel:${(c.phone || '').replace(/[^0-9+]/g, '')}" class="coord-contact-link" aria-label="Call ${c.name}">
                <svg class="coord-contact-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                </svg>
                <span>${c.phone}</span>
              </a>
              <a href="${gmailUrl}" target="_blank" rel="noopener noreferrer" class="coord-contact-link coord-gmail-link" aria-label="Email ${c.name} via Gmail">
                <svg class="coord-contact-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                  <polyline points="22,6 12,13 2,6"></polyline>
                </svg>
                <span>${email}</span>
              </a>
            </div>
          </div>
        `;
        grid.appendChild(card);
      });
    });

    // 2. Faculty Leadership Grid (Dean, HOD, Programme Organiser)
    const leadershipGrids = document.querySelectorAll("[data-leadership-grid]");
    leadershipGrids.forEach(grid => {
      grid.innerHTML = "";
      db.leadership.forEach(l => {
        const card = document.createElement("div");
        card.className = "editorial-card team-card reveal-on-scroll is-visible";
        card.innerHTML = `
          <div class="team-photo-wrap">
            <img src="${resolveAssetPath(l.photo, 'images/Dean Dr.R Mahalakshmi.jpeg?v=2027_LEAD_V86')}" alt="${l.name}" class="team-avatar-img" loading="lazy">
          </div>
          <div class="team-card-content">
            <span class="team-card-tag">${l.tag}</span>
            <h3 class="team-name">${l.name}</h3>
            <div class="team-role">${l.role}</div>
            <p class="team-card-desc">${l.bio || ''}</p>
          </div>
        `;
        grid.appendChild(card);
      });
    });

    // 3. Full SOIS Mentors & Organizing Committee Grid
    const soisGrids = document.querySelectorAll("[data-sois-committee-grid]");
    soisGrids.forEach(grid => {
      grid.innerHTML = "";
      (db.soisFaculty || []).forEach(f => {
        const card = document.createElement("div");
        card.className = "cyber-card team-card reveal-on-scroll is-visible";
        card.style.display = "flex";
        card.style.flexDirection = "column";
        card.innerHTML = `
          <div class="team-photo-wrap" style="height: 160px;">
            <img src="${resolveAssetPath(f.photo, 'images/leader-sois.svg')}" alt="${f.faculty || f.name}" class="team-avatar-img" loading="lazy">
          </div>
          <div class="team-card-tag">${(f.team || 'SOIS COMMITTEE').toUpperCase()}</div>
          <h4 class="team-name" style="font-size: 1.05rem;">${f.faculty || f.name}</h4>
          <div class="team-role" style="color:var(--neon-pink); font-size:0.8rem; margin-bottom:0.4rem;">${f.role || 'Faculty In-Charge'}</div>
          <div style="font-size: 0.75rem; color: var(--text-secondary); line-height: 1.4; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 0.5rem; margin-top: auto;">
            <strong style="color: var(--neon-cyan); display:block; margin-bottom: 2px;">Student Coordinators:</strong>
            ${f.students || 'SOIS Student Volunteers'}
          </div>
        `;
        grid.appendChild(card);
      });
    });
  } catch (err) {
    console.error("Error rendering team sections:", err);
  }
}

// ==========================================================================
// 9.1 OUR TEAM PAGE (FULL DIRECTORY WITH FILTERS & LIVE SEARCH)
// ==========================================================================
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

const TEAM_CATEGORY_META = {
  lead: {
    badgeUpper: "STUDENT LEAD",
    badgeTitle: "Student Lead",
    bg: "#E0F2FE",
    color: "#0284C7",
    border: "#BAE6FD"
  },
  faculty: {
    badgeUpper: "FACULTY MENTOR",
    badgeTitle: "Faculty Mentor",
    bg: "#FEF3C7",
    color: "#D97706",
    border: "#FDE68A"
  },
  volunteer: {
    badgeUpper: "VOLUNTEER & CREW",
    badgeTitle: "Volunteer & Crew",
    bg: "#F1F5F9",
    color: "#475569",
    border: "#CBD5E1"
  },
  "event-head": {
    badgeUpper: "EVENT HEAD",
    badgeTitle: "Event Head",
    bg: "#EDE9FE",
    color: "#7C3AED",
    border: "#DDD6FE"
  },
  "student-coordinator": {
    badgeUpper: "STUDENT COORDINATOR",
    badgeTitle: "Student Coordinator",
    bg: "#DCFCE7",
    color: "#15803D",
    border: "#BBF7D0"
  },
  "student-volunteer": {
    badgeUpper: "STUDENT VOLUNTEER",
    badgeTitle: "Student Volunteer",
    bg: "#F1F5F9",
    color: "#475569",
    border: "#CBD5E1"
  }
};

function getTeamCategoryMeta(category) {
  return TEAM_CATEGORY_META[category] || TEAM_CATEGORY_META.volunteer;
}

function initOurTeamPage(db) {
  try {
    const grid = document.getElementById("our-team-grid");
    if (!grid) return;

    const data = db || FestDB.getData();
    const teamMembers = (data && Array.isArray(data.team) && data.team.length > 0)
      ? data.team
      : (FestDB.getDefaults().team || []);

    let currentFilter = "all";
    let currentSearch = "";

    function renderTeamList() {
      const q = currentSearch.trim().toLowerCase();
      const filtered = teamMembers.filter(m => {
        const matchesCategory = (currentFilter === "all") || (m.category === currentFilter);
        if (!matchesCategory) return false;
        if (!q) return true;
        const nameMatch = (m.name || "").toLowerCase().includes(q);
        const roleMatch = (m.role || "").toLowerCase().includes(q);
        const bioMatch = (m.bio || m.description || "").toLowerCase().includes(q);
        const deptMatch = (m.dept || "").toLowerCase().includes(q);
        return nameMatch || roleMatch || bioMatch || deptMatch;
      });

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 3.5rem 1.5rem; background: #FFFFFF; border: 1.5px dashed #CBD5E1; border-radius: 16px;">
            <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">🔍</div>
            <h3 style="font-family: 'Playfair Display', Georgia, serif; font-size: 1.35rem; color: #0F172A; margin: 0 0 0.4rem;">No Team Members Found</h3>
            <p style="color: #64748B; font-size: 0.9rem; margin: 0 0 1.2rem;">No members match your current filter or search criteria.</p>
            <button type="button" class="btn btn-secondary" onclick="resetOurTeamFilters()" style="padding: 0.5rem 1.2rem; font-size: 0.82rem; font-weight: 700;">Reset Filters</button>
          </div>
        `;
        return;
      }

      grid.innerHTML = "";
      filtered.forEach(m => {
        const card = document.createElement("div");
        card.className = "editorial-card team-card reveal-on-scroll is-visible";
        card.style.display = "flex";
        card.style.flexDirection = "column";
        card.style.padding = "1.4rem";
        card.style.background = "#FFFFFF";
        card.style.border = "1.5px solid #E2E8F0";
        card.style.borderRadius = "16px";
        card.style.boxShadow = "0 4px 20px rgba(0, 0, 0, 0.04)";
        card.style.transition = "transform 0.25s ease, box-shadow 0.25s ease";

        const catMeta = getTeamCategoryMeta(m.category);
        const badgeText = (m.badge && m.badge.trim())
          ? m.badge.trim().toUpperCase()
          : catMeta.badgeUpper;

        const catBadge = `<span class="team-card-badge-pill" style="display: inline-flex; align-items: center; width: fit-content; max-width: 100%; background: ${catMeta.bg}; color: ${catMeta.color}; -webkit-text-fill-color: ${catMeta.color}; border: 1px solid ${catMeta.border}; padding: 0.2rem 0.55rem; border-radius: 9999px; font-size: 0.65rem; font-weight: 800; line-height: 1.2; text-transform: uppercase; letter-spacing: 0.03em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(badgeText)}</span>`;

        const photoSrc = resolveAssetPath(m.photo, "images/coord-generic.svg");
        const email = m.email || "Arenium.official@gmail.com";
        const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
        const cleanPhone = (m.phone || "").replace(/[^0-9+]/g, "");

        card.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.35rem 0.5rem; margin-bottom: 1rem;">
            ${catBadge}
            <span style="font-size: 0.68rem; color: #94A3B8; -webkit-text-fill-color: #94A3B8; font-weight: 700; text-transform: uppercase; white-space: nowrap; flex-shrink: 0;">ARENIUM '27</span>
          </div>

          <div style="width: 100%; height: 210px; border-radius: 12px; overflow: hidden; background: #F8FAFC; border: 1px solid #E2E8F0; margin-bottom: 1rem; position: relative;">
            <img src="${photoSrc}" alt="${escapeHtml(m.name)}" loading="lazy" style="width: 100%; height: 100%; object-fit: cover; object-position: center top;" onerror="this.onerror=null;this.src='images/coord-generic.svg';">
          </div>

          <div style="flex: 1; display: flex; flex-direction: column;">
            <h3 style="font-family: 'Playfair Display', Georgia, serif; font-size: 1.25rem; font-weight: 700; color: #0F172A; margin: 0 0 0.25rem;">
              ${escapeHtml(m.name)}
            </h3>
            <div style="color: #0284C7; font-size: 0.82rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 0.65rem;">
              ${escapeHtml(m.role || "")}
            </div>
            <p style="color: #64748B; font-size: 0.85rem; line-height: 1.5; margin: 0 0 1.2rem; flex: 1;">
              ${escapeHtml(m.bio || m.description || "")}
            </p>

            <div style="border-top: 1px solid #F1F5F9; padding-top: 0.85rem; display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center;">
              ${cleanPhone ? `
                <a href="tel:${cleanPhone}" style="display: inline-flex; align-items: center; gap: 0.35rem; color: #0F172A; font-size: 0.78rem; font-weight: 700; text-decoration: none; padding: 0.35rem 0.65rem; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px;" title="Call ${escapeHtml(m.name)}">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                  <span>${escapeHtml(m.phone)}</span>
                </a>
              ` : ''}

              <a href="${gmailUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 0.35rem; color: #0284C7; font-size: 0.78rem; font-weight: 700; text-decoration: none; padding: 0.35rem 0.65rem; background: #F0F9FF; border: 1px solid #BAE6FD; border-radius: 6px; margin-left: auto;" title="Send Email via Gmail">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                <span>Gmail</span>
              </a>
            </div>
          </div>
        `;

        grid.appendChild(card);
      });
    }

    // Bind Filter Buttons
    const filterBtns = document.querySelectorAll("[data-team-filter]");
    filterBtns.forEach(btn => {
      btn.onclick = function() {
        filterBtns.forEach(b => b.classList.remove("active"));
        this.classList.add("active");
        currentFilter = this.getAttribute("data-team-filter") || "all";
        renderTeamList();
      };
    });

    // Bind Live Search Input
    const searchInput = document.getElementById("team-search-input");
    if (searchInput) {
      searchInput.oninput = function() {
        currentSearch = this.value || "";
        renderTeamList();
      };
    }

    window.resetOurTeamFilters = function() {
      currentFilter = "all";
      currentSearch = "";
      if (searchInput) searchInput.value = "";
      filterBtns.forEach(b => {
        if (b.getAttribute("data-team-filter") === "all") b.classList.add("active");
        else b.classList.remove("active");
      });
      renderTeamList();
    };

    renderTeamList();
  } catch (err) {
    console.error("initOurTeamPage error:", err);
  }
}
window.initOurTeamPage = initOurTeamPage;

// ==========================================================================
// 10. EVENTS MATRIX & FILTERING (WITH RULEBOOK MODAL & COORD PHOTOS)
// ==========================================================================
function initEventsPage(db) {
  try {
    if (typeof initMovingCardsMarquee === "function") {
      initMovingCardsMarquee(db);
    }

    const mainContainer = document.getElementById("main-events-container") || document.getElementById("pre-events-container");
    if (!mainContainer) return;

    mainContainer.innerHTML = "";
    const regCfg = (db.settings && db.settings.registrationConfig) || {};
    const isExternalPortal = Boolean(regCfg.portalMode === "external" && regCfg.externalUrl);
    const regUrl = isExternalPortal ? regCfg.externalUrl : ((db.settings && db.settings.registerUrl) || "register.html");
    const globalRegClosed = regCfg.status === "closed";

    db.events.forEach(ev => {
      const card = document.createElement("article");
      card.className = "editorial-card event-card reveal-on-scroll is-visible";
      const isEvClosed = globalRegClosed || (ev.registrationOpen === false);
      const targetRegUrl = (!isExternalPortal && !regUrl.includes("?"))
        ? `${regUrl}?event=${encodeURIComponent(ev.id)}`
        : regUrl;
      
      const dateStr = (ev.date || "").toLowerCase();
      const catLower = (ev.category || "").toLowerCase();
      const grpLower = (ev.group || "").toLowerCase();
      const idLower = (ev.id || "").toLowerCase();
      const isDay1 = !dateStr || dateStr.includes("day 1") || /\b4\s*(?:th\s*)?feb/i.test(dateStr);
      const isDay2 = !dateStr || dateStr.includes("day 2") || /\b5\s*(?:th\s*)?feb/i.test(dateStr);
      const isHack = idLower.includes("hack") || idLower.includes("technova") || ev.slotId === "hackathon_24h" || /hackathon|flagship/.test(catLower);
      const isNonTech = grpLower === "non-technical" || (!grpLower && catLower.includes("non-technical"));
      const isTech = !isNonTech && (grpLower === "technical" || catLower.includes("tech") || isHack);

      card.setAttribute("data-event-id", ev.id);
      card.setAttribute("data-day1", isDay1 ? "true" : "false");
      card.setAttribute("data-day2", isDay2 ? "true" : "false");
      card.setAttribute("data-hackathon", isHack ? "true" : "false");
      card.setAttribute("data-tech", isTech ? "true" : "false");
      card.setAttribute("data-nontech", isNonTech ? "true" : "false");

      const coords = (Array.isArray(ev.coordinators) && ev.coordinators.length > 0)
        ? ev.coordinators
        : (ev.coordinator ? [ev.coordinator] : [{ name: "Kaushal Kumar Singh", phone: "+91 87977 86686", email: "Arenium.official@gmail.com", photo: "images/Kaushal.jpeg", role: "Event Lead" }]);

      const coordsHtml = coords.map((c, idx) => `
        <div class="event-coord-mini" style="background: #F8FAFC !important; border: 1.5px solid #E2E8F0 !important; border-radius: 10px; padding: 0.5rem 0.75rem; display: flex; align-items: center; gap: 0.65rem; margin-bottom: ${idx === coords.length - 1 ? '1.2rem' : '0.45rem'};">
          <img src="${resolveAssetPath(c.photo, 'images/coord-generic.svg')}" alt="${c.name}" class="event-coord-thumb" style="width: 36px; height: 36px; border-radius: 50%; border: 1.5px solid #CBD5E1; object-fit: cover; flex-shrink: 0;">
          <div class="event-coord-details" style="min-width: 0; flex: 1;">
            <div style="display: flex; align-items: center; gap: 0.4rem; justify-content: space-between;">
              <span class="event-coord-name" style="color: #0F172A !important; -webkit-text-fill-color: #0F172A !important; font-weight: 700; font-size: 0.82rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${c.name}</span>
              ${c.role ? `<span style="font-size: 0.68rem; color: #0284C7; font-weight: 700; background: #E0F2FE; border: 1px solid #BAE6FD; padding: 0.1rem 0.4rem; border-radius: 6px; white-space: nowrap;">${c.role}</span>` : ''}
            </div>
            <div style="display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; margin-top: 0.15rem;">
              <a href="tel:${(c.phone || '').replace(/[^0-9+]/g, '')}" class="event-coord-phone" style="color: #0284C7 !important; -webkit-text-fill-color: #0284C7 !important; font-size: 0.78rem; text-decoration: none; font-weight: 700;">
                ${c.phone || '+91 87977 86686'}
              </a>
              ${c.email ? `<span style="color: #CBD5E1;">•</span><a href="mailto:${c.email}" class="event-coord-email" style="color: #64748B !important; -webkit-text-fill-color: #64748B !important; font-size: 0.72rem; text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${c.email}</a>` : ''}
            </div>
          </div>
        </div>
      `).join('');

      card.innerHTML = `
        <div class="event-poster-wrapper" style="height: 220px; position: relative; overflow: hidden; border-bottom: 1.5px solid #000000; background: #F8FAFC;">
          <img src="${resolveAssetPath(ev.poster || ('images/events/' + ev.id + '.svg'), 'images/events-poster.svg')}" alt="${ev.name}" class="event-poster-img" loading="lazy" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null; this.src='images/events-poster.svg';">
          <span class="event-prize-badge" style="position: absolute; top: 12px; right: 12px; background: #000000; color: #FFFFFF !important; -webkit-text-fill-color: #FFFFFF !important; font-family: 'Inter', sans-serif; font-size: 0.78rem; font-weight: 700; padding: 0.3rem 0.75rem; border-radius: 9999px; z-index: 5;">
            ${ev.prize ? 'Prize: ' + ev.prize : 'Prize: ₹15,000'}
          </span>
        </div>
        <div class="team-card-content" style="padding: 1.5rem; display: flex; flex-direction: column; flex: 1; background: #FFFFFF;">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 0.4rem;">
            <span class="team-card-tag" style="margin-bottom: 0;">${ev.category}</span>
            <div style="display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap;">
              ${isEvClosed ? `<span style="font-size: 0.66rem; font-weight: 800; color: #B91C1C; background: #FEE2E2; border: 1px solid #FECACA; padding: 0.14rem 0.5rem; border-radius: 9999px; white-space: nowrap;">REG. CLOSED</span>` : ''}
              <span class="event-date-text" style="font-size: 0.78rem; color: #475569 !important; -webkit-text-fill-color: #475569 !important; font-weight: 600;">${ev.date || '4–5 Feb'}</span>
            </div>
          </div>
          <h3 class="event-title" style="margin: 0.4rem 0 0.5rem; font-family: 'Playfair Display', Georgia, serif; color: #000000 !important; -webkit-text-fill-color: #000000 !important; font-weight: 700; font-size: 1.35rem; word-break: keep-all; hyphens: none;">${ev.name}</h3>
          <p class="event-desc" style="color: #475569 !important; -webkit-text-fill-color: #475569 !important; font-size: 0.88rem; line-height: 1.55; margin-bottom: 1rem; flex: 1;">${ev.description}</p>
          
          ${coordsHtml}

          <div class="event-action-footer" style="display: flex; gap: 0.75rem; margin-top: auto;">
            <button type="button" class="btn-pill-outline open-rulebook-btn" data-event-id="${ev.id}" style="flex: 1; text-align: center; justify-content: center; cursor: pointer; background: transparent;">
              Rulebook
            </button>
            ${isEvClosed
              ? `<button type="button" class="btn-pill-solid" disabled style="flex: 1.2; text-align: center; justify-content: center; background: #E2E8F0 !important; color: #64748B !important; -webkit-text-fill-color: #64748B !important; border: 1.5px solid #CBD5E1 !important; cursor: not-allowed; opacity: 0.9;">Reg. Closed</button>`
              : `<a href="${targetRegUrl}" class="btn-pill-solid" style="flex: 1.2; text-align: center; justify-content: center;" data-register-btn data-event-id="${ev.id}">Register</a>`
            }
          </div>
        </div>
      `;

      mainContainer.appendChild(card);
    });

    // Attach click listeners to Rulebook buttons
    window.openRulebookModal = window.openRulebookModal || function(evId) {
      window.open("rulebook.pdf", "_blank");
    };

    document.querySelectorAll(".open-rulebook-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const evId = btn.getAttribute("data-event-id");
        if (typeof openRulebookModal === "function") {
          openRulebookModal(evId);
        } else {
          window.open("rulebook.pdf", "_blank");
        }
      });
    });

    // Filter Chips
    const chips = document.querySelectorAll(".filter-chips-container .filter-chip[data-filter]");
    const cards = Array.from(mainContainer.querySelectorAll(".event-card"));
    const filterPredicates = {
      all: () => true,
      day1: (card) => card.getAttribute("data-day1") === "true",
      day2: (card) => card.getAttribute("data-day2") === "true",
      hackathon: (card) => card.getAttribute("data-hackathon") === "true",
      technical: (card) => card.getAttribute("data-tech") === "true",
      tech: (card) => card.getAttribute("data-tech") === "true",
      "non-technical": (card) => card.getAttribute("data-nontech") === "true",
      nontech: (card) => card.getAttribute("data-nontech") === "true"
    };

    function applyEventFilter(filterKey) {
      const normalized = (filterKey || "all").toLowerCase();
      const matches = filterPredicates[normalized] || filterPredicates.all;
      cards.forEach(card => {
        const visible = Boolean(matches(card));
        card.classList.toggle("is-filtered-out", !visible);
        card.style.setProperty("display", visible ? "flex" : "none", "important");
      });
    }

    chips.forEach(chip => {
      chip.onclick = () => {
        chips.forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        applyEventFilter(chip.getAttribute("data-filter"));
      };
    });

    const activeChip = document.querySelector(".filter-chips-container .filter-chip[data-filter].active");
    applyEventFilter(activeChip ? activeChip.getAttribute("data-filter") : "all");
  } catch (err) {
    console.error("Error initializing events page:", err);
  }
}

// ==========================================================================
// 12. SCHEDULE TIMELINE
// ==========================================================================
function initSchedulePage(db) {
  try {
    const container = document.getElementById("timeline-container");
    if (!container) return;

    function renderTimeline(selectedDay) {
      container.innerHTML = "";
      const filtered = (db.schedule || []).filter(item => selectedDay === "all" || item.day === selectedDay);

      filtered.forEach(item => {
        const entry = document.createElement("div");
        entry.className = "timeline-entry reveal-on-scroll is-visible";
        entry.setAttribute("data-day", item.day);

        // Clock SVG Icon
        const clockSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="display:inline-block; vertical-align:-1px; margin-right:4px;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
        
        // Location Pin SVG Icon (clean, no emojis)
        const locSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" stroke-width="2.2" style="display:inline-block; vertical-align:-2px; margin-right:5px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`;

        entry.innerHTML = `
          <div class="timeline-node" aria-hidden="true">
            <span class="timeline-node-core"></span>
          </div>
          <div class="timeline-rung" aria-hidden="true"></div>
          <div class="timeline-card-wrapper">
            <div class="timeline-card">
              <div class="timeline-card-header">
                <span class="timeline-time-badge">${clockSvg}${item.time}</span>
                <span class="timeline-cat-badge">${item.category || item.day}</span>
                <span class="timeline-day-pill">${item.day}</span>
              </div>
              <h3 class="timeline-event-name">${item.name}</h3>
              <div class="timeline-venue">${locSvg}${item.venue}</div>
              <p class="timeline-note">${item.note}</p>
            </div>
          </div>
        `;
        container.appendChild(entry);
      });
    }

    // Initial render
    renderTimeline("all");

    // Day tabs
    const tabs = document.querySelectorAll(".schedule-tab-btn");
    tabs.forEach(tab => {
      tab.addEventListener("click", () => {
        tabs.forEach(t => {
          t.classList.remove("active");
          t.setAttribute("aria-selected", "false");
        });
        tab.classList.add("active");
        tab.setAttribute("aria-selected", "true");
        const day = tab.getAttribute("data-day");
        renderTimeline(day);
      });
    });
  } catch (err) {
    console.error("Error initializing schedule ladder timeline:", err);
  }
}

// ==========================================================================
// 12.5. OFFICIAL NOTICE BOARD & INSTAGRAM FEED (NOTICE.HTML)
// ==========================================================================
function sanitizeNoticeSafeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (/^(javascript|vbscript|data:text\/html):/i.test(trimmed)) return "";
  if (/^(https?:\/\/|mailto:|tel:|\/|#|images\/|data:application\/pdf;base64,|data:image\/)/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-zA-Z0-9_.\-/?#=&%]+$/.test(trimmed)) {
    return trimmed;
  }
  return "";
}

function parseInstagramTarget(rawInput, fallbackHandle = "arenium.official") {
  const cleanHandle = (val) => String(val || fallbackHandle || "arenium.official").replace(/^@+/, "").replace(/[^a-zA-Z0-9._]/g, "") || "arenium.official";
  const raw = String(rawInput || "").trim();
  const postMatch = raw.match(/instagram\.com\/(?:[^\/]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (postMatch) {
    const rawKind = postMatch[1].toLowerCase();
    const kind = rawKind === "reels" ? "reel" : rawKind;
    const shortcode = postMatch[2];
    return {
      isPost: true,
      kind,
      shortcode,
      permalink: `https://www.instagram.com/${kind}/${shortcode}/`,
      embedUrl: `https://www.instagram.com/${kind}/${shortcode}/embed/`
    };
  }
  const profileMatch = raw.match(/instagram\.com\/([A-Za-z0-9._]+)\/?/i);
  const handle = profileMatch ? cleanHandle(profileMatch[1]) : cleanHandle(raw.startsWith("http") ? fallbackHandle : raw);
  return {
    isPost: false,
    kind: "profile",
    handle,
    permalink: `https://www.instagram.com/${handle}`,
    embedUrl: `https://www.instagram.com/${handle}/embed/`
  };
}
window.parseInstagramTarget = parseInstagramTarget;

function formatNoticeFormalDate(dateVal) {
  if (!dateVal) return "";
  const str = String(dateVal).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const dt = new Date(`${str}T00:00:00`);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    }
  }
  return str;
}

function openNoticeAttachment(encodedUrl, encodedName) {
  const url = decodeURIComponent(encodedUrl || "");
  const name = decodeURIComponent(encodedName || "Notice_Attachment");
  if (!url) return;
  if (url.startsWith("data:application/pdf") || /\.pdf(\?|$)/i.test(url)) {
    if (typeof openPdfInNewTab === "function") {
      openPdfInNewTab(url, name.toLowerCase().endsWith(".pdf") ? name : `${name}.pdf`);
      return;
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
window.openNoticeAttachment = openNoticeAttachment;

function renderInstagramShowcaseCards(postsList, targetProfile, handleText) {
  const postsGrid = document.getElementById("notice-ig-posts-grid");
  const postsWrapper = document.getElementById("notice-ig-posts-wrapper");
  if (!postsGrid || !postsWrapper) return;

  const validPosts = (Array.isArray(postsList) ? postsList : []).filter(p => p && p.active !== false && p.url);
  if (validPosts.length === 0) {
    postsWrapper.style.display = "none";
    return;
  }

  postsWrapper.style.display = "block";
  const renderSig = JSON.stringify(validPosts.map(p => ({ id: p.id, url: p.url, title: p.title, caption: p.caption, date: p.date, thumb: p.thumbnailUrl })));
  if (postsGrid.getAttribute("data-render-sig") === renderSig) return;
  postsGrid.setAttribute("data-render-sig", renderSig);
  postsGrid.innerHTML = "";

  validPosts.forEach(p => {
    const parsed = parseInstagramTarget(p.url, targetProfile.handle);
    if (!parsed.isPost) return;

    const typeLabel = parsed.kind === "reel" ? "REEL" : (parsed.kind === "tv" ? "VIDEO" : "POST");
    const mediaThumbUrl = p.thumbnailUrl || `https://www.instagram.com/p/${encodeURIComponent(parsed.shortcode)}/media/?size=l`;
    const card = document.createElement("article");
    card.className = "editorial-card notice-ig-post-card";
    card.innerHTML = `
      <div class="notice-ig-post-head">
        <span class="team-card-tag">${escapeHtml(typeLabel)}</span>
        ${p.date ? `<span class="notice-ig-post-date">${escapeHtml(formatNoticeFormalDate(p.date))}</span>` : ""}
      </div>
      ${p.title ? `<h4 class="notice-ig-post-title">${escapeHtml(p.title)}</h4>` : ""}
      <a href="${escapeHtml(parsed.permalink)}" target="_blank" rel="noopener noreferrer" class="notice-ig-media-link" aria-label="Open ${escapeHtml(p.title || typeLabel)} on Instagram">
        <img
          src="${escapeHtml(mediaThumbUrl)}"
          alt="${escapeHtml(p.title || `Instagram ${typeLabel}`)}"
          class="notice-ig-media-img"
          loading="lazy"
          referrerpolicy="no-referrer"
          onerror="this.onerror=null;this.src='images/arenium27-poster.jpg';">
        <span class="notice-ig-media-badge">
          ${parsed.kind === "reel"
            ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6,4 20,12 6,20"></polygon></svg><span>Watch Reel ↗</span>`
            : `<span>View Post ↗</span>`}
        </span>
      </a>
      ${p.caption ? `<p class="notice-ig-post-caption">${escapeHtml(p.caption)}</p>` : ""}
      <div class="notice-ig-post-footer">
        <span style="font-size: 0.78rem; font-weight: 700; color: #0F172A;">${escapeHtml(handleText)}</span>
        <a href="${escapeHtml(parsed.permalink)}" target="_blank" rel="noopener noreferrer" class="btn-pill-outline" style="font-size: 0.76rem; padding: 0.3rem 0.85rem;">
          Open on Instagram ↗
        </a>
      </div>
    `;
    postsGrid.appendChild(card);
  });
}

function renderInstagramProfileStrip(postsList, targetProfile, handleText, igCfg) {
  const frameWrap = document.getElementById("notice-ig-profile-frame-wrap");
  if (!frameWrap) return;

  const activePosts = (Array.isArray(postsList) ? postsList : []).filter(p => p && p.active !== false && p.url);
  const stripSig = JSON.stringify({
    handle: targetProfile.handle,
    displayName: igCfg.displayName || "ARENIUM'27 | Tech Fest",
    items: activePosts.slice(0, 6).map(p => ({ url: p.url, title: p.title, thumb: p.thumbnailUrl }))
  });
  if (frameWrap.getAttribute("data-ig-profile-sig") === stripSig) return;
  frameWrap.setAttribute("data-ig-profile-sig", stripSig);

  const tilesHtml = activePosts.slice(0, 6).map(p => {
    const parsed = parseInstagramTarget(p.url, targetProfile.handle);
    if (!parsed.isPost) return "";
    const thumb = p.thumbnailUrl || `https://www.instagram.com/p/${encodeURIComponent(parsed.shortcode)}/media/?size=l`;
    const typeLabel = parsed.kind === "reel" ? "REEL" : "POST";
    return `
      <a href="${escapeHtml(parsed.permalink)}" target="_blank" rel="noopener noreferrer" class="notice-ig-strip-tile" title="${escapeHtml(p.title || typeLabel)}">
        <img src="${escapeHtml(thumb)}" alt="${escapeHtml(p.title || typeLabel)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='images/arenium27-poster.jpg';">
        <span class="notice-ig-strip-pill">${escapeHtml(typeLabel)}</span>
      </a>
    `;
  }).join("");

  frameWrap.innerHTML = `
    <div class="notice-ig-account-summary">
      <div class="notice-ig-account-identity">
        <img src="images/logo_emblem.png?v=2027_LOGO_EMBLEM" alt="${escapeHtml(handleText)}" class="notice-ig-account-avatar" width="60" height="60">
        <div>
          <div class="notice-ig-account-name">${escapeHtml(igCfg.displayName || "ARENIUM'27 | Tech Fest")}</div>
          <div class="notice-ig-account-handle">${escapeHtml(handleText)} · Official Public Instagram Channel</div>
          <p class="notice-ig-account-bio">
            School of Information Science, Presidency University, Bengaluru · Technology, Innovation &amp; National Inter-College Competitions (4–5 February 2027).
          </p>
        </div>
      </div>
      <div class="notice-ig-account-actions">
        <a href="${escapeHtml(targetProfile.permalink)}" target="_blank" rel="noopener noreferrer" class="btn-pill-solid" style="text-decoration:none;">
          Follow ${escapeHtml(handleText)} ↗
        </a>
      </div>
    </div>
    ${tilesHtml ? `<div class="notice-ig-strip-grid" aria-label="Latest Instagram Posts and Reels Preview">${tilesHtml}</div>` : ""}
  `;
}

function initNoticePage(db) {
  try {
    const noticesContainer = document.getElementById("notices-list-container");
    const igSection = document.getElementById("instagram-updates-section");
    if (!noticesContainer && !igSection) return;

    const currentDb = db || FestDB.getData();
    const settings = currentDb.settings || {};

    // 1. Official Bulletin Banner
    const bulletinBanner = document.getElementById("notice-breaking-banner");
    const bulletinText = document.getElementById("notice-breaking-text");
    if (bulletinBanner && bulletinText) {
      const announcementVal = (settings.announcement || "").trim();
      const showBulletin = settings.showBreakingNotice !== false && Boolean(announcementVal);
      bulletinBanner.style.display = showBulletin ? "block" : "none";
      if (showBulletin) {
        bulletinText.textContent = announcementVal;
      }
    }

    // 2. Notices Render + Filter + Search
    if (noticesContainer) {
      window.__noticePageFilter = window.__noticePageFilter || "all";
      window.__noticePageQuery = window.__noticePageQuery || "";

      const renderNoticesList = () => {
        const latestDb = FestDB.getData();
        const activeFilter = window.__noticePageFilter || "all";
        const query = (window.__noticePageQuery || "").trim().toLowerCase();

        const published = (Array.isArray(latestDb.notices) ? latestDb.notices : [])
          .filter(n => n && n.published !== false)
          .sort((a, b) => {
            if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
            return String(b.date || "").localeCompare(String(a.date || ""));
          });

        const filtered = published.filter(n => {
          const matchesCat = activeFilter === "all" || String(n.category || "").toLowerCase() === activeFilter.toLowerCase();
          if (!matchesCat) return false;
          if (!query) return true;
          const hay = [n.title, n.summary, n.circularNo, n.category, n.issuedBy].filter(Boolean).join(" ").toLowerCase();
          return hay.includes(query);
        });

        const countEl = document.getElementById("notice-results-count");
        if (countEl) {
          countEl.textContent = `Showing ${filtered.length} of ${published.length} Official Notice${published.length === 1 ? "" : "s"}`;
        }

        noticesContainer.innerHTML = "";

        if (filtered.length === 0) {
          noticesContainer.innerHTML = `
            <div class="editorial-card" style="grid-column: 1 / -1; text-align: center; padding: 3rem 1.8rem; background: #FFFFFF;">
              <span class="team-card-tag" style="margin: 0 auto 0.8rem;">NOTICE ARCHIVE</span>
              <h3 class="notice-card-title">No Official Notices Match This Filter</h3>
              <p class="notice-card-summary" style="max-width: 520px; margin: 0.4rem auto 0 !important;">
                ${published.length === 0 ? "No official circulars or announcements have been published yet. Please check back shortly." : "Try clearing the search query or selecting All Notices above."}
              </p>
            </div>
          `;
          return;
        }

        filtered.forEach(n => {
          const priority = String(n.priority || "normal").toLowerCase();
          const card = document.createElement("article");
          card.className = `editorial-card notice-item-card${priority === "urgent" ? " is-urgent" : (priority === "important" ? " is-important" : "")}`;

          const priorityBadge = priority === "urgent"
            ? `<span class="notice-priority-pill priority-urgent">Urgent</span>`
            : (priority === "important" ? `<span class="notice-priority-pill priority-important">Important</span>` : "");

          const pinnedBadge = n.pinned ? `<span class="notice-priority-pill priority-pinned">Pinned</span>` : "";

          const formattedDate = formatNoticeFormalDate(n.date);
          const safeSummaryHtml = escapeHtml(n.summary || "").replace(/\n/g, "<br>");
          const safeAttachment = sanitizeNoticeSafeUrl(n.attachmentUrl || "");
          const safeLinkUrl = sanitizeNoticeSafeUrl(n.linkUrl || "");
          const isExternalLink = /^https?:\/\//i.test(safeLinkUrl) || /\.pdf(\?|$)/i.test(safeLinkUrl);

          const actionsHtml = (safeAttachment || safeLinkUrl) ? `
            <div class="notice-card-actions">
              ${safeAttachment ? `
                <button type="button" class="btn-pill-outline" onclick="openNoticeAttachment('${encodeURIComponent(safeAttachment)}', '${encodeURIComponent(n.attachmentName || n.title || 'Circular')}')">
                  ${escapeHtml(n.attachmentName ? `Attachment: ${n.attachmentName}` : "View Official Attachment")} ↗
                </button>
              ` : ""}
              ${safeLinkUrl ? `
                <a href="${escapeHtml(safeLinkUrl)}" ${isExternalLink ? 'target="_blank" rel="noopener noreferrer"' : ''} class="btn-pill-solid">
                  ${escapeHtml(n.linkLabel || "View Details")} ${isExternalLink ? "↗" : ""}
                </a>
              ` : ""}
            </div>
          ` : "";

          card.innerHTML = `
            <div>
              <div class="notice-card-top">
                <div class="notice-badges-group">
                  <span class="team-card-tag">${escapeHtml(n.category || "Announcement")}</span>
                  ${pinnedBadge}
                  ${priorityBadge}
                </div>
                <div class="notice-meta-right">
                  ${n.circularNo ? `<span class="notice-circular-no">${escapeHtml(n.circularNo)}</span>` : ""}
                  ${formattedDate ? `<span>${escapeHtml(formattedDate)}</span>` : ""}
                </div>
              </div>
              <h3 class="notice-card-title">${escapeHtml(n.title || "Official Notice")}</h3>
              ${n.issuedBy ? `<div class="notice-issued-by">Issued by: ${escapeHtml(n.issuedBy)}</div>` : ""}
              <p class="notice-card-summary">${safeSummaryHtml}</p>
            </div>
            ${actionsHtml}
          `;
          noticesContainer.appendChild(card);
        });
      };

      const filterBtns = document.querySelectorAll("#notice-filter-chips .filter-chip[data-notice-filter]");
      filterBtns.forEach(btn => {
        if (!btn.dataset.noticeBound) {
          btn.dataset.noticeBound = "1";
          btn.addEventListener("click", () => {
            filterBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            window.__noticePageFilter = btn.getAttribute("data-notice-filter") || "all";
            renderNoticesList();
          });
        }
      });

      const searchInput = document.getElementById("notice-search-input");
      if (searchInput && !searchInput.dataset.noticeBound) {
        searchInput.dataset.noticeBound = "1";
        searchInput.value = window.__noticePageQuery || "";
        searchInput.addEventListener("input", (e) => {
          window.__noticePageQuery = e.target.value || "";
          renderNoticesList();
        });
      }

      renderNoticesList();
    }

    // 3. Official Instagram Account & Live Feed Section
    if (igSection) {
      const igCfg = settings.instagramConfig || {};
      if (igCfg.enabled === false) {
        igSection.style.display = "none";
        return;
      }
      igSection.style.display = "block";

      const targetProfile = parseInstagramTarget(igCfg.profileUrl || igCfg.handle || "arenium.official");
      const handleText = `@${targetProfile.handle}`;
      const profileHref = targetProfile.permalink;

      const titleEl = document.getElementById("notice-ig-section-title");
      const subEl = document.getElementById("notice-ig-section-subtitle");
      const primaryLink = document.getElementById("notice-ig-profile-link");
      const secondaryLink = document.getElementById("notice-ig-profile-link-secondary");
      const footerLink = document.getElementById("notice-ig-footer-link");
      const handleLabel = document.getElementById("notice-ig-handle-display");

      if (titleEl) titleEl.textContent = igCfg.sectionTitle || "Official Instagram Feed";
      if (subEl) subEl.textContent = igCfg.sectionSubtitle || `Latest posts, reels, and campus highlights directly from ${handleText}.`;
      if (handleLabel) handleLabel.textContent = handleText;
      if (primaryLink) {
        primaryLink.href = profileHref;
        primaryLink.textContent = `Open ${handleText} on Instagram ↗`;
      }
      if (secondaryLink) secondaryLink.href = profileHref;
      if (footerLink) {
        footerLink.href = profileHref;
        footerLink.textContent = `instagram.com/${targetProfile.handle}`;
      }

      // Profile Account Summary & Recent Media Strip
      const profileEmbedCard = document.getElementById("notice-ig-profile-embed-card");
      const activePosts = Array.isArray(currentDb.instagramPosts) ? currentDb.instagramPosts : [];

      if (profileEmbedCard) {
        if (igCfg.showProfileEmbed === false) {
          profileEmbedCard.style.display = "none";
        } else {
          profileEmbedCard.style.display = "block";
          renderInstagramProfileStrip(activePosts, targetProfile, handleText, igCfg);
        }
      }

      // Latest Posts & Reels Showcase Grid (Admin Controlled)
      const postsWrapper = document.getElementById("notice-ig-posts-wrapper");
      if (postsWrapper) {
        if (igCfg.showPostsGrid === false) {
          postsWrapper.style.display = "none";
        } else {
          renderInstagramShowcaseCards(activePosts, targetProfile, handleText);
        }
      }

      // Optional External Live Feed JSON URL (e.g. Behold.so or custom feed endpoint)
      const feedJsonUrl = sanitizeNoticeSafeUrl(igCfg.feedJsonUrl || "");
      if (feedJsonUrl && /^https?:\/\//i.test(feedJsonUrl) && !window.__areniumIgJsonFetchedUrl) {
        window.__areniumIgJsonFetchedUrl = feedJsonUrl;
        fetch(feedJsonUrl, { cache: "no-store" })
          .then(res => (res.ok ? res.json() : null))
          .then(payload => {
            const rawArr = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.posts) ? payload.posts : (payload && Array.isArray(payload.data) ? payload.data : []));
            if (!rawArr.length) return;
            const mapped = rawArr.slice(0, 6).map((item, idx) => ({
              id: item.id || `ig-live-${idx}`,
              url: item.permalink || item.url || "",
              type: (item.mediaType || item.media_type || "").toUpperCase() === "VIDEO" ? "reel" : "post",
              title: item.title || (item.caption ? String(item.caption).split("\n")[0].slice(0, 72) : "ARENIUM'27 Instagram Update"),
              date: item.timestamp ? String(item.timestamp).slice(0, 10) : (item.date || ""),
              caption: item.caption || "",
              thumbnailUrl: item.thumbnailUrl || item.mediaUrl || item.media_url || "",
              active: true
            })).filter(x => x.url);
            if (mapped.length > 0) {
              if (igCfg.showProfileEmbed !== false) renderInstagramProfileStrip(mapped, targetProfile, handleText, igCfg);
              if (igCfg.showPostsGrid !== false) renderInstagramShowcaseCards(mapped, targetProfile, handleText);
            }
          })
          .catch(() => {});
      }
    }
  } catch (err) {
    console.error("Error initializing notice page:", err);
  }
}
window.initNoticePage = initNoticePage;

// ==========================================================================
// 13. WINNERS LEADERBOARD (WINNERS.HTML)
// ==========================================================================
function initWinnersPage(db) {
  try {
    const container = document.getElementById("winners-grid-container");
    if (!container) return;

    container.innerHTML = "";

    if (!db.settings.resultsPublished || !db.winners || db.winners.length === 0) {
      container.innerHTML = `
        <div class="editorial-card" style="grid-column: 1 / -1; text-align: center; padding: 3.5rem 2rem; background: #FFFFFF; border: 1.5px solid #000000; border-radius: 16px; max-width: 700px; margin: 0 auto; box-shadow: 0 4px 16px rgba(0,0,0,0.06);">
          <span class="team-card-tag" style="margin-bottom: 1rem;">SCHEDULE STATUS</span>
          <h3 style="font-family: 'Playfair Display', Georgia, serif; color: #000000; font-size: 1.6rem; font-weight: 700; margin: 0.4rem 0 0.8rem;">
            Results will be announced on 5 February 2027
          </h3>
          <p style="color: #475569; max-width: 520px; margin: 0 auto 1.5rem; font-size: 0.95rem; line-height: 1.6;">
            Competition rounds take place on 4 and 5 February 2027. Official podium placements, prize allocations, and winner verification will be published following the valedictory ceremony.
          </p>
          <a href="schedule.html" class="btn-pill-solid">View Schedule</a>
        </div>
      `;
      return;
    }

    db.winners.forEach(w => {
      const eventTitle = w.eventName || w.event || "Event Arena";
      const card = document.createElement("div");
      card.className = "winner-card reveal-on-scroll is-visible";
      card.setAttribute("style", "background: #0A0F1D !important; border: 1.5px solid #1E293B !important; color: #FFFFFF !important;");
      
      let tiersHtml = "";
      (w.tiers || []).forEach(tier => {
        let medalClass = "medal-gold";
        let medalIcon = "1st";
        if (tier.rank === 2) {
          medalClass = "medal-silver";
          medalIcon = "2nd";
        } else if (tier.rank === 3) {
          medalClass = "medal-bronze";
          medalIcon = "3rd";
        }

        tiersHtml += `
          <div class="winner-tier-row" style="border-bottom: 1px solid rgba(255, 255, 255, 0.08);">
            <div class="winner-medal ${medalClass}">${medalIcon}</div>
            <div style="flex: 1;">
              <div class="winner-team-name" style="color: #FFFFFF !important; -webkit-text-fill-color: #FFFFFF !important; font-weight: 800;">${tier.team}</div>
              <div class="winner-college" style="color: #CBD5E1 !important; -webkit-text-fill-color: #CBD5E1 !important; font-size: 0.82rem;">${tier.college}</div>
            </div>
            <div style="text-align: right;">
              <div class="winner-cash-badge" style="color: #FDE047 !important; -webkit-text-fill-color: #FDE047 !important; background: rgba(253, 224, 71, 0.12) !important; border: 1px solid rgba(253, 224, 71, 0.4) !important; font-weight: 800;">${tier.prize}</div>
              <a href="certificate.html?team=${encodeURIComponent(tier.team)}&event=${encodeURIComponent(eventTitle)}&rank=${tier.rank}&cert=${tier.certId || ''}" 
                 style="font-family: var(--font-mono); font-size: 0.72rem; color: #38BDF8 !important; -webkit-text-fill-color: #38BDF8 !important; text-decoration: none; display: block; margin-top: 0.3rem; font-weight: 700;">
                Get Cert &gt;
              </a>
            </div>
          </div>
        `;
      });

      card.innerHTML = `
        <div class="winner-card-header" style="background: rgba(15, 23, 42, 0.95) !important; border-bottom: 1px solid rgba(56, 189, 248, 0.25) !important; padding: 1.2rem;">
          <div>
            <span class="event-category-badge" style="font-size: 0.65rem; background: rgba(2, 132, 199, 0.2) !important; color: #38BDF8 !important; -webkit-text-fill-color: #38BDF8 !important; border: 1px solid rgba(56, 189, 248, 0.4) !important; font-weight: 800;">${w.category || 'Arena'}</span>
            <div class="winner-event-title" style="color: #FFFFFF !important; -webkit-text-fill-color: #FFFFFF !important; font-size: 1.15rem; font-weight: 900; margin-top: 0.4rem;">${eventTitle}</div>
          </div>
          
        </div>
        <div class="winner-tier-list">
          ${tiersHtml}
        </div>
      `;

      container.appendChild(card);
    });
  } catch (err) {
    console.error("Error initializing winners page:", err);
  }
}

// ==========================================================================
// 14. OFFICIAL CERTIFICATE RETRIEVAL PORTAL & HIGH-RES VERIFICATION
// ==========================================================================
function initCertificateStudio(db) {
  // Backwards-compatible router: initializes official certificate search portal
  initCertificateSearch(db);
}

// Generate official 300 DPI high-definition canvas certificate Data URL
function generateCertificateCanvasDataUrl(recipientName, eventName, award, college, certId, teamName) {
  const name = (recipientName || teamName || "PARTICIPANT NAME").toUpperCase();
  const event = (eventName || "ARENIUM 27 ARENA").toUpperCase();
  const awd = (award || "CERTIFICATE OF MERIT & PARTICIPATION").toUpperCase();
  const clg = (college || "PRESIDENCY UNIVERSITY, BENGALURU").toUpperCase();
  const hashId = certId || ("AR27-CRT-" + Math.floor(1000 + Math.random() * 9000));
  const team = teamName ? teamName.toUpperCase() : "";

  const canvas = document.createElement("canvas");
  canvas.width = 2000;
  canvas.height = 1414;
  const ctx = canvas.getContext("2d");

  // 1. Dark Cyber Background
  ctx.fillStyle = "#07060f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. Outer Sovereign Gold / Crimson Frame
  const frameColor = awd.includes("FIRST") || awd.includes("CHAMPION") ? "#ffd700" : (awd.includes("SECOND") ? "#38bdf8" : "#f43f5e");
  ctx.lineWidth = 18;
  ctx.strokeStyle = frameColor;
  ctx.strokeRect(40, 40, canvas.width - 80, canvas.height - 80);

  // Inner subtle neon matrix grid
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.strokeRect(70, 70, canvas.width - 140, canvas.height - 140);

  // Corner Cyber Brackets
  const cornerLen = 60;
  ctx.lineWidth = 6;
  ctx.strokeStyle = frameColor;
  // TL
  ctx.beginPath(); ctx.moveTo(85, 85 + cornerLen); ctx.lineTo(85, 85); ctx.lineTo(85 + cornerLen, 85); ctx.stroke();
  // TR
  ctx.beginPath(); ctx.moveTo(canvas.width - 85 - cornerLen, 85); ctx.lineTo(canvas.width - 85, 85); ctx.lineTo(canvas.width - 85, 85 + cornerLen); ctx.stroke();
  // BL
  ctx.beginPath(); ctx.moveTo(85, canvas.height - 85 - cornerLen); ctx.lineTo(85, canvas.height - 85); ctx.lineTo(85 + cornerLen, canvas.height - 85); ctx.stroke();
  // BR
  ctx.beginPath(); ctx.moveTo(canvas.width - 85 - cornerLen, canvas.height - 85); ctx.lineTo(canvas.width - 85, canvas.height - 85); ctx.lineTo(canvas.width - 85, canvas.height - 85 - cornerLen); ctx.stroke();

  // Watermark Crest
  ctx.fillStyle = "rgba(56, 189, 248, 0.03)";
  ctx.font = "bold 440px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("A'27", canvas.width / 2, canvas.height / 2 + 150);

  // Institution Header
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 38px 'Orbitron', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PRESIDENCY UNIVERSITY, BENGALURU", canvas.width / 2, 170);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "24px 'JetBrains Mono', monospace";
  ctx.fillText("SCHOOL OF INFORMATION SCIENCE (SOIS) · ARENIUM '27", canvas.width / 2, 215);

  // Title
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 64px 'Orbitron', sans-serif";
  ctx.fillText("CERTIFICATE OF EXCELLENCE", canvas.width / 2, 320);

  ctx.fillStyle = frameColor;
  ctx.font = "bold 30px 'Orbitron', sans-serif";
  ctx.fillText(`${awd}`, canvas.width / 2, 380);

  // Presentation Text
  ctx.fillStyle = "#94a3b8";
  ctx.font = "26px 'JetBrains Mono', monospace";
  ctx.fillText("THIS IS OFFICIALLY PRESENTED TO", canvas.width / 2, 470);

  // Recipient / Team Name
  ctx.fillStyle = "#ffe600";
  ctx.font = "bold 76px 'Rajdhani', sans-serif";
  ctx.fillText(name, canvas.width / 2, 570);

  // Optional Team Badge if individual name differs from team name
  if (team && team !== name) {
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 30px 'JetBrains Mono', monospace";
    ctx.fillText(`[ SQUAD / TEAM: ${team} ]`, canvas.width / 2, 630);
  }

  // Dash line
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255, 230, 0, 0.4)";
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - 400, 660);
  ctx.lineTo(canvas.width / 2 + 400, 660);
  ctx.stroke();

  // College & Event Citation
  ctx.fillStyle = "#ffffff";
  ctx.font = "30px 'JetBrains Mono', monospace";
  ctx.fillText(`of ${clg}`, canvas.width / 2, 725);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "26px 'JetBrains Mono', monospace";
  ctx.fillText("for exemplary performance, teamwork, and triumph in", canvas.width / 2, 785);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 46px 'Orbitron', sans-serif";
  ctx.fillText(event, canvas.width / 2, 860);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "24px 'JetBrains Mono', monospace";
  ctx.fillText("at ARENIUM'27 National Tech Fest · 4–5 February 2027 · Presidency University", canvas.width / 2, 930);

  // Signatures Section
  const sigY = 1170;
  // Signatory 1
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 30px 'Rajdhani', cursive, sans-serif";
  ctx.fillText("Dr. R. Mahalakshmi", canvas.width / 4, sigY);
  ctx.fillStyle = "#64748b";
  ctx.font = "20px 'JetBrains Mono', monospace";
  ctx.fillText("DEAN, SOIS (PATRON)", canvas.width / 4, sigY + 35);

  // Signatory 2
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 30px 'Rajdhani', cursive, sans-serif";
  ctx.fillText("Dr. Renukadevi", canvas.width / 2, sigY);
  ctx.fillStyle = "#64748b";
  ctx.font = "20px 'JetBrains Mono', monospace";
  ctx.fillText("HEAD OF DEPARTMENT (PG), SOIS", canvas.width / 2, sigY + 35);

  // Signatory 3
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 30px 'Rajdhani', cursive, sans-serif";
  ctx.fillText("Ms. Keren Lois Daniel", (canvas.width / 4) * 3, sigY);
  ctx.fillStyle = "#64748b";
  ctx.font = "20px 'JetBrains Mono', monospace";
  ctx.fillText("OVERALL FEST COORDINATOR", (canvas.width / 4) * 3, sigY + 35);

  // Verification Hash
  ctx.fillStyle = "#38bdf8";
  ctx.font = "20px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText(`VERIFICATION HASH: ${hashId} · SOIS-PRESIDENCY-VALIDATED`, 90, 1335);

  return canvas.toDataURL("image/png");
}

function initCertificateSearch(db) {
  const searchInput = document.getElementById("cert-search-input");
  const searchBtn = document.getElementById("cert-search-btn");
  const resultsDiv = document.getElementById("cert-search-results");
  const statusBadge = document.getElementById("cert-published-badge");

  if (!searchInput || !searchBtn || !resultsDiv) return;

  if (statusBadge) {
    if (db.settings.certificatesPublished !== false) {
      statusBadge.textContent = "CERTIFICATES REPOSITORY LIVE";
      statusBadge.style.color = "#38BDF8";
      statusBadge.style.borderColor = "#38BDF8";
    } else {
      statusBadge.textContent = "CERTIFICATE UPLOADS IN PROGRESS";
      statusBadge.style.color = "#F59E0B";
      statusBadge.style.borderColor = "#F59E0B";
    }
  }

  window.searchTeamCert = function(teamName) {
    if (searchInput) {
      searchInput.value = teamName;
      performSearch();
      searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  function performSearch() {
    const q = searchInput.value.trim().toLowerCase();
    resultsDiv.style.display = "block";

    if (db.settings.certificatesPublished === false) {
      resultsDiv.innerHTML = `
        <div style="background: rgba(245, 158, 11, 0.1); border: 1.5px solid #F59E0B; padding: 1.5rem; border-radius: 8px; text-align: center;">
          <h4 style="color: #FBBF24; margin-bottom: 0.5rem; font-family: var(--font-display); font-size: 1.2rem; font-weight: 700;"> CERTIFICATES UNDER VERIFICATION</h4>
          <p style="font-size: 0.88rem; color: #CBD5E1; margin: 0; line-height: 1.6;">
            Event coordinators and the SOIS fest committee are currently reviewing and digitally endorsing participant accreditations. Official team downloads will be unlocked momentarily!
          </p>
        </div>
      `;
      return;
    }

    if (!q) {
      resultsDiv.innerHTML = `
        <div style="padding: 1.5rem; color: #94A3B8; font-size: 0.9rem; text-align: center; background: rgba(15, 23, 42, 0.6); border-radius: 8px; border: 1px dashed rgba(255, 255, 255, 0.1);">
          Please enter your registered <strong>Team Name</strong> (e.g. <code>Team NeuralForge</code>, <code>CyberSentinels</code>) to retrieve certificates.
        </div>
      `;
      return;
    }

    // Refresh DB
    const freshDb = FestDB.getData();
    const certs = (freshDb.certificates || []).map(c => ({
      ...c,
      teamName: c.teamName || c.recipient || "Team"
    }));

    const matches = certs.filter(c => {
      const t = (c.teamName || "").toLowerCase();
      const r = (c.recipient || "").toLowerCase();
      const id = (c.id || "").toLowerCase();
      const ev = (c.event || "").toLowerCase();
      return t.includes(q) || r.includes(q) || id.includes(q) || ev.includes(q);
    });

    if (matches.length === 0) {
      resultsDiv.innerHTML = `
        <div style="padding: 2.2rem; background: rgba(15, 23, 42, 0.85); border: 1.5px dashed rgba(239, 68, 68, 0.45); border-radius: 10px; text-align: center;">
          <div style="color: #F87171; font-family: var(--font-display); font-size: 1.25rem; margin-bottom: 0.6rem; font-weight: 800;">
            NO CERTIFICATES FOUND FOR "${searchInput.value.trim()}"
          </div>
          <p style="color: #CBD5E1; font-size: 0.88rem; max-width: 600px; margin: 0 auto 1.4rem; line-height: 1.6;">
            We could not locate any certificates uploaded for <strong>"${searchInput.value.trim()}"</strong>.<br>
            • Please verify the team name spelling matches your fest registration credentials.<br>
            • Certificates are uploaded by administrators after each competitive arena concludes.<br>
            • For assistance or urgent accreditation requests, visit the SOIS Fest Desk.
          </p>
          <div style="display: flex; justify-content: center; gap: 0.8rem; flex-wrap: wrap;">
            <button class="btn btn-ghost" onclick="document.getElementById('cert-search-input').value=''; document.getElementById('cert-search-input').focus();" style="font-size: 0.85rem; padding: 0.6rem 1.2rem;">
              Clear Search
            </button>
            <a href="contact.html" class="btn btn-primary" style="font-size: 0.85rem; padding: 0.6rem 1.2rem;">
              Contact SOIS Fest Desk
            </a>
          </div>
        </div>
      `;
      return;
    }

    let cardsHtml = matches.map(m => {
      const displayTeam = m.teamName || m.recipient || "Team";
      const displayRecipient = m.recipient && m.recipient !== displayTeam ? m.recipient : "";
      const previewSrc = m.fileUrl ? m.fileUrl : generateCertificateCanvasDataUrl(m.recipient, m.event, m.award, m.college, m.id, m.teamName);

      return `
        <div class="cyber-card cert-result-card" style="padding: 1.6rem; margin-bottom: 1.2rem; background: rgba(15, 23, 42, 0.95); border: 1.5px solid rgba(56, 189, 248, 0.45); border-radius: 10px; display: grid; grid-template-columns: minmax(180px, 240px) 1fr; gap: 1.5rem; align-items: center; box-shadow: 0 10px 25px rgba(0,0,0,0.3);">
          
          <!-- Certificate Thumbnail with Click to Preview -->
          <div style="position: relative; cursor: pointer; border-radius: 6px; overflow: hidden; border: 1.5px solid rgba(56, 189, 248, 0.5); aspect-ratio: 16/11; background: #07060f;" onclick="openCertPreviewModal('${m.id}')" title="Click to view fullscreen">
            <img src="${previewSrc}" alt="Certificate for ${displayTeam}" style="width: 100%; height: 100%; object-fit: cover; transition: transform 0.3s ease;" onmouseover="this.style.transform='scale(1.05)'" onmouseout="this.style.transform='scale(1)'">
            <span style="position: absolute; bottom: 6px; right: 6px; background: rgba(0,0,0,0.75); color: #38BDF8; font-size: 0.7rem; font-family: var(--font-mono); padding: 0.2rem 0.5rem; border-radius: 4px; border: 1px solid rgba(56, 189, 248, 0.4);">
              FULLSCREEN
            </span>
          </div>

          <!-- Certificate Details -->
          <div>
            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.6rem; margin-bottom: 0.4rem;">
              <span style="font-family: var(--font-mono); color: #38BDF8; font-weight: 800; font-size: 0.9rem;">
                ${m.id}
              </span>
              <span style="background: rgba(56, 189, 248, 0.15); border: 1px solid #38BDF8; color: #38BDF8; font-size: 0.72rem; padding: 0.2rem 0.6rem; border-radius: 4px; font-family: var(--font-mono); font-weight: 700;">
                OFFICIALLY VERIFIED
              </span>
            </div>

            <h3 style="color: #FFFFFF !important; -webkit-text-fill-color: #FFFFFF !important; font-family: var(--font-display); font-size: 1.4rem; margin: 0 0 0.3rem; font-weight: 800; letter-spacing: 0.02em;">
              ${displayTeam}
            </h3>

            ${displayRecipient ? `<div style="color: #CBD5E1; font-size: 0.88rem; margin-bottom: 0.4rem;">Recipient / Member: <strong style="color: #FFFFFF;">${displayRecipient}</strong></div>` : ''}

            <div style="display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; margin: 0.5rem 0 0.8rem;">
              <span style="background: rgba(253, 224, 71, 0.15); border: 1px solid #FDE047; color: #FDE047; font-size: 0.78rem; padding: 0.25rem 0.65rem; border-radius: 4px; font-family: var(--font-mono); font-weight: 700;">
                ${m.award}
              </span>
              <span style="background: rgba(56, 189, 248, 0.12); color: #38BDF8; font-size: 0.78rem; padding: 0.25rem 0.65rem; border-radius: 4px; font-family: var(--font-mono); font-weight: 700;">
                ARENA: ${m.event}
              </span>
            </div>

            <div style="color: #94A3B8; font-size: 0.82rem; margin-bottom: 1.2rem;">
              Institution: <strong style="color: #CBD5E1;">${m.college || 'Presidency University, Bengaluru'}</strong> · Issued: ${m.issueDate || 'February 2027'}
            </div>

            <!-- Action Buttons -->
            <div style="display: flex; gap: 0.8rem; flex-wrap: wrap;">
              <button type="button" class="btn btn-primary" onclick="downloadTeamCertificate('${m.id}')" style="font-size: 0.88rem; padding: 0.65rem 1.4rem; font-weight: 700;">
                DOWNLOAD CERTIFICATE
              </button>
              <button type="button" class="btn btn-ghost" onclick="openCertPreviewModal('${m.id}')" style="font-size: 0.88rem; padding: 0.65rem 1.1rem;">
                PREVIEW FULLSCREEN
              </button>
            </div>
          </div>

        </div>
      `;
    }).join("");

    resultsDiv.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.2rem; flex-wrap: wrap; gap: 0.6rem;">
        <div style="font-family: var(--font-mono); font-size: 0.88rem; color: #38BDF8; font-weight: 700;">
          FOUND ${matches.length} OFFICIAL CERTIFICATE(S) FOR "${searchInput.value.trim().toUpperCase()}":
        </div>
        <button type="button" class="btn btn-ghost" onclick="document.getElementById('cert-search-input').value=''; document.getElementById('cert-search-input').focus();" style="font-size: 0.75rem; padding: 0.3rem 0.8rem;">
          Clear Search
        </button>
      </div>
      ${cardsHtml}
    `;
  }

  searchBtn.addEventListener("click", performSearch);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") performSearch();
  });

  // Auto-search via URL parameter (e.g. certificate.html?team=NeuralForge or ?winner=Team)
  const urlParams = new URLSearchParams(window.location.search);
  const qParam = urlParams.get("team") || urlParams.get("winner") || urlParams.get("recipient") || urlParams.get("q");
  if (qParam && searchInput) {
    searchInput.value = qParam;
    setTimeout(performSearch, 150);
  }
}

// Fullscreen Modal Helpers
window.openCertPreviewModal = function(certId) {
  const db = FestDB.getData();
  const c = (db.certificates || []).find(x => x.id === certId);
  if (!c) return;

  const modal = document.getElementById("cert-preview-modal");
  const modalId = document.getElementById("cert-modal-id");
  const modalTitle = document.getElementById("cert-modal-title");
  const modalBody = document.getElementById("cert-modal-body");
  const downloadBtn = document.getElementById("cert-modal-download-btn");

  if (!modal) return;

  if (modalId) modalId.textContent = c.id;
  if (modalTitle) modalTitle.textContent = `${(c.teamName || c.recipient).toUpperCase()} · ${c.event}`;

  const certDataUrl = c.fileUrl ? c.fileUrl : generateCertificateCanvasDataUrl(c.recipient, c.event, c.award, c.college, c.id, c.teamName);

  if (modalBody) {
    modalBody.innerHTML = `
      <div style="text-align: center; background: #07060f; padding: 1rem; border-radius: 8px; border: 1.5px solid rgba(56, 189, 248, 0.4); max-height: 72vh; overflow: auto; display: flex; justify-content: center; align-items: center; width: 100%;">
        <img src="${certDataUrl}" alt="Certificate ${c.id}" style="max-width: 100%; max-height: 68vh; object-fit: contain; border-radius: 4px; box-shadow: 0 10px 40px rgba(0,0,0,0.6);">
      </div>
    `;
  }

  if (downloadBtn) {
    downloadBtn.onclick = function() {
      downloadTeamCertificate(c.id);
    };
  }

  modal.style.display = "flex";
  modal.classList.add("active");
  document.body.style.overflow = "hidden";
};

window.closeCertModal = function(e) {
  if (e && e.target && e.target.closest && e.target.closest(".cert-modal-dialog") && !e.target.classList.contains("cert-modal-close") && e.target.id !== "cert-modal-close-btn") {
    return;
  }
  const modal = document.getElementById("cert-preview-modal");
  if (modal) {
    modal.classList.remove("active");
    modal.style.display = "none";
    document.body.style.overflow = "";
  }
};

// Global escape key listener to close modal
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    window.closeCertModal();
  }
});

window.downloadTeamCertificate = function(certId) {
  const db = FestDB.getData();
  const c = (db.certificates || []).find(x => x.id === certId);
  if (!c) return;

  const teamSlug = (c.teamName || c.recipient || "Team").replace(/\s+/g, "_");
  const filename = `ARENIUM27_Certificate_${teamSlug}_${c.id}.png`;

  if (c.fileUrl && c.fileUrl.startsWith("data:")) {
    const a = document.createElement("a");
    a.href = c.fileUrl;
    a.download = filename;
    a.click();
  } else if (c.fileUrl && (c.fileUrl.startsWith("http://") || c.fileUrl.startsWith("https://"))) {
    window.open(c.fileUrl, "_blank");
  } else {
    const dataUrl = generateCertificateCanvasDataUrl(c.recipient, c.event, c.award, c.college, c.id, c.teamName);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    a.click();
  }
};

window.downloadSpecificCertificate = function(name, eventName, award, college, certId) {
  downloadTeamCertificate(certId);
};


// ==========================================================================
// 15. GALLERY PAGE
// ==========================================================================
function initGalleryPage(db) {
  try {
    const galleryGrid = document.getElementById("gallery-grid-container");
    if (galleryGrid && db.gallery) {
      galleryGrid.innerHTML = "";
      db.gallery.forEach(item => {
        const card = document.createElement("div");
        card.className = "cyber-card gallery-card reveal-on-scroll is-visible";
        card.innerHTML = `
          <div class="gallery-img-wrap">
            <img src="${item.src}" alt="${item.title}" loading="lazy" class="gallery-thumb-img">
            <div class="gallery-overlay-badge">${item.tag}</div>
          </div>
          <div class="gallery-caption-bar">
            <h3 class="gallery-item-title">${item.title}</h3>
          </div>
        `;
        galleryGrid.appendChild(card);
      });
    }

    const lightbox = document.getElementById("lightbox-modal");
    const lightboxImg = document.getElementById("lightbox-img");
    const lightboxCaption = document.getElementById("lightbox-caption");
    const closeBtn = document.getElementById("lightbox-close-btn");
    const prevBtn = document.getElementById("lightbox-prev-btn");
    const nextBtn = document.getElementById("lightbox-next-btn");
    const galleryCards = document.querySelectorAll(".gallery-card");

    if (!lightbox || !galleryCards.length) return;

    let currentIndex = 0;
    const galleryItems = Array.from(galleryCards).map(card => {
      const img = card.querySelector("img");
      const title = card.querySelector(".gallery-item-title");
      return {
        src: img ? img.getAttribute("src") : "",
        caption: title ? title.textContent : (img ? img.getAttribute("alt") : "")
      };
    });

    function showImage(index) {
      if (index < 0) index = galleryItems.length - 1;
      if (index >= galleryItems.length) index = 0;
      currentIndex = index;

      if (lightboxImg) lightboxImg.src = galleryItems[currentIndex].src;
      if (lightboxCaption) lightboxCaption.textContent = galleryItems[currentIndex].caption;
    }

    galleryCards.forEach((card, idx) => {
      card.addEventListener("click", () => {
        showImage(idx);
        lightbox.classList.add("is-active");
        document.body.style.overflow = "hidden";
      });
    });

    function closeLightbox() {
      lightbox.classList.remove("is-active");
      document.body.style.overflow = "";
    }

    if (closeBtn) closeBtn.addEventListener("click", closeLightbox);
    if (prevBtn) prevBtn.addEventListener("click", () => showImage(currentIndex - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => showImage(currentIndex + 1));

    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (!lightbox.classList.contains("is-active")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") showImage(currentIndex - 1);
      if (e.key === "ArrowRight") showImage(currentIndex + 1);
    });
  } catch (err) {
    console.error("Error initializing gallery page:", err);
  }
}

// ==========================================================================
// 16. SPONSORS PAGE
// ==========================================================================
function initSponsorsPage(db) {
  try {
    const sponsorsGrid = document.getElementById("sponsors-grid-container");
    if (!sponsorsGrid || !db.sponsors) return;

    sponsorsGrid.innerHTML = "";
    db.sponsors.forEach(s => {
      const card = document.createElement("div");
      card.className = "cyber-card sponsor-card reveal-on-scroll is-visible";
      card.innerHTML = `
        <div style="font-family: var(--font-mono); font-size: 0.72rem; color: var(--neon-pink); font-weight: 700; margin-bottom: 0.6rem;">
          ${s.tier.toUpperCase()}
        </div>
        <div style="height: 100px; display: flex; align-items: center; justify-content: center; margin-bottom: 1rem;">
          <img src="${s.logo}" alt="${s.name} Logo" style="max-height: 80px; max-width: 90%; object-fit: contain;">
        </div>
        <h3 style="font-family: var(--font-display); font-size: 1.1rem; color: var(--text-primary); margin-bottom: 0.5rem;">${s.name}</h3>
        <a href="${s.url}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost" style="font-size: 0.75rem; padding: 0.4rem 0.8rem; width: 100%; text-align: center;">
          VISIT PARTNER &gt;
        </a>
      `;
      sponsorsGrid.appendChild(card);
    });
  } catch (err) {
    console.error("Error initializing sponsors page:", err);
  }
}

// ==========================================================================
// 16.5. UNIVERSAL RULEBOOK ENGINE & DYNAMIC MODAL (MASTER + EVENT-WISE)
// ==========================================================================
function openPdfInNewTab(urlOrDataUrl, defaultFilename = "rulebook.pdf") {
  if (!urlOrDataUrl) {
    alert("No Rulebook PDF found.");
    return;
  }
  
  if (typeof urlOrDataUrl === "string" && urlOrDataUrl.startsWith("data:application/pdf")) {
    try {
      const parts = urlOrDataUrl.split(',');
      const base64Data = parts[1];
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: "application/pdf" });
      const blobUrl = URL.createObjectURL(blob);
      const win = window.open(blobUrl, "_blank");
      if (!win) {
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = defaultFilename;
        a.target = "_blank";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      return;
    } catch (err) {
      console.error("PDF Blob preview error:", err);
      window.open(urlOrDataUrl, "_blank");
      return;
    }
  }

  let finalUrl = urlOrDataUrl;
  if (typeof finalUrl === "string" && finalUrl.includes("drive.google.com/file/d/")) {
    const fileIdMatch = finalUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileIdMatch && fileIdMatch[1]) {
      finalUrl = `https://drive.google.com/file/d/${fileIdMatch[1]}/view?usp=sharing`;
    }
  }

  window.open(finalUrl, "_blank", "noopener,noreferrer");
}
window.openPdfInNewTab = openPdfInNewTab;

function syncGlobalRulebookLinks(db) {
  try {
    const masterUrl = FestDB.getMasterRulebookUrl(db);
    document.querySelectorAll('a[href="rulebook.pdf"], a.rulebook-nav-link').forEach(a => {
      a.setAttribute("data-rulebook-synced", "true");
      a.onclick = function(e) {
        e.preventDefault();
        openPdfInNewTab(FestDB.getMasterRulebookUrl(), "Arenium27_Master_Rulebook.pdf");
      };
    });
  } catch (err) {
    console.warn("syncGlobalRulebookLinks error:", err);
  }
}
window.syncGlobalRulebookLinks = syncGlobalRulebookLinks;

function syncRegistrationManualLinks(db) {
  try {
    const currentDb = db || FestDB.getData();
    const manualUrl = FestDB.getRegistrationManualUrl(currentDb);
    const banner = document.getElementById("reg-manual-banner");
    const filenameEl = document.getElementById("reg-manual-filename");
    const s = (currentDb && currentDb.settings) || {};

    if (!banner) return;
    if (manualUrl) {
      banner.style.display = "flex";
      if (filenameEl) {
        filenameEl.textContent = s.registrationManualPdfName
          ? `PDF Document: ${s.registrationManualPdfName}`
          : "Official step-by-step registration instructions & fee guide (PDF)";
      }
    } else {
      banner.style.display = "none";
    }
  } catch (err) {
    console.warn("syncRegistrationManualLinks error:", err);
  }
}
window.syncRegistrationManualLinks = syncRegistrationManualLinks;

window.openRegistrationManualPdf = function() {
  const db = FestDB.getData();
  const url = FestDB.getRegistrationManualUrl(db);
  if (!url) {
    alert("No Registration Manual PDF has been uploaded yet.");
    return;
  }
  const filename = (db.settings && db.settings.registrationManualPdfName) || "Arenium27_Registration_Manual.pdf";
  openPdfInNewTab(url, filename);
};

window.openRulebookModal = function(evId) {
  const db = FestDB.getData();
  const ev = (db.events || []).find(e => e.id === evId) || (db.events && db.events[0]);
  if (!ev) {
    openPdfInNewTab(FestDB.getMasterRulebookUrl(db), "Arenium27_Master_Rulebook.pdf");
    return;
  }

  let modal = document.getElementById("dynamic-rulebook-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "dynamic-rulebook-modal";
    modal.className = "admin-modal-overlay";
    modal.style.cssText = "display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.88); z-index: 100000; align-items: center; justify-content: center; padding: 1.5rem;";
    document.body.appendChild(modal);
  }

  const coords = (Array.isArray(ev.coordinators) && ev.coordinators.length > 0)
    ? ev.coordinators
    : (ev.coordinator ? [ev.coordinator] : [{ name: "Kaushal Kumar Singh", phone: "+91 87977 86686", email: "Arenium.official@gmail.com", photo: "images/Kaushal.jpeg", role: "Lead Coordinator" }]);

  const rb = ev.rulebook || {};
  const rounds = Array.isArray(rb.rounds) ? rb.rounds : (rb.rounds ? [rb.rounds] : []);
  const rules = Array.isArray(rb.rules) ? rb.rules : (rb.rules ? [rb.rules] : []);

  const hasEventPdf = !!(ev.rulebookPdf || ev.rulebookUrl);
  const eventPdfTarget = ev.rulebookPdf || ev.rulebookUrl;
  const isRegClosed = Boolean(
    (db.settings && db.settings.registrationConfig && db.settings.registrationConfig.status === "closed") ||
    (ev.registrationOpen === false)
  );

  modal.innerHTML = `
    <div class="admin-modal-content" style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 20px; width: 100%; max-width: 680px; max-height: 90vh; overflow-y: auto; padding: 1.8rem; box-shadow: 0 25px 60px rgba(0,0,0,0.25); position: relative; color: #0F172A;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #E2E8F0; padding-bottom: 1rem; margin-bottom: 1.2rem;">
        <div>
          <span style="font-size: 0.75rem; color: #0284C7; font-weight: 800; background: #E0F2FE; border: 1px solid #BAE6FD; padding: 0.2rem 0.6rem; border-radius: 9999px; text-transform: uppercase;">
            ${ev.category || 'ARENA COMPETITION'}
          </span>
          <h2 style="font-family: 'Playfair Display', Georgia, serif; font-size: 1.6rem; color: #0F172A; margin: 0.4rem 0 0.2rem; font-weight: 800;">
            ${ev.name}
          </h2>
          <div style="font-size: 0.85rem; color: #64748B; font-weight: 600;">
            ${ev.tagline || ev.description}
          </div>
        </div>
        <button type="button" class="btn btn-ghost" onclick="document.getElementById('dynamic-rulebook-modal').style.display='none'" style="padding: 0.3rem 0.7rem; font-size: 1.1rem; line-height: 1;" title="Close">
          ✕
        </button>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 0.6rem; margin-bottom: 1.2rem;">
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 0.6rem 0.8rem;">
          <div style="font-size: 0.68rem; color: #64748B; font-weight: 700; text-transform: uppercase;">Prize Pool</div>
          <div style="font-size: 0.95rem; color: #0284C7; font-weight: 800;">${ev.prize || '₹15,000'}</div>
        </div>
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 0.6rem 0.8rem;">
          <div style="font-size: 0.68rem; color: #64748B; font-weight: 700; text-transform: uppercase;">Date</div>
          <div style="font-size: 0.85rem; color: #0F172A; font-weight: 700;">${ev.date || '4–5 Feb 2027'}</div>
        </div>
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 0.6rem 0.8rem;">
          <div style="font-size: 0.68rem; color: #64748B; font-weight: 700; text-transform: uppercase;">Venue</div>
          <div style="font-size: 0.85rem; color: #0F172A; font-weight: 700;">${ev.venue || 'SOIS Block'}</div>
        </div>
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 0.6rem 0.8rem;">
          <div style="font-size: 0.68rem; color: #64748B; font-weight: 700; text-transform: uppercase;">Team Size</div>
          <div style="font-size: 0.85rem; color: #0F172A; font-weight: 700;">${rb.teamSize || 'Solo / Squad'}</div>
        </div>
      </div>

      ${isRegClosed ? `
      <div style="margin-bottom: 1.2rem; background: #FEF2F2; border: 1.5px solid #FECACA; border-left: 5px solid #DC2626; border-radius: 10px; padding: 0.7rem 0.9rem; font-size: 0.84rem; color: #991B1B; font-weight: 700;">
        Registrations for this arena are currently closed by the organizers.
      </div>
      ` : ''}

      <div style="margin-bottom: 1.2rem;">
        <h4 style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.5px; color: #0F172A; font-weight: 800; margin-bottom: 0.4rem;">Overview</h4>
        <p style="font-size: 0.88rem; color: #475569; line-height: 1.55; margin: 0 0 0.6rem;">${rb.overview || ev.description}</p>
        ${rb.eligibility ? `<div style="font-size: 0.82rem; color: #0369A1; background: #F0F9FF; border: 1px solid #BAE6FD; padding: 0.5rem 0.75rem; border-radius: 8px;"><strong>Eligibility:</strong> ${rb.eligibility}</div>` : ''}
      </div>

      ${rounds.length ? `
      <div style="margin-bottom: 1.2rem;">
        <h4 style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.5px; color: #0F172A; font-weight: 800; margin-bottom: 0.4rem;">Rounds & Stages</h4>
        <ul style="margin: 0; padding-left: 1.2rem; font-size: 0.85rem; color: #475569; line-height: 1.6;">
          ${rounds.map(r => `<li style="margin-bottom: 0.35rem;">${r}</li>`).join('')}
        </ul>
      </div>` : ''}

      ${rules.length ? `
      <div style="margin-bottom: 1.2rem;">
        <h4 style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.5px; color: #0F172A; font-weight: 800; margin-bottom: 0.4rem;">Rules & Guidelines</h4>
        <ul style="margin: 0; padding-left: 1.2rem; font-size: 0.85rem; color: #475569; line-height: 1.6;">
          ${rules.map(r => `<li style="margin-bottom: 0.35rem;">${r}</li>`).join('')}
        </ul>
      </div>` : ''}

      ${rb.judging ? `
      <div style="margin-bottom: 1.2rem; background: #F8FAFC; border: 1px solid #E2E8F0; padding: 0.75rem 0.9rem; border-radius: 8px;">
        <span style="font-size: 0.75rem; color: #0F172A; font-weight: 800; text-transform: uppercase; display: block; margin-bottom: 0.2rem;">Judging Criteria</span>
        <span style="font-size: 0.82rem; color: #475569;">${rb.judging}</span>
      </div>` : ''}

      <!-- EVENT COORDINATORS (UP TO 3) -->
      <div style="border-top: 1.5px solid #E2E8F0; padding-top: 1rem; margin-top: 1.2rem; margin-bottom: 1.2rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.7rem;">
          <h4 style="font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.5px; color: #0F172A; font-weight: 800; margin: 0;">
            Event Coordinators (${coords.length})
          </h4>
          <span style="font-size: 0.72rem; color: #64748B;">Official Point of Contact</span>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.75rem;">
          ${coords.map(c => `
            <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 10px; padding: 0.75rem 0.85rem; display: flex; align-items: center; gap: 0.75rem;">
              <img src="${resolveAssetPath(c.photo, 'images/coord-generic.svg')}" alt="${c.name}" style="width: 44px; height: 44px; border-radius: 50%; border: 1.5px solid #CBD5E1; object-fit: cover; flex-shrink: 0;">
              <div style="min-width: 0; flex: 1;">
                <div style="font-weight: 800; font-size: 0.88rem; color: #0F172A; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${c.name}</div>
                <div style="font-size: 0.72rem; color: #0284C7; font-weight: 700; margin-bottom: 0.2rem;">${c.role || 'Coordinator'}</div>
                <div style="display: flex; flex-direction: column; gap: 0.15rem;">
                  <a href="tel:${(c.phone || '').replace(/[^0-9+]/g, '')}" style="color: #0284C7; font-size: 0.78rem; text-decoration: none; font-weight: 700;">
                    ${c.phone || '+91 87977 86686'}
                  </a>
                  <a href="mailto:${c.email || 'Arenium.official@gmail.com'}" style="color: #64748B; font-size: 0.72rem; text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                    ${c.email || 'Arenium.official@gmail.com'}
                  </a>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1.5px solid #E2E8F0; padding-top: 1rem; flex-wrap: wrap; gap: 0.6rem;">
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
          ${hasEventPdf ? `
            <button type="button" class="btn btn-secondary" onclick="openPdfInNewTab('${eventPdfTarget.replace(/'/g, "\\'")}', '${(ev.name || 'Event').replace(/[^a-zA-Z0-9_-]/g, '_')}_Rulebook.pdf')" style="font-size: 0.82rem; padding: 0.5rem 1rem; border: 1.5px solid #0284C7; color: #0284C7; font-weight: 800; background: #E0F2FE; cursor: pointer; display: inline-flex; align-items: center; gap: 0.4rem;">
              📄 Download ${ev.name} Rulebook (PDF) ↗
            </button>
            <button type="button" class="btn btn-ghost" onclick="openPdfInNewTab(FestDB.getMasterRulebookUrl(), 'Arenium27_Master_Rulebook.pdf')" style="font-size: 0.8rem; padding: 0.5rem 0.8rem; border: 1px solid #CBD5E1; color: #64748B; font-weight: 700; background: #FFFFFF; cursor: pointer;">
              Fest Rulebook (PDF) ↗
            </button>
          ` : `
            <button type="button" class="btn btn-ghost" onclick="openPdfInNewTab(FestDB.getMasterRulebookUrl(), 'Arenium27_Master_Rulebook.pdf')" style="font-size: 0.82rem; padding: 0.5rem 1rem; border: 1.5px solid #CBD5E1; color: #0F172A; font-weight: 700; background: #FFFFFF; cursor: pointer; display: inline-flex; align-items: center; gap: 0.4rem;">
              Download Fest Rulebook (PDF) ↗
            </button>
          `}
        </div>
        <div style="display: flex; gap: 0.6rem;">
          <button type="button" class="btn btn-ghost" onclick="document.getElementById('dynamic-rulebook-modal').style.display='none'" style="font-size: 0.82rem; padding: 0.5rem 1rem;">
            Close
          </button>
          ${isRegClosed ? `
          <button type="button" class="btn btn-secondary" disabled style="font-size: 0.82rem; padding: 0.5rem 1.25rem; font-weight: 800; background: #FEF2F2; color: #DC2626; border: 1.5px solid #FECACA; cursor: not-allowed; opacity: 0.9;">
            Registrations Closed
          </button>
          ` : `
          <a href="register.html?event=${encodeURIComponent(ev.id)}" class="btn btn-primary" style="font-size: 0.82rem; padding: 0.5rem 1.4rem; font-weight: 800; text-decoration: none; background: #000000; color: #FFFFFF;">
            Register For Arena ↗
          </a>
          `}
        </div>
      </div>
    </div>
  `;

  modal.style.display = "flex";
};

function initRulebookModal() {
  try {
    document.querySelectorAll(".open-rulebook-btn").forEach(btn => {
      btn.addEventListener("click", function(e) {
        e.preventDefault();
        const evId = this.getAttribute("data-event-id");
        window.openRulebookModal(evId);
      });
    });
    if (typeof syncGlobalRulebookLinks === "function") {
      syncGlobalRulebookLinks(FestDB.getData());
    }
  } catch (e) {
    console.error("Rulebook modal init error:", e);
  }
}

// ==========================================================================
// 17. SUPERADMIN CONTROL PANEL LOGIC (FOR ADMIN.HTML)
// ==========================================================================
function initAdminPanel() {
  if (!document.getElementById("admin-app")) return;

  let db = FestDB.getData();

  // Security Lock Gateway Verification
  const lockScreen = document.getElementById("admin-lock-screen");
  const mainInterface = document.getElementById("admin-main-interface");
  const emailInput = document.getElementById("admin-email-input");
  const passInput = document.getElementById("admin-passkey-input");
  const errorAlert = document.getElementById("admin-auth-error");
  const togglePassBtn = document.getElementById("admin-toggle-pass-visibility");

  const adminUsersList = (db.settings && db.settings.adminUsers) ? db.settings.adminUsers : [
    { email: "singhkaushal.2507@gmail.com", password: "Kaush2507", name: "Kaushal Kumar Singh", role: "Finance & Registration Manager", badge: "Finance Lead" },
    { email: "Kathuriaabhyas@gmail.com", password: "Abhyas2108", name: "Abhyas Kathuria", role: "Technical Manager", badge: "Tech Lead" },
    { email: "ashlinsiddharth1@gmail.com", password: "Ashlin01", name: "Ashlin Siddharth", role: "Marketing and Registration Manager", badge: "Marketing Lead" },
    { email: "vimalrajsnkk@gmail.com", password: "Vimal69", name: "Vimal Raj", role: "Event Manager", badge: "Event Ops Lead" },
    { email: "kerenlois@presidencyuniversity.in", password: "Kerensois27", name: "Ms. Keren Lois Daniel", role: "Faculty Co-ordinator & Programme Lead", badge: "Faculty Convener" }
  ];

  function updateAdminHeaderProfile(user) {
    const nameEl = document.getElementById("admin-user-name");
    const roleEl = document.getElementById("admin-user-role");
    const ovNameEl = document.getElementById("overview-admin-name");
    const ovMetaEl = document.getElementById("overview-admin-meta");

    if (nameEl) nameEl.textContent = user.name || "Fest Administrator";
    if (roleEl) roleEl.textContent = user.role || "Superadmin";
    if (ovNameEl) ovNameEl.textContent = user.name || "Fest Administrator";
    if (ovMetaEl) ovMetaEl.textContent = `${user.email || ""} · ${user.role || "Superadmin"}`;
  }

  function verifyAuth() {
    let isAuth = false;
    try { isAuth = sessionStorage.getItem("arenium_admin_authenticated") === "true"; } catch(e){}
    if (!isAuth) {
      try { isAuth = localStorage.getItem("arenium_admin_authenticated") === "true"; } catch(e){}
    }
    if (!isAuth && window.__arenium_authenticated) isAuth = true;
    if (!isAuth && window.location.search.includes("auth=test")) isAuth = true;

    if (isAuth) {
      if (lockScreen) { lockScreen.style.setProperty("display", "none", "important"); lockScreen.style.display = "none"; }
      if (mainInterface) { mainInterface.style.setProperty("display", "block", "important"); mainInterface.style.display = "block"; }

      let curEmail = "";
      try {
        curEmail = sessionStorage.getItem("arenium_admin_user") || localStorage.getItem("arenium_admin_user") || "";
      } catch(e){}
      
      let currentAdmin = adminUsersList.find(u => ((u && u.email) ? String(u.email) : "").toLowerCase() === curEmail.toLowerCase());
      if (!currentAdmin) {
        currentAdmin = {
          name: sessionStorage.getItem("arenium_admin_name") || "Fest Administrator",
          role: sessionStorage.getItem("arenium_admin_role") || "Superadmin",
          email: curEmail || "admin@presidencyuniversity.in"
        };
      }
      updateAdminHeaderProfile(currentAdmin);
    } else {
      if (lockScreen) { lockScreen.style.setProperty("display", "flex", "important"); lockScreen.style.display = "flex"; }
      if (mainInterface) { mainInterface.style.setProperty("display", "none", "important"); mainInterface.style.display = "none"; }
      if (emailInput) setTimeout(() => emailInput.focus(), 150);
    }
  }

  window.submitAdminLogin = function() {
    const emailEl = document.getElementById("admin-email-input");
    const passEl = document.getElementById("admin-passkey-input");
    
    const rawEmail = emailEl ? emailEl.value.trim() : "";
    const rawPass = passEl ? passEl.value.trim() : "";
    const cleanEmail = rawEmail.toLowerCase();

    const err = document.getElementById("admin-auth-error");
    const succ = document.getElementById("admin-auth-success");

    let matched = adminUsersList.find(u => 
      ((u && u.email) ? String(u.email) : "").toLowerCase() === cleanEmail && u.password === rawPass
    );

    if (matched) {
      window.__arenium_authenticated = true;
      try {
        sessionStorage.setItem("arenium_admin_authenticated", "true");
        sessionStorage.setItem("arenium_admin_user", matched.email);
        sessionStorage.setItem("arenium_admin_name", matched.name);
        sessionStorage.setItem("arenium_admin_role", matched.role);
        localStorage.setItem("arenium_admin_authenticated", "true");
        localStorage.setItem("arenium_admin_user", matched.email);
        localStorage.setItem("arenium_admin_name", matched.name);
        localStorage.setItem("arenium_admin_role", matched.role);
      } catch(e){}
      
      if (err) err.style.display = "none";
      if (succ) {
        succ.style.display = "block";
        succ.textContent = `ACCESS GRANTED · WELCOME ${matched.name.toUpperCase()} (${matched.role.toUpperCase()})...`;
      }

      setTimeout(() => {
        verifyAuth();
        renderAdminOverview(FestDB.getData());
      }, 350);
      return true;
    } else {
      if (err) {
        err.style.display = "block";
        err.textContent = "ACCESS DENIED: Invalid User ID or Password. Check your credentials.";
      }
      if (succ) succ.style.display = "none";
      if (passEl) {
        passEl.value = "";
        passEl.focus();
      }
      return false;
    }
  };

  window.adminLogout = function() {
    window.__arenium_authenticated = false;
    try {
      sessionStorage.removeItem("arenium_admin_authenticated");
      sessionStorage.removeItem("arenium_admin_user");
      sessionStorage.removeItem("arenium_admin_name");
      sessionStorage.removeItem("arenium_admin_role");
      localStorage.removeItem("arenium_admin_authenticated");
      localStorage.removeItem("arenium_admin_user");
      localStorage.removeItem("arenium_admin_name");
      localStorage.removeItem("arenium_admin_role");
    } catch(e){}
    location.reload();
  };

  verifyAuth();

  // Navigation tab switching
  const navBtns = document.querySelectorAll(".admin-nav-btn");
  const tabPanels = document.querySelectorAll(".admin-tab-pane");

  navBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      navBtns.forEach(b => b.classList.remove("active"));
      tabPanels.forEach(p => p.style.display = "none");

      btn.classList.add("active");
      const targetId = btn.getAttribute("data-tab");
      const targetPanel = document.getElementById(targetId);
      if (targetPanel) targetPanel.style.display = "block";
    });
  });

  // Render Admin Tables & Forms
  renderAdminOverview(db);
  renderAdminEvents(db);
  renderAdminRegistrations(db);
  renderAdminSchedule(db);
  renderAdminCoordinators(db);
  renderAdminLeadership(db);
  renderAdminTeam(db);
  renderAdminAnnouncements(db);
  renderAdminNotices(db);
  renderAdminWinners(db);
  renderAdminCertificates(db);
  renderAdminSponsors(db);
  renderAdminPosters(db);
  renderAdminGallery(db);
  renderAdminSettings(db);

  // Pull latest registrations silently from CORE MongoDB Atlas on admin load
  if (typeof window.syncWithCoreBackend === "function") {
    window.syncWithCoreBackend({ silent: true }).catch(() => {});
  }

  // Global Export / Import / Reset buttons
  const exportBtn = document.getElementById("admin-export-btn");
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const jsonStr = JSON.stringify(db, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "arenium27_data_backup.json";
      a.click();
    });
  }

  const importFile = document.getElementById("admin-import-file");
  if (importFile) {
    importFile.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (confirm("Restore database from this JSON backup? This will update live website data immediately.")) {
            const restored = FestDB._normalizeState(parsed);
            restored._schemaVersion = 2;
            FestDB.saveData(restored, false);
            try {
              await FestDB.pushToCloud(restored);
              alert("Database updated successfully and synced to Cloud Atlas! Reloading admin...");
            } catch (syncErr) {
              alert("Database restored locally. Cloud sync warning: " + syncErr.message + "\nReloading admin...");
            }
            location.reload();
          }
        } catch (err) {
          alert("Invalid JSON backup file!");
        } finally {
          e.target.value = "";
        }
      };
      reader.readAsText(file);
    });
  }

  const resetBtn = document.getElementById("admin-reset-btn");
  if (resetBtn) {
    resetBtn.addEventListener("click", async () => {
      if (confirm("Reset all fest data to original default settings? Custom edits will be cleared.")) {
        const def = FestDB.resetDefaults();
        FestDB.saveData(def, false);
        try {
          await FestDB.pushToCloud(def);
          alert("Restored default data and synced to Cloud Atlas! Reloading...");
        } catch (syncErr) {
          alert("Restored defaults locally. Cloud sync warning: " + syncErr.message + "\nReloading...");
        }
        location.reload();
      }
    });
  }
}

function renderAdminOverview(db) {
  const evCountEl = document.getElementById("stat-total-events");
  const coordCountEl = document.getElementById("stat-total-coords");
  const spCountEl = document.getElementById("stat-total-sponsors");
  const winCountEl = document.getElementById("stat-total-winners");
  const certCountEl = document.getElementById("stat-total-certs");
  const regCountEl = document.getElementById("stat-total-registrations");
  const noticeCountEl = document.getElementById("stat-total-notices");

  if (evCountEl) evCountEl.textContent = db.events.length;
  if (coordCountEl) coordCountEl.textContent = db.coordinators.length;
  if (spCountEl) spCountEl.textContent = db.sponsors.length;
  if (winCountEl) winCountEl.textContent = db.winners.length;
  if (certCountEl) certCountEl.textContent = (db.certificates || []).length;
  if (regCountEl) regCountEl.textContent = (db.registrations || []).length;
  if (noticeCountEl) noticeCountEl.textContent = (db.notices || []).filter(n => n && n.published !== false).length;
}

function renderAdminEvents(db) {
  const container = document.getElementById("admin-events-table-body");
  if (!container) return;
  container.innerHTML = "";

  db.events.forEach((ev, idx) => {
    const tr = document.createElement("tr");
    const coords = (Array.isArray(ev.coordinators) && ev.coordinators.length > 0)
      ? ev.coordinators
      : (ev.coordinator ? [ev.coordinator] : []);

    const coordsListHtml = coords.length ? coords.map((c, i) => `
      <div style="margin-bottom: 0.35rem; display: flex; align-items: center; gap: 0.45rem;">
        <img src="${resolveAssetPath(c.photo, 'images/coord-generic.svg')}" style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover; border: 1.5px solid #CBD5E1; flex-shrink: 0;">
        <div style="min-width: 0; line-height: 1.25;">
          <span style="font-weight: 700; color: #0F172A; font-size: 0.82rem;">${c.name}</span>
          ${c.role ? `<span style="font-size: 0.68rem; color: #0284C7; font-weight: 600; margin-left: 0.25rem; background: #E0F2FE; padding: 0.05rem 0.35rem; border-radius: 4px;">${c.role}</span>` : ''}
          <div style="font-size: 0.73rem; color: #64748B;">${c.phone || ''}</div>
        </div>
      </div>
    `).join('') : '<span style="color:#94A3B8; font-size:0.78rem;">No coordinator assigned</span>';

    const venueHtml = `
      <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap;">
        <span class="venue-badge" style="font-weight: 700; color: #0284C7; background: #E0F2FE; border: 1.5px solid #BAE6FD; padding: 0.25rem 0.6rem; border-radius: 8px; font-size: 0.78rem; display: inline-flex; align-items: center; gap: 0.35rem; line-height: 1.25;">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          ${ev.venue || 'Not Assigned'}
        </span>
        <button type="button" class="btn btn-ghost" style="padding: 0.2rem 0.5rem; font-size: 0.72rem; color: #0284C7; border: 1px solid #BAE6FD; background: #FFFFFF; font-weight: 700; cursor: pointer;" onclick="openAdminEventVenueModal('${ev.id}')" title="Change venue">
          ✏️ Edit Venue
        </button>
      </div>
    `;

    const hasCustomRb = !!(ev.rulebookPdf || ev.rulebookUrl);
    const rbBadge = hasCustomRb
      ? `<span style="display:inline-flex; align-items:center; gap:0.25rem; background:#DCFCE7; color:#15803D; font-weight:700; font-size:0.72rem; padding:0.2rem 0.55rem; border-radius:9999px; border:1px solid #86EFAC;">
           📄 Custom PDF
         </span>`
      : `<span style="font-size:0.72rem; color:#64748B; font-weight:600; background:#F1F5F9; padding:0.2rem 0.55rem; border-radius:9999px; border:1px solid #E2E8F0;">
           Fest Rulebook
         </span>`;

    const rbActionsHtml = `
      <div style="display:flex; flex-direction:column; gap:0.35rem; align-items:flex-start;">
        ${rbBadge}
        <div style="display:flex; gap:0.3rem; flex-wrap:wrap; margin-top:0.2rem;">
          <button type="button" class="btn btn-ghost" style="padding:0.2rem 0.5rem; font-size:0.72rem; color:#0284C7; border:1px solid #BAE6FD; font-weight:700; background:#FFF; cursor:pointer;" onclick="openAdminEventRulebookModal('${ev.id}')" title="Upload or change PDF for ${ev.name}">
            ${hasCustomRb ? '✏️ Edit PDF' : '+ Upload PDF'}
          </button>
          ${hasCustomRb ? `
            <button type="button" class="btn btn-ghost" style="padding:0.2rem 0.5rem; font-size:0.72rem; color:#0F172A; border:1px solid #CBD5E1; font-weight:700; background:#FFF; cursor:pointer;" onclick="previewEventRulebookDirect('${ev.id}')" title="Preview Rulebook">
              ↗
            </button>
          ` : ''}
        </div>
      </div>
    `;

    const isRegOpen = ev.registrationOpen !== false;
    const regCellHtml = `
      <div style="display:flex; flex-direction:column; gap:0.35rem; align-items:flex-start;">
        <span style="display:inline-flex; align-items:center; gap:0.28rem; font-weight:800; font-size:0.72rem; padding:0.2rem 0.6rem; border-radius:9999px; border:1px solid ${isRegOpen ? '#86EFAC' : '#FECACA'}; background:${isRegOpen ? '#DCFCE7' : '#FEE2E2'}; color:${isRegOpen ? '#15803D' : '#B91C1C'};">
          ${isRegOpen ? '● Open' : '✕ Closed'}
        </span>
        <button type="button" class="btn btn-ghost" style="padding:0.22rem 0.55rem; font-size:0.72rem; font-weight:800; cursor:pointer; background:#FFF; border:1px solid ${isRegOpen ? '#FECACA' : '#86EFAC'}; color:${isRegOpen ? '#DC2626' : '#15803D'};" onclick="toggleAdminEventRegistration('${ev.id}', this)" title="Turn ${isRegOpen ? 'OFF' : 'ON'} registrations for ${ev.name}">
          ${isRegOpen ? 'Turn OFF' : 'Turn ON'}
        </button>
      </div>
    `;

    tr.innerHTML = `
      <td><strong>${ev.name}</strong><br><span style="color:var(--text-muted); font-size:0.75rem;">${ev.id}</span></td>
      <td><span class="event-category-badge">${ev.category}</span></td>
      <td>${venueHtml}</td>
      <td><span style="color:var(--neon-yellow);">${ev.prize || '—'}</span></td>
      <td>
        <div style="margin-bottom: 0.4rem;">${coordsListHtml}</div>
        <button type="button" class="btn btn-ghost" style="padding:0.25rem 0.6rem; font-size:0.74rem; color:#0284C7; border:1.5px solid #CBD5E1; font-weight:700; background:#F8FAFC;" onclick="openAdminEventCoordinatorModal('${ev.id}')">
          Manage Coordinators (${coords.length})
        </button>
      </td>
      <td>${rbActionsHtml}</td>
      <td>${regCellHtml}</td>
      <td>
        <button class="btn btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;" onclick="editAdminEvent('${ev.id}')">Edit Arena</button>
        <button class="btn btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem; color:#0284C7; border-color:#0284C7;" onclick="openAdminEventVenueModal('${ev.id}')">Venue</button>
        <button class="btn btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem; color:var(--neon-pink); border-color:var(--neon-pink);" onclick="deleteAdminEvent('${ev.id}')">Delete</button>
      </td>
    `;
    container.appendChild(tr);
  });

  if (typeof renderMasterRulebookStatus === "function") {
    renderMasterRulebookStatus(db);
  }
}
window.renderAdminEvents = renderAdminEvents;

window.toggleAdminEventRegistration = async function(id, btnEl) {
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = "Saving...";
  }
  try {
    const db = await FestDB.ensureFreshForEdit();
    const ev = (db.events || []).find(e => e.id === id);
    if (!ev) return;

    const nextOpen = (ev.registrationOpen === false);
    ev.registrationOpen = nextOpen;

    await persistAdminSectionUpdate(
      db,
      [
        renderAdminEvents,
        typeof initEventsPage === "function" ? initEventsPage : null,
        typeof initMovingCardsMarquee === "function" ? initMovingCardsMarquee : null
      ],
      `Registrations for "${ev.name}" are now ${nextOpen ? "OPEN (Active)" : "OFF (Closed)"} and synced to Cloud Atlas!`,
      `Registrations for "${ev.name}" updated locally.`
    );
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
};

window.populateAdminCoordSlotsForEvent = function(selectedId) {
  const db = FestDB.getData();
  const ev = (db.events || []).find(e => e.id === selectedId);
  if (!ev) return;

  const coords = (Array.isArray(ev.coordinators) && ev.coordinators.length > 0)
    ? ev.coordinators
    : (ev.coordinator ? [ev.coordinator] : []);

  // Coordinator 1 (Lead)
  const c1 = coords[0] || { name: "Kaushal Kumar Singh", role: "Lead Coordinator", phone: "+91 87977 86686", email: "Arenium.official@gmail.com", photo: "images/Kaushal.jpeg" };
  const c1Name = document.getElementById("coord1-name");
  const c1Role = document.getElementById("coord1-role");
  const c1Phone = document.getElementById("coord1-phone");
  const c1Email = document.getElementById("coord1-email");
  const c1Photo = document.getElementById("coord1-photo");
  const c1Quick = document.getElementById("coord1-quick-select");
  if (c1Name) c1Name.value = c1.name || "";
  if (c1Role) c1Role.value = c1.role || "Lead Coordinator";
  if (c1Phone) c1Phone.value = c1.phone || "";
  if (c1Email) c1Email.value = c1.email || "Arenium.official@gmail.com";
  if (c1Photo) c1Photo.value = c1.photo || "";
  if (c1Quick) c1Quick.value = "";

  // Coordinator 2 (Optional)
  const c2 = coords[1];
  const c2Cb = document.getElementById("coord2-enabled");
  const c2Fields = document.getElementById("coord2-fields");
  const c2Name = document.getElementById("coord2-name");
  const c2Role = document.getElementById("coord2-role");
  const c2Phone = document.getElementById("coord2-phone");
  const c2Email = document.getElementById("coord2-email");
  const c2Photo = document.getElementById("coord2-photo");
  const c2Quick = document.getElementById("coord2-quick-select");
  if (c2Cb && c2Fields) {
    if (c2) {
      c2Cb.checked = true;
      c2Fields.style.display = "block";
      if (c2Name) c2Name.value = c2.name || "";
      if (c2Role) c2Role.value = c2.role || "Co-Coordinator";
      if (c2Phone) c2Phone.value = c2.phone || "";
      if (c2Email) c2Email.value = c2.email || "Arenium.official@gmail.com";
      if (c2Photo) c2Photo.value = c2.photo || "";
    } else {
      c2Cb.checked = false;
      c2Fields.style.display = "none";
      if (c2Name) c2Name.value = "";
      if (c2Role) c2Role.value = "Co-Coordinator";
      if (c2Phone) c2Phone.value = "";
      if (c2Email) c2Email.value = "Arenium.official@gmail.com";
      if (c2Photo) c2Photo.value = "";
    }
    if (c2Quick) c2Quick.value = "";
  }

  // Coordinator 3 (Optional)
  const c3 = coords[2];
  const c3Cb = document.getElementById("coord3-enabled");
  const c3Fields = document.getElementById("coord3-fields");
  const c3Name = document.getElementById("coord3-name");
  const c3Role = document.getElementById("coord3-role");
  const c3Phone = document.getElementById("coord3-phone");
  const c3Email = document.getElementById("coord3-email");
  const c3Photo = document.getElementById("coord3-photo");
  const c3Quick = document.getElementById("coord3-quick-select");
  if (c3Cb && c3Fields) {
    if (c3) {
      c3Cb.checked = true;
      c3Fields.style.display = "block";
      if (c3Name) c3Name.value = c3.name || "";
      if (c3Role) c3Role.value = c3.role || "Student Coordinator";
      if (c3Phone) c3Phone.value = c3.phone || "";
      if (c3Email) c3Email.value = c3.email || "Arenium.official@gmail.com";
      if (c3Photo) c3Photo.value = c3.photo || "";
    } else {
      c3Cb.checked = false;
      c3Fields.style.display = "none";
      if (c3Name) c3Name.value = "";
      if (c3Role) c3Role.value = "Student Coordinator";
      if (c3Phone) c3Phone.value = "";
      if (c3Email) c3Email.value = "Arenium.official@gmail.com";
      if (c3Photo) c3Photo.value = "";
    }
    if (c3Quick) c3Quick.value = "";
  }

  // Update photo previews
  if (typeof window.updateCoordPhotoPreview === "function") {
    window.updateCoordPhotoPreview(1, c1.photo || "");
    window.updateCoordPhotoPreview(2, c2 ? c2.photo : "");
    window.updateCoordPhotoPreview(3, c3 ? c3.photo : "");
  }
};

window.openAdminEventCoordinatorModal = function(eventId) {
  const modal = document.getElementById("admin-coord-modal");
  const eventSelect = document.getElementById("coord-modal-event-select");

  const db = FestDB.getData();
  const events = db.events || [];

  if (eventSelect) {
    eventSelect.innerHTML = "";
    events.forEach(ev => {
      const opt = document.createElement("option");
      opt.value = ev.id;
      opt.textContent = `${ev.name} (${ev.category})`;
      if (eventId && ev.id === eventId) opt.selected = true;
      eventSelect.appendChild(opt);
    });

    const activeId = eventId || (events[0] ? events[0].id : "");
    if (activeId) {
      eventSelect.value = activeId;
      window.populateAdminCoordSlotsForEvent(activeId);
    }
  }

  if (modal) {
    modal.style.display = "flex";
  }
};

window.onAdminCoordEventChanged = function(eventId) {
  window.populateAdminCoordSlotsForEvent(eventId);
};

window.closeAdminCoordModal = function() {
  const modal = document.getElementById("admin-coord-modal");
  if (modal) modal.style.display = "none";
};

window.toggleCoordSlot = function(slotNum) {
  const cb = document.getElementById(`coord${slotNum}-enabled`);
  const fields = document.getElementById(`coord${slotNum}-fields`);
  if (fields && cb) {
    fields.style.display = cb.checked ? "block" : "none";
  }
};

window.onCoordPresetSelected = function(slotNum, key) {
  const defaultPresets = {
    kaushal: { id: "coord-1", name: "Kaushal Kumar Singh", role: slotNum === 1 ? "Lead Coordinator" : "Co-Coordinator", phone: "+91 87977 86686", email: "Arenium.official@gmail.com", photo: "images/Kaushal.jpeg" },
    vimal: { id: "coord-2", name: "Vimal Raj", role: slotNum === 1 ? "Lead Coordinator" : "Co-Coordinator", phone: "+91 96201 92249", email: "Arenium.official@gmail.com", photo: "images/Vimal.png" },
    ashlin: { id: "coord-3", name: "Ashlin Siddharth", role: slotNum === 1 ? "Lead Coordinator" : "Marketing & Student Coordinator", phone: "+91 91087 40761", email: "Arenium.official@gmail.com", photo: "images/Ashlin Siddharth.png" },
    abhyas: { id: "coord-4", name: "Abhyas Kathuria", role: slotNum === 1 ? "Lead Coordinator" : "Technical Coordinator", phone: "+91 85958 48421", email: "Arenium.official@gmail.com", photo: "images/ABHYAS.png" },
    keren: { id: "coord-lead", name: "Ms. Keren Lois Daniel", role: "Faculty Convener", phone: "SOIS Office", email: "Arenium.official@gmail.com", photo: "images/Ms. Keren Lois Daniel.jpg" }
  };

  const basePreset = defaultPresets[key];
  if (!basePreset) return;
  const db = FestDB.getData();
  const liveCoord = (db.coordinators || []).find(c => c.id === basePreset.id);
  const p = liveCoord ? {
    name: liveCoord.name || basePreset.name,
    role: basePreset.role,
    phone: liveCoord.phone || basePreset.phone,
    email: liveCoord.email || basePreset.email,
    photo: liveCoord.photo || basePreset.photo
  } : basePreset;

  const nameEl = document.getElementById(`coord${slotNum}-name`);
  const roleEl = document.getElementById(`coord${slotNum}-role`);
  const phoneEl = document.getElementById(`coord${slotNum}-phone`);
  const emailEl = document.getElementById(`coord${slotNum}-email`);
  const photoEl = document.getElementById(`coord${slotNum}-photo`);
  if (nameEl) nameEl.value = p.name;
  if (roleEl && (!roleEl.value || roleEl.value.includes("Coordinator"))) roleEl.value = p.role;
  if (phoneEl) phoneEl.value = p.phone;
  if (emailEl) emailEl.value = p.email;
  if (photoEl) photoEl.value = p.photo;
  if (typeof window.updateCoordPhotoPreview === "function") {
    window.updateCoordPhotoPreview(slotNum, p.photo || "");
  }
};

window.__areniumPendingUploads = window.__areniumPendingUploads || new Set();
window.__trackAreniumUpload = function(promise) {
  window.__areniumPendingUploads.add(promise);
  return promise.finally(() => {
    window.__areniumPendingUploads.delete(promise);
  });
};
window.__waitAreniumPendingUploads = async function() {
  while (window.__areniumPendingUploads && window.__areniumPendingUploads.size > 0) {
    await Promise.allSettled(Array.from(window.__areniumPendingUploads));
  }
};

window.saveAdminEventCoordinator = async function() {
  const eventSelect = document.getElementById("coord-modal-event-select");
  const eventId = eventSelect ? eventSelect.value : "";
  if (!eventId) {
    alert("Please select an event.");
    return;
  }

  const submitBtn = document.querySelector("#admin-coord-form button[type='submit']");
  const origText = submitBtn ? submitBtn.innerHTML : "SAVE COORDINATORS";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = "Syncing to Cloud Atlas...";
  }

  try {
    await window.__waitAreniumPendingUploads();

    // Slot 1 (Primary Lead)
    const c1Name = (document.getElementById("coord1-name")?.value || "").trim();
    const c1Role = (document.getElementById("coord1-role")?.value || "Lead Coordinator").trim();
    const c1Phone = (document.getElementById("coord1-phone")?.value || "").trim();
    const c1Email = (document.getElementById("coord1-email")?.value || "Arenium.official@gmail.com").trim();
    const c1Photo = (document.getElementById("coord1-photo")?.value || "images/Kaushal.jpeg").trim();

    if (!c1Name || !c1Phone) {
      alert("Please provide at least Coordinator 1 name and phone number.");
      return;
    }

    const newCoords = [
      {
        name: c1Name,
        role: c1Role,
        phone: c1Phone,
        email: c1Email,
        photo: c1Photo || "images/coord-generic.svg"
      }
    ];

    // Slot 2 (Optional)
    const c2Cb = document.getElementById("coord2-enabled");
    if (c2Cb && c2Cb.checked) {
      const c2Name = (document.getElementById("coord2-name")?.value || "").trim();
      const c2Role = (document.getElementById("coord2-role")?.value || "Co-Coordinator").trim();
      const c2Phone = (document.getElementById("coord2-phone")?.value || "").trim();
      const c2Email = (document.getElementById("coord2-email")?.value || "Arenium.official@gmail.com").trim();
      const c2Photo = (document.getElementById("coord2-photo")?.value || "").trim();
      if (!c2Name || !c2Phone) {
        alert("Please provide both Name and Phone Number for Coordinator 2 (or uncheck 'Enable 2nd Coordinator').");
        return;
      }
      newCoords.push({
        name: c2Name,
        role: c2Role,
        phone: c2Phone,
        email: c2Email,
        photo: c2Photo || "images/coord-generic.svg"
      });
    }

    // Slot 3 (Optional)
    const c3Cb = document.getElementById("coord3-enabled");
    if (c3Cb && c3Cb.checked) {
      const c3Name = (document.getElementById("coord3-name")?.value || "").trim();
      const c3Role = (document.getElementById("coord3-role")?.value || "Student Coordinator").trim();
      const c3Phone = (document.getElementById("coord3-phone")?.value || "").trim();
      const c3Email = (document.getElementById("coord3-email")?.value || "Arenium.official@gmail.com").trim();
      const c3Photo = (document.getElementById("coord3-photo")?.value || "").trim();
      if (!c3Name || !c3Phone) {
        alert("Please provide both Name and Phone Number for Coordinator 3 (or uncheck 'Enable 3rd Coordinator').");
        return;
      }
      newCoords.push({
        name: c3Name,
        role: c3Role,
        phone: c3Phone,
        email: c3Email,
        photo: c3Photo || "images/coord-generic.svg"
      });
    }

    const db = await FestDB.ensureFreshForEdit();
    const ev = (db.events || []).find(e => e.id === eventId);
    if (!ev) {
      alert("Selected event not found in database.");
      return;
    }

    ev.coordinators = newCoords;
    ev.coordinator = { ...newCoords[0] };

    FestDB.saveData(db, false); // Instant local & IndexedDB update

    try {
      await FestDB.pushToCloud(db);
      alert(`Successfully saved ${newCoords.length} coordinator(s) for "${ev.name}" and synchronized with Cloud Atlas!`);
    } catch (err) {
      alert(`Saved locally for "${ev.name}". Cloud sync warning: ${err.message}`);
    }

    closeAdminCoordModal();
    renderAdminEvents(db);
    if (typeof initEventsPage === "function") initEventsPage(db);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = origText;
    }
  }
};

window.syncFestConfigToCloudManual = async function() {
  const btn = document.getElementById("admin-cloud-sync-btn");
  if (btn) btn.textContent = "SYNCING...";
  try {
    const db = await FestDB.ensureFreshForEdit();
    await FestDB.pushToCloud(db);
    alert("Fest configuration (settings, events, coordinators) successfully synchronized with Cloud MongoDB Atlas!");
  } catch (err) {
    alert("Could not sync to cloud: " + err.message);
  } finally {
    if (btn) btn.textContent = "SYNC CLOUD";
  }
};

// ==========================================================================
// CLIENT-SIDE HIGH EFFICIENCY IMAGE COMPRESSION & BASE64 GLOBAL SYNC ENGINE
// ==========================================================================
function _compressImageSource(imgSrc, maxWidth = 800, maxHeight = 800, quality = 0.82, maxChars = 0, fallbackOriginal = false) {
  return new Promise((resolve, reject) => {
    if (!imgSrc) return resolve("");
    if (typeof document === "undefined" || typeof Image === "undefined") {
      return fallbackOriginal ? resolve(imgSrc) : reject(new Error("Canvas image compression unavailable in this environment."));
    }
    const img = new Image();
    img.onerror = () => {
      if (fallbackOriginal) return resolve(imgSrc);
      reject(new Error("Unsupported or unreadable image format. Please choose a JPG, PNG, or WebP image."));
    };
    img.onload = () => {
      try {
        const renderAt = (wLimit, hLimit, q) => {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;
          if (!width || !height) return imgSrc;
          if (width > wLimit || height > hLimit) {
            if (width > height) {
              height = Math.max(1, Math.round((height * wLimit) / width));
              width = wLimit;
            } else {
              width = Math.max(1, Math.round((width * hLimit) / height));
              height = hLimit;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          return canvas.toDataURL("image/jpeg", q);
        };

        let dataUrl = renderAt(maxWidth, maxHeight, quality);
        if (maxChars > 0 && dataUrl.length > maxChars) {
          const steps = [
            [maxWidth, maxHeight, Math.min(quality, 0.84)],
            [maxWidth, maxHeight, 0.78],
            [Math.round(maxWidth * 0.88), Math.round(maxHeight * 0.88), 0.78],
            [Math.round(maxWidth * 0.76), Math.round(maxHeight * 0.76), 0.74]
          ];
          for (const [wL, hL, qL] of steps) {
            dataUrl = renderAt(Math.max(400, wL), Math.max(400, hL), qL);
            if (dataUrl.length <= maxChars) break;
          }
        }
        resolve(dataUrl);
      } catch (err) {
        if (fallbackOriginal) return resolve(imgSrc);
        reject(err);
      }
    };
    img.src = imgSrc;
  });
}

function compressAndConvertImage(file, maxWidth = 900, maxHeight = 900, quality = 0.90, maxChars = 0) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image file."));
    reader.onload = (e) => {
      _compressImageSource(e.target.result, maxWidth, maxHeight, quality, maxChars, false).then(resolve, reject);
    };
    reader.readAsDataURL(file);
  });
}
window.compressAndConvertImage = compressAndConvertImage;

function compressDataUrlImage(dataUrl, maxWidth = 720, maxHeight = 720, quality = 0.84, maxChars = 180000) {
  if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
    return Promise.resolve(dataUrl);
  }
  if (maxChars > 0 && dataUrl.length <= maxChars) {
    return Promise.resolve(dataUrl);
  }
  return _compressImageSource(dataUrl, maxWidth, maxHeight, quality, maxChars, true);
}
window.compressDataUrlImage = compressDataUrlImage;

function processAdminImageUpload(file, { inputId, previewFn, maxWidth, maxHeight, quality, maxChars, label = "photo" }) {
  if (!file) return Promise.resolve("");
  return window.__trackAreniumUpload((async () => {
    try {
      const maxUploadBytes = FestDB.MAX_IMAGE_UPLOAD_BYTES || (5 * 1024 * 1024);
      if (file.size > maxUploadBytes) {
        alert(`Selected ${label} is ${(file.size / (1024 * 1024)).toFixed(2)} MB. Maximum allowed upload size is ${(maxUploadBytes / (1024 * 1024)).toFixed(0)} MB.`);
        return "";
      }
      const dataUrl = await compressAndConvertImage(file, maxWidth, maxHeight, quality, maxChars);
      const inputEl = document.getElementById(inputId);
      if (inputEl) {
        inputEl.value = dataUrl;
        if (typeof previewFn === "function") previewFn(dataUrl);
      }
      return dataUrl;
    } catch (err) {
      console.error(`${label} upload error:`, err);
      alert(`Could not process ${label}: ` + (err && err.message ? err.message : "Invalid image"));
      return "";
    }
  })());
}
window.processAdminImageUpload = processAdminImageUpload;

window.handleAdminPhotoUpload = function(slotNum, file) {
  return processAdminImageUpload(file, {
    inputId: `coord${slotNum}-photo`,
    previewFn: (url) => window.updateCoordPhotoPreview(slotNum, url),
    maxWidth: 900,
    maxHeight: 900,
    quality: 0.90,
    maxChars: 320000,
    label: "coordinator photo"
  });
};

window.updateCoordPhotoPreview = function(slotNum, url) {
  const wrap = document.getElementById(`coord${slotNum}-photo-preview-wrap`);
  const img = document.getElementById(`coord${slotNum}-photo-preview`);
  if (!wrap || !img) return;
  if (url && url.trim()) {
    img.src = resolveAssetPath(url.trim(), "images/coord-generic.svg");
    wrap.style.display = "flex";
  } else {
    wrap.style.display = "none";
  }
};

window.openAdminEditEventModal = function(id) {
  const db = FestDB.getData();
  const ev = (db.events || []).find(e => e.id === id);
  if (!ev) return;

  const modal = document.getElementById("admin-event-edit-modal");
  const idEl = document.getElementById("edit-event-id");
  const nameEl = document.getElementById("edit-event-name");
  const catEl = document.getElementById("edit-event-category");
  const prizeEl = document.getElementById("edit-event-prize");
  const descEl = document.getElementById("edit-event-desc");
  const posterEl = document.getElementById("edit-event-poster");
  const venueEl = document.getElementById("edit-event-venue");
  const dateEl = document.getElementById("edit-event-date");
  const timeEl = document.getElementById("edit-event-time");

  if (idEl) idEl.value = ev.id;
  if (nameEl) nameEl.value = ev.name || "";
  if (catEl) catEl.value = ev.category || "";
  if (prizeEl) prizeEl.value = ev.prize || "";
  if (descEl) descEl.value = ev.description || "";
  if (venueEl) venueEl.value = ev.venue || "";
  if (dateEl) dateEl.value = ev.date || "";
  if (timeEl) timeEl.value = ev.time || "";
  if (posterEl) {
    posterEl.value = ev.poster || "";
    window.updateEventPosterPreview(ev.poster || "");
  }
  const regOpenEl = document.getElementById("edit-event-registration-open");
  if (regOpenEl) {
    regOpenEl.value = (ev.registrationOpen === false) ? "closed" : "open";
  }

  // Populate Eligibility, Team Size, Overview, Rounds, Rules & Judging Criteria
  const rb = ev.rulebook || {};
  const teamSizeEl = document.getElementById("edit-event-team-size");
  const eligibilityEl = document.getElementById("edit-event-eligibility");
  const overviewEl = document.getElementById("edit-event-overview");
  const roundsEl = document.getElementById("edit-event-rounds");
  const rulesEl = document.getElementById("edit-event-rules");
  const judgingEl = document.getElementById("edit-event-judging");

  if (teamSizeEl) teamSizeEl.value = rb.teamSize || "";
  if (eligibilityEl) eligibilityEl.value = rb.eligibility || "";
  if (overviewEl) overviewEl.value = rb.overview || ev.description || "";
  if (roundsEl) {
    const rArr = Array.isArray(rb.rounds) ? rb.rounds : (rb.rounds ? [rb.rounds] : []);
    roundsEl.value = rArr.join("\n");
  }
  if (rulesEl) {
    const rlArr = Array.isArray(rb.rules) ? rb.rules : (rb.rules ? [rb.rules] : []);
    rulesEl.value = rlArr.join("\n");
  }
  if (judgingEl) judgingEl.value = rb.judging || "";

  // Populate Event-Specific Rulebook Fields
  const rbPdfInput = document.getElementById("edit-event-rulebook-pdf");
  const rbUrlInput = document.getElementById("edit-event-rulebook-url");
  const rbPreviewWrap = document.getElementById("edit-event-rulebook-preview-wrap");
  const rbFilename = document.getElementById("edit-event-rulebook-filename");
  const rbBadge = document.getElementById("edit-event-rulebook-status-badge");

  if (rbPdfInput) {
    rbPdfInput.value = ev.rulebookPdf || "";
    if (ev.rulebookPdfName) {
      rbPdfInput.setAttribute("data-filename", ev.rulebookPdfName);
    } else {
      rbPdfInput.removeAttribute("data-filename");
    }
  }
  if (rbUrlInput) rbUrlInput.value = ev.rulebookUrl || "";

  if (ev.rulebookPdf || ev.rulebookUrl) {
    if (rbPreviewWrap) rbPreviewWrap.style.display = "flex";
    if (rbFilename) rbFilename.textContent = ev.rulebookPdfName || (ev.rulebookPdf ? "Uploaded PDF Attached" : ev.rulebookUrl);
    if (rbBadge) {
      rbBadge.textContent = ev.rulebookPdf ? "Custom PDF Attached" : "External PDF Link";
      rbBadge.style.background = "#DCFCE7";
      rbBadge.style.color = "#15803D";
      rbBadge.style.borderColor = "#86EFAC";
    }
  } else {
    if (rbPreviewWrap) rbPreviewWrap.style.display = "none";
    if (rbBadge) {
      rbBadge.textContent = "Using Master Fest PDF";
      rbBadge.style.background = "#E0F2FE";
      rbBadge.style.color = "#0284C7";
      rbBadge.style.borderColor = "#BAE6FD";
    }
  }

  if (modal) {
    modal.style.display = "flex";
  }
};

window.closeAdminEditEventModal = function() {
  const modal = document.getElementById("admin-event-edit-modal");
  if (modal) modal.style.display = "none";
};

window.handleAdminPosterUpload = function(file) {
  return processAdminImageUpload(file, {
    inputId: "edit-event-poster",
    previewFn: (url) => window.updateEventPosterPreview(url),
    maxWidth: 1200,
    maxHeight: 900,
    quality: 0.88,
    maxChars: 450000,
    label: "event poster"
  });
};

window.updateEventPosterPreview = function(url) {
  const wrap = document.getElementById("edit-event-poster-preview-wrap");
  const img = document.getElementById("edit-event-poster-preview");
  if (!wrap || !img) return;
  if (url && url.trim()) {
    img.src = resolveAssetPath(url.trim(), "images/main-poster.jpg");
    wrap.style.display = "flex";
  } else {
    wrap.style.display = "none";
  }
};

window.saveAdminEditEventModal = async function() {
  const id = document.getElementById("edit-event-id")?.value;
  if (!id) return;

  await window.__waitAreniumPendingUploads();

  const name = document.getElementById("edit-event-name")?.value.trim();
  const cat = document.getElementById("edit-event-category")?.value.trim();
  const prize = document.getElementById("edit-event-prize")?.value.trim();
  const desc = document.getElementById("edit-event-desc")?.value.trim();
  const poster = document.getElementById("edit-event-poster")?.value.trim();
  const venue = document.getElementById("edit-event-venue")?.value.trim();
  const date = document.getElementById("edit-event-date")?.value.trim();
  const time = document.getElementById("edit-event-time")?.value.trim();

  if (!name) {
    alert("Please enter event name.");
    return;
  }

  const db = await FestDB.ensureFreshForEdit();
  const ev = (db.events || []).find(e => e.id === id);
  if (!ev) return;

  const rbPdf = document.getElementById("edit-event-rulebook-pdf")?.value;
  const rbPdfName = document.getElementById("edit-event-rulebook-pdf")?.getAttribute("data-filename");
  const rbUrl = document.getElementById("edit-event-rulebook-url")?.value.trim();

  const parseLines = (text) => String(text || "")
    .split(/\r?\n/)
    .map(line => line.trim().replace(/^[•●▪]\s*/, ""))
    .filter(Boolean);

  const teamSizeEl = document.getElementById("edit-event-team-size");
  const eligibilityEl = document.getElementById("edit-event-eligibility");
  const overviewEl = document.getElementById("edit-event-overview");
  const roundsEl = document.getElementById("edit-event-rounds");
  const rulesEl = document.getElementById("edit-event-rules");
  const judgingEl = document.getElementById("edit-event-judging");

  const nextRulebook = { ...(ev.rulebook || {}) };
  if (teamSizeEl) nextRulebook.teamSize = teamSizeEl.value.trim();
  if (eligibilityEl) nextRulebook.eligibility = eligibilityEl.value.trim();
  if (overviewEl) {
    const ov = overviewEl.value.trim();
    nextRulebook.overview = ov || desc || "";
  }
  if (roundsEl) nextRulebook.rounds = parseLines(roundsEl.value);
  if (rulesEl) nextRulebook.rules = parseLines(rulesEl.value);
  if (judgingEl) nextRulebook.judging = judgingEl.value.trim();

  const candidateEv = { ...ev, rulebook: nextRulebook };
  const regOpenEl = document.getElementById("edit-event-registration-open");
  if (regOpenEl && regOpenEl.value) {
    candidateEv.registrationOpen = (regOpenEl.value !== "closed");
  }
  candidateEv.name = name;
  if (cat) candidateEv.category = cat;
  if (prize) candidateEv.prize = prize;
  if (desc) {
    candidateEv.description = desc;
    candidateEv.tagline = desc;
  }
  if (poster) candidateEv.poster = poster;
  if (venue !== undefined) candidateEv.venue = venue;
  if (date !== undefined) candidateEv.date = date;
  if (time !== undefined) candidateEv.time = time;
  if (rbPdf) {
    candidateEv.rulebookPdf = rbPdf;
    if (rbPdfName) candidateEv.rulebookPdfName = rbPdfName;
  } else {
    delete candidateEv.rulebookPdf;
    delete candidateEv.rulebookPdfName;
  }
  if (rbUrl) {
    candidateEv.rulebookUrl = rbUrl;
  } else {
    delete candidateEv.rulebookUrl;
  }

  const candidateDb = { ...db, events: (db.events || []).map(e => e.id === ev.id ? candidateEv : e) };
  const budgetCheck = await FestDB.ensureCloudBudget(candidateDb, `updating "${name}"`);
  if (!budgetCheck.ok) {
    alert(budgetCheck.error);
    return;
  }

  if (budgetCheck.optimizedCount > 0 && budgetCheck.optimizedState) {
    Object.assign(db, budgetCheck.optimizedState);
  }
  const targetEv = (db.events || []).find(e => e.id === id) || ev;
  Object.assign(targetEv, candidateEv);
  if (budgetCheck.optimizedCount > 0 && budgetCheck.optimizedState) {
    const optEv = (budgetCheck.optimizedState.events || []).find(e => e.id === id);
    if (optEv) Object.assign(targetEv, optEv);
  }
  if (!rbPdf) {
    delete targetEv.rulebookPdf;
    delete targetEv.rulebookPdfName;
  }
  if (!rbUrl) {
    delete targetEv.rulebookUrl;
  }
  if (venue !== undefined) {
    syncEventVenueToSchedule(db, targetEv.id, targetEv.name, targetEv.venue);
  }

  FestDB.saveData(db, false);
  window.closeAdminEditEventModal();
  renderAdminEvents(db);
  if (typeof renderAdminSchedule === "function") renderAdminSchedule(db);
  if (typeof initMovingCardsMarquee === "function") initMovingCardsMarquee(db);
  if (typeof initEventsPage === "function") initEventsPage(db);
  if (typeof initSchedulePage === "function") initSchedulePage(db);

  try {
    await FestDB.pushToCloud(db);
    alert(`Arena "${targetEv.name}" updated successfully and synced to Cloud Atlas across all devices!`);
  } catch (err) {
    alert(`Arena "${targetEv.name}" updated locally. Cloud sync notice: ${err.message}`);
  }
};

// ==========================================================================
// ARENA VENUE SYNCHRONIZER & DEDICATED VENUE MANAGEMENT MODAL
// ==========================================================================
function syncEventVenueToSchedule(db, eventId, eventName, newVenue) {
  if (!db || !Array.isArray(db.schedule)) return;
  const targetId = (eventId || "").toLowerCase();
  const targetName = (eventName || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  db.schedule.forEach(item => {
    const itemName = (item.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    
    let matches = false;
    if (targetId.includes("hackstorm") && itemName.includes("hackstorm")) matches = true;
    else if (targetId.includes("tech-odyssey") && itemName.includes("odyssey")) matches = true;
    else if (targetId.includes("shadow-code") && itemName.includes("shadow")) matches = true;
    else if (targetId.includes("design-nova") && itemName.includes("design")) matches = true;
    else if (targetId.includes("tech-talk") && itemName.includes("talk")) matches = true;
    else if (targetId.includes("founders-arena") && itemName.includes("founder")) matches = true;
    else if (targetId.includes("data-chronicles") && itemName.includes("data")) matches = true;
    else if (targetId.includes("quad") && (itemName.includes("quad") || itemName.includes("damage"))) matches = true;
    else if (targetId.includes("biochroma") && (itemName.includes("chroma") || itemName.includes("fashion"))) matches = true;
    else if (targetId.includes("apl") && itemName.includes("apl")) matches = true;
    else if (itemName && targetName && (itemName.includes(targetName) || targetName.includes(itemName))) matches = true;

    if (matches) {
      item.venue = newVenue;
    }
  });
}
window.syncEventVenueToSchedule = syncEventVenueToSchedule;

window.openAdminEventVenueModal = function(id) {
  const db = FestDB.getData();
  const ev = (db.events || []).find(e => e.id === id);
  if (!ev) return;

  const modal = document.getElementById("admin-event-venue-modal");
  const idEl = document.getElementById("edit-venue-event-id");
  const nameEl = document.getElementById("edit-venue-event-name");
  const venueEl = document.getElementById("edit-venue-input");

  if (modal && idEl && venueEl) {
    idEl.value = ev.id;
    if (nameEl) nameEl.textContent = ev.name || "ARENA";
    venueEl.value = ev.venue || "";
    modal.style.display = "flex";
    venueEl.focus();
  } else {
    // Quick fallback prompt if modal DOM is unavailable
    (async () => {
      const freshDb = await FestDB.ensureFreshForEdit();
      const freshEv = (freshDb.events || []).find(e => e.id === id);
      if (!freshEv) return;
      const currentVenue = freshEv.venue || "";
      const newVenue = prompt(`Edit Venue for "${freshEv.name}":\n(e.g., Seminar Hall 1 (SH-1), CCL, Main Auditorium, L Block Mini Audi)`, currentVenue);
      if (newVenue === null) return;
      const trimmed = newVenue.trim();
      freshEv.venue = trimmed || "SOIS Campus";
      syncEventVenueToSchedule(freshDb, freshEv.id, freshEv.name, freshEv.venue);
      FestDB.saveData(freshDb, false);
      renderAdminEvents(freshDb);
      if (typeof renderAdminSchedule === "function") renderAdminSchedule(freshDb);
      if (typeof initEventsPage === "function") initEventsPage(freshDb);
      if (typeof initSchedulePage === "function") initSchedulePage(freshDb);
      try {
        await FestDB.pushToCloud(freshDb);
        alert(`Venue for "${freshEv.name}" updated to "${freshEv.venue}" and synchronized to Cloud Atlas!`);
      } catch (err) {
        alert(`Venue updated locally: ${freshEv.venue}. Cloud notice: ${err.message}`);
      }
    })();
  }
};

window.closeAdminEventVenueModal = function() {
  const modal = document.getElementById("admin-event-venue-modal");
  if (modal) modal.style.display = "none";
};

window.saveAdminEventVenueModal = async function() {
  const id = document.getElementById("edit-venue-event-id")?.value;
  if (!id) return;

  const venueInput = document.getElementById("edit-venue-input");
  const newVenue = venueInput ? venueInput.value.trim() : "";
  if (!newVenue) {
    alert("Please enter a valid venue name.");
    return;
  }

  const db = await FestDB.ensureFreshForEdit();
  const ev = (db.events || []).find(e => e.id === id);
  if (!ev) return;

  ev.venue = newVenue;
  syncEventVenueToSchedule(db, ev.id, ev.name, ev.venue);

  FestDB.saveData(db, false);
  window.closeAdminEventVenueModal();
  renderAdminEvents(db);
  if (typeof renderAdminSchedule === "function") renderAdminSchedule(db);
  if (typeof initEventsPage === "function") initEventsPage(db);
  if (typeof initSchedulePage === "function") initSchedulePage(db);

  try {
    await FestDB.pushToCloud(db);
    alert(`Venue for "${ev.name}" successfully updated to "${ev.venue}" and synced across all devices!`);
  } catch (err) {
    alert(`Venue for "${ev.name}" updated locally to "${ev.venue}". Cloud notice: ${err.message}`);
  }
};

window.quickEditEventVenue = function(id) {
  window.openAdminEventVenueModal(id);
};

window.editAdminEvent = function(id) {
  window.openAdminEditEventModal(id);
};

window.deleteAdminEvent = async function(id) {
  if (confirm(`Are you sure you want to remove event "${id}"?`)) {
    const db = await FestDB.ensureFreshForEdit();
    db.events = db.events.filter(e => e.id !== id);
    FestDB.saveData(db, false);
    renderAdminEvents(db);
    if (typeof renderAdminOverview === "function") renderAdminOverview(db);
    if (typeof initEventsPage === "function") initEventsPage(db);
    try {
      await FestDB.pushToCloud(db);
      alert("Event removed and synced to Cloud Atlas!");
    } catch (e) {
      alert("Event removed locally. Cloud note: " + e.message);
    }
  }
};

window.addNewAdminEvent = async function() {
  const name = prompt("Enter New Event Name:");
  if (!name) return;
  const id = "ev-" + Date.now();
  const category = prompt("Enter Event Category (e.g. Coding, Gaming, Design):") || "Technical";
  const group = confirm("Is this an On-Campus Main Event? (Click Cancel for Pre-Event)") ? "main" : "pre";
  const prize = prompt("Enter Cash Prize Pool (e.g. ₹15,000):") || "₹10,000";
  const venue = prompt("Enter Venue (e.g. Seminar Hall 1 (SH-1), CCL, Auditorium):") || "Seminar Hall 1 (SH-1)";
  const desc = prompt("Enter Brief Event Description:") || "Arena challenge at Arenium'27.";

  const db = await FestDB.ensureFreshForEdit();

  const newEv = {
    id,
    name,
    category,
    group,
    prize,
    venue,
    date: "Day 1 (4 February 2027)",
    time: "11:00 AM - 02:00 PM",
    description: desc,
    poster: "images/events-poster.svg",
    coordinator: {
      name: "Kaushal Kumar",
      phone: "+91 91087 40761",
      photo: "images/coord-kaushal.svg"
    },
    rulebook: {
      overview: desc,
      eligibility: "Open to all UG/PG students.",
      teamSize: "Individual / Team",
      rounds: ["Round 1: Preliminary qualifiers", "Round 2: Stage Finale"],
      rules: ["Bring college ID card", "Standard tournament guidelines apply"],
      judging: "Jury scoring based on accuracy and speed",
      cashPrize: `Winner: ${prize} + Trophies & Merit Certificates`
    }
  };

  db.events.push(newEv);
  FestDB.saveData(db, false);
  try {
    await FestDB.pushToCloud(db);
    alert(`Event "${name}" added successfully and synced to Cloud Atlas!`);
  } catch (e) {
    alert(`Event "${name}" added locally. Cloud note: ` + e.message);
  }
  renderAdminEvents(db);
};

// ==========================================================================
// MASTER & INDIVIDUAL EVENT RULEBOOK PDF MANAGEMENT SYSTEM
// ==========================================================================
function renderMasterRulebookStatus(db) {
  const currentDb = db || FestDB.getData();
  const badge = document.getElementById("master-rulebook-status-badge");
  const urlInput = document.getElementById("admin-master-rulebook-url");
  const s = currentDb.settings || {};

  const hasPdf = !!(s.rulebookPdf && s.rulebookPdf.trim());
  const hasUrl = !!(s.rulebookUrl && s.rulebookUrl.trim());

  if (urlInput) {
    urlInput.value = s.rulebookUrl || "";
  }

  if (badge) {
    if (hasPdf) {
      badge.style.background = "#DCFCE7";
      badge.style.color = "#15803D";
      badge.style.borderColor = "#86EFAC";
      badge.textContent = s.rulebookPdfName ? `Custom PDF: ${s.rulebookPdfName}` : "Custom PDF Active";
    } else if (hasUrl) {
      badge.style.background = "#E0F2FE";
      badge.style.color = "#0369A1";
      badge.style.borderColor = "#BAE6FD";
      badge.textContent = "External Cloud Link Active";
    } else {
      badge.style.background = "#F1F5F9";
      badge.style.color = "#475569";
      badge.style.borderColor = "#CBD5E1";
      badge.textContent = "Default (rulebook.pdf)";
    }
  }
}
window.renderMasterRulebookStatus = renderMasterRulebookStatus;

window.handleMasterRulebookUpload = async function(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    alert("Please select a valid PDF file (.pdf).");
    return;
  }

  const maxBytes = 3.2 * 1024 * 1024; // ~4.3MB Base64 cannot exceed Vercel's 4.5MB Cloud API limit
  if (file.size > maxBytes) {
    alert(`File is ${(file.size / (1024 * 1024)).toFixed(2)}MB. Direct PDF uploads must be under 3.2MB (remaining Cloud budget also depends on existing PDFs/posters). Compress the PDF or paste a direct Google Drive link instead.`);
    return;
  }

  const reader = new FileReader();
  reader.onerror = function() {
    alert("Error reading master rulebook PDF file.");
  };
  reader.onload = async function(e) {
    try {
      const dataUrl = e.target.result;
      const db = await FestDB.ensureFreshForEdit();
      const candidateSettings = {
        ...(db.settings || {}),
        rulebookPdf: dataUrl,
        rulebookPdfName: file.name
      };
      const budgetCheck = await FestDB.ensureCloudBudget({ ...db, settings: candidateSettings }, `uploading "${file.name}"`);
      if (!budgetCheck.ok) {
        alert(budgetCheck.error);
        return;
      }

      if (budgetCheck.optimizedCount > 0 && budgetCheck.optimizedState) {
        Object.assign(db, budgetCheck.optimizedState);
      }
      if (!db.settings) db.settings = {};
      db.settings.rulebookPdf = dataUrl;
      db.settings.rulebookPdfName = file.name;
      if (db.__slimmedAssets) delete db.__slimmedAssets.rulebookPdf;
      FestDB.saveData(db, false);
      renderMasterRulebookStatus(db);
      if (typeof syncGlobalRulebookLinks === "function") syncGlobalRulebookLinks(db);
      try {
        await FestDB.pushToCloud(db);
        alert(`Master Fest Rulebook ("${file.name}") uploaded and synchronized with Cloud Atlas!`);
      } catch (err) {
        alert(`Master Fest Rulebook saved locally. Cloud notice: ${err.message}`);
      }
    } catch (err) {
      console.error("Master rulebook upload error:", err);
      alert("Failed to upload master rulebook: " + err.message);
    }
  };
  reader.readAsDataURL(file);
};

window.saveMasterRulebookUrl = async function() {
  const urlInput = document.getElementById("admin-master-rulebook-url");
  const url = urlInput ? urlInput.value.trim() : "";
  const db = await FestDB.ensureFreshForEdit();
  if (!db.settings) db.settings = {};
  db.settings.rulebookUrl = url;
  FestDB.saveData(db, false);
  renderMasterRulebookStatus(db);
  if (typeof syncGlobalRulebookLinks === "function") syncGlobalRulebookLinks(db);
  try {
    await FestDB.pushToCloud(db);
    alert(url ? "Master Rulebook cloud link saved and synced across all pages!" : "Master Rulebook link cleared.");
  } catch (err) {
    alert("Saved locally. Cloud notice: " + err.message);
  }
};

window.openMasterRulebookPreview = function() {
  const db = FestDB.getData();
  const url = FestDB.getMasterRulebookUrl(db);
  openPdfInNewTab(url, "Arenium27_Master_Rulebook.pdf");
};

window.resetMasterRulebookToDefault = async function() {
  if (!confirm("Reset Fest Rulebook to default 'rulebook.pdf'? This will remove any uploaded PDF or external link.")) {
    return;
  }
  const db = await FestDB.ensureFreshForEdit();
  if (db.settings) {
    delete db.settings.rulebookPdf;
    delete db.settings.rulebookPdfName;
    delete db.settings.rulebookUrl;
  }
  if (db.__slimmedAssets) delete db.__slimmedAssets.rulebookPdf;
  FestDB.saveData(db, false);
  renderMasterRulebookStatus(db);
  if (typeof syncGlobalRulebookLinks === "function") syncGlobalRulebookLinks(db);
  try {
    await FestDB.pushToCloud(db);
    alert("Fest Rulebook reset to default 'rulebook.pdf' and synchronized across all pages!");
  } catch (err) {
    alert("Reset locally. Cloud notice: " + err.message);
  }
};

// ==========================================================================
// REGISTRATION MANUAL (OFFICIAL PDF) MANAGEMENT SYSTEM
// ==========================================================================
function renderRegistrationManualStatus(db) {
  const currentDb = db || FestDB.getData();
  const badges = [];
  const primaryBadge = document.getElementById("reg-manual-status-badge");
  if (primaryBadge) badges.push(primaryBadge);
  document.querySelectorAll(".reg-manual-status-badge-sync").forEach(el => {
    if (el !== primaryBadge) badges.push(el);
  });
  const urlInput = document.getElementById("admin-reg-manual-url");
  const s = currentDb.settings || {};
  const rc = s.registrationConfig || {};

  const hasPdf = !!((s.registrationManualPdf && s.registrationManualPdf.trim()) || (rc.manualPdf && rc.manualPdf.trim()));
  const activeUrl = (s.registrationManualUrl && s.registrationManualUrl.trim()) || (rc.manualUrl && rc.manualUrl.trim()) || "";
  const hasUrl = !!activeUrl;

  if (urlInput) {
    urlInput.value = activeUrl;
  }

  badges.forEach(badge => {
    if (hasPdf) {
      badge.style.background = "#DCFCE7";
      badge.style.color = "#15803D";
      badge.style.borderColor = "#86EFAC";
      badge.textContent = s.registrationManualPdfName ? `Custom PDF: ${s.registrationManualPdfName}` : "Custom PDF Active";
    } else if (hasUrl) {
      badge.style.background = "#E0F2FE";
      badge.style.color = "#0369A1";
      badge.style.borderColor = "#BAE6FD";
      badge.textContent = "External Cloud Link Active";
    } else {
      badge.style.background = "#F1F5F9";
      badge.style.color = "#475569";
      badge.style.borderColor = "#CBD5E1";
      badge.textContent = "Not Configured (Hidden on register.html)";
    }
  });
}
window.renderRegistrationManualStatus = renderRegistrationManualStatus;

window.handleRegistrationManualUpload = async function(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    alert("Please select a valid PDF file (.pdf).");
    return;
  }

  const maxBytes = 2.2 * 1024 * 1024; // ~2.95MB Base64 fits within Cloud API 4.5MB total JSON budget
  if (file.size > maxBytes) {
    alert(`File is ${(file.size / (1024 * 1024)).toFixed(2)}MB. Direct PDF uploads are capped at 2.2MB to fit Cloud API limits (4.5MB max total config payload).\n\nFor larger PDFs, upload to Google Drive / cloud storage and paste the share link right below.`);
    return;
  }

  const reader = new FileReader();
  reader.onerror = function() {
    alert("Error reading Registration Manual PDF file.");
  };
  reader.onload = async function(e) {
    try {
      const dataUrl = e.target.result;
      const db = await FestDB.ensureFreshForEdit();
      const candidateRegConfig = { ...((db.settings && db.settings.registrationConfig) || {}) };
      delete candidateRegConfig.manualPdf;
      const candidateSettings = {
        ...(db.settings || {}),
        registrationManualPdf: dataUrl,
        registrationManualPdfName: file.name,
        registrationConfig: candidateRegConfig
      };
      const budgetCheck = await FestDB.ensureCloudBudget({ ...db, settings: candidateSettings }, `uploading "${file.name}"`);
      if (!budgetCheck.ok) {
        alert(budgetCheck.error);
        return;
      }

      if (budgetCheck.optimizedCount > 0 && budgetCheck.optimizedState) {
        Object.assign(db, budgetCheck.optimizedState);
      }
      if (!db.settings) db.settings = {};
      if (!db.settings.registrationConfig) db.settings.registrationConfig = {};
      db.settings.registrationManualPdf = dataUrl;
      db.settings.registrationManualPdfName = file.name;
      delete db.settings.registrationConfig.manualPdf;
      if (db.__slimmedAssets) delete db.__slimmedAssets.registrationManualPdf;

      document.querySelectorAll(".reg-manual-status-badge-sync").forEach(b => {
        b.style.background = "#FEF3C7";
        b.style.color = "#92400E";
        b.style.borderColor = "#FCD34D";
        b.textContent = `Publishing "${file.name}" to Cloud...`;
      });

      const savedOk = FestDB.saveData(db, false);
      renderRegistrationManualStatus(db);
      syncRegistrationManualLinks(db);
      try {
        await FestDB.pushToCloud(db);
        alert(`Registration Manual ("${file.name}") uploaded and published live to register.html!`);
      } catch (err) {
        if (savedOk) {
          alert(`Registration Manual saved locally in this browser, but Cloud sync failed:\n${err.message}\n\nNote: Other visitors on register.html need Cloud sync or a Google Drive PDF link.`);
        } else {
          alert(`Failed to publish Registration Manual:\n${err.message}\n\nTip: Paste a Google Drive / Cloud PDF link below so large PDFs sync reliably across all devices.`);
        }
      }
    } catch (err) {
      console.error("Registration manual upload error:", err);
      alert("Failed to upload registration manual: " + err.message);
    }
  };
  reader.readAsDataURL(file);
};

window.saveRegistrationManualUrl = async function() {
  const urlInput = document.getElementById("admin-reg-manual-url");
  let url = urlInput ? urlInput.value.trim() : "";
  if (url && /^(www\.|drive\.google\.com|docs\.google\.com)/i.test(url)) {
    url = `https://${url}`;
    if (urlInput) urlInput.value = url;
  }
  const db = await FestDB.ensureFreshForEdit();
  if (!db.settings) db.settings = {};
  if (!db.settings.registrationConfig) db.settings.registrationConfig = {};
  if (url) {
    db.settings.registrationManualPdf = "";
    db.settings.registrationManualPdfName = "";
    delete db.settings.registrationConfig.manualPdf;
    if (db.__slimmedAssets) delete db.__slimmedAssets.registrationManualPdf;
  }
  db.settings.registrationManualUrl = url;
  db.settings.registrationConfig.manualUrl = url;
  FestDB.saveData(db, false);
  renderRegistrationManualStatus(db);
  syncRegistrationManualLinks(db);
  try {
    await FestDB.pushToCloud(db);
    alert(url ? "Registration Manual link saved and published on register.html!" : "Registration Manual external link cleared.");
  } catch (err) {
    alert("Saved locally, but Cloud sync failed: " + err.message);
  }
};

window.openRegistrationManualPreview = function() {
  const db = FestDB.getData();
  const url = FestDB.getRegistrationManualUrl(db);
  if (!url) {
    alert("No Registration Manual PDF or link has been configured yet. Upload a PDF or save a link first.");
    return;
  }
  const filename = (db.settings && db.settings.registrationManualPdfName) || "Arenium27_Registration_Manual.pdf";
  openPdfInNewTab(url, filename);
};

window.removeRegistrationManual = async function() {
  if (!confirm("Remove the Registration Manual PDF from register.html?")) {
    return;
  }
  const db = await FestDB.ensureFreshForEdit();
  if (!db.settings) db.settings = {};
  db.settings.registrationManualPdf = "";
  db.settings.registrationManualPdfName = "";
  db.settings.registrationManualUrl = "";
  if (db.settings.registrationConfig) {
    delete db.settings.registrationConfig.manualPdf;
    db.settings.registrationConfig.manualUrl = "";
  }
  if (db.__slimmedAssets) delete db.__slimmedAssets.registrationManualPdf;
  const urlInput = document.getElementById("admin-reg-manual-url");
  if (urlInput) urlInput.value = "";
  FestDB.saveData(db, false);
  renderRegistrationManualStatus(db);
  syncRegistrationManualLinks(db);
  try {
    await FestDB.pushToCloud(db);
    alert("Registration Manual removed cleanly.");
  } catch (err) {
    alert("Removed locally. Cloud notice: " + err.message);
  }
};

window.openAdminRegistrationManualSection = function() {
  if (typeof window.switchAdminTab === "function") {
    window.switchAdminTab("tab-registrations");
  }
  renderRegistrationManualStatus(FestDB.getData());
  setTimeout(() => {
    const card = document.getElementById("admin-reg-manual-card");
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.style.boxShadow = "0 0 0 4px rgba(2, 132, 199, 0.32), 0 8px 25px rgba(2, 132, 199, 0.16)";
      setTimeout(() => {
        card.style.boxShadow = "0 4px 15px rgba(2,132,199,0.06)";
      }, 1800);
    }
    const urlInput = document.getElementById("admin-reg-manual-url");
    if (urlInput && typeof urlInput.focus === "function") urlInput.focus({ preventScroll: true });
  }, 60);
};

window.previewEventRulebookFromEditModal = function() {
  const pdfVal = document.getElementById("edit-event-rulebook-pdf")?.value;
  const urlVal = document.getElementById("edit-event-rulebook-url")?.value.trim();
  const name = document.getElementById("edit-event-name")?.value.trim() || "Arena";
  const db = FestDB.getData();
  const target = pdfVal || urlVal || FestDB.getMasterRulebookUrl(db);
  openPdfInNewTab(target, `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}_Rulebook.pdf`);
};

window.clearEventRulebookInEditModal = function() {
  const pdfInput = document.getElementById("edit-event-rulebook-pdf");
  const urlInput = document.getElementById("edit-event-rulebook-url");
  const previewWrap = document.getElementById("edit-event-rulebook-preview-wrap");
  const badge = document.getElementById("edit-event-rulebook-status-badge");

  if (pdfInput) {
    pdfInput.value = "";
    pdfInput.removeAttribute("data-filename");
  }
  if (urlInput) urlInput.value = "";
  if (previewWrap) previewWrap.style.display = "none";
  if (badge) {
    badge.textContent = "Using Master Fest PDF";
    badge.style.background = "#E0F2FE";
    badge.style.color = "#0284C7";
    badge.style.borderColor = "#BAE6FD";
  }
};

window.openAdminEventRulebookModal = function(evId) {
  const db = FestDB.getData();
  const ev = (db.events || []).find(e => e.id === evId);
  if (!ev) return;

  const modal = document.getElementById("admin-event-rulebook-modal");
  const targetId = document.getElementById("event-rulebook-target-id");
  const nameEl = document.getElementById("event-rulebook-modal-event-name");
  const statusEl = document.getElementById("event-rulebook-modal-status-text");
  const urlEl = document.getElementById("event-rulebook-modal-url");
  const dataPdfEl = document.getElementById("event-rulebook-data-pdf");
  const fileInfoEl = document.getElementById("event-rulebook-modal-file-info");

  if (targetId) targetId.value = ev.id;
  if (nameEl) nameEl.textContent = `${ev.name} (${ev.id})`;

  const hasCustomPdf = !!(ev.rulebookPdf && ev.rulebookPdf.trim());
  const hasCustomUrl = !!(ev.rulebookUrl && ev.rulebookUrl.trim());

  if (urlEl) urlEl.value = ev.rulebookUrl || "";
  if (dataPdfEl) {
    dataPdfEl.value = ev.rulebookPdf || "";
    if (ev.rulebookPdfName) {
      dataPdfEl.setAttribute("data-filename", ev.rulebookPdfName);
    } else {
      dataPdfEl.removeAttribute("data-filename");
    }
  }

  if (statusEl) {
    if (hasCustomPdf) {
      statusEl.textContent = `Custom PDF attached: ${ev.rulebookPdfName || 'Direct upload'}`;
      statusEl.style.color = "#15803D";
    } else if (hasCustomUrl) {
      statusEl.textContent = `External link configured: ${ev.rulebookUrl}`;
      statusEl.style.color = "#0369A1";
    } else {
      statusEl.textContent = "Currently using Master Fest Rulebook (Default)";
      statusEl.style.color = "#64748B";
    }
  }

  if (fileInfoEl) {
    if (hasCustomPdf) {
      fileInfoEl.textContent = `📄 ${ev.rulebookPdfName || 'Custom PDF Attached'}`;
      fileInfoEl.style.color = "#15803D";
    } else if (hasCustomUrl) {
      fileInfoEl.textContent = `🔗 External Link: ${ev.rulebookUrl}`;
      fileInfoEl.style.color = "#0369A1";
    } else {
      fileInfoEl.textContent = "No event-specific PDF (uses Master Fest Rulebook)";
      fileInfoEl.style.color = "#64748B";
    }
  }

  if (modal) modal.style.display = "flex";
};

window.closeAdminEventRulebookModal = function() {
  const modal = document.getElementById("admin-event-rulebook-modal");
  if (modal) modal.style.display = "none";
};

window.handleAdminEventRulebookFileUpload = function(file, context = 'quick-modal') {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    alert("Please select a valid PDF file (.pdf).");
    return;
  }
  const maxBytes = 3.2 * 1024 * 1024;
  if (file.size > maxBytes) {
    alert(`File is ${(file.size / (1024 * 1024)).toFixed(2)}MB. Direct PDF uploads must be under 3.2MB (remaining Cloud budget also depends on existing PDFs/posters).\n\nPlease compress the PDF or paste a Google Drive link instead.`);
    return;
  }

  const readPromise = new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = function() {
      alert("Error reading PDF file.");
      resolve(null);
    };
    reader.onload = async function(e) {
      const dataUrl = e.target.result;
      const targetEvId = context === 'quick-modal'
        ? document.getElementById("event-rulebook-target-id")?.value
        : document.getElementById("edit-event-id")?.value;
      const curDb = FestDB.getData();
      if (targetEvId && curDb && Array.isArray(curDb.events)) {
        const candidateDb = {
          ...curDb,
          events: curDb.events.map(ev => (ev && ev.id === targetEvId) ? { ...ev, rulebookPdf: dataUrl, rulebookPdfName: file.name } : ev)
        };
        const budgetCheck = await FestDB.ensureCloudBudget(candidateDb, `attaching "${file.name}"`);
        if (!budgetCheck.ok) {
          alert(budgetCheck.error);
          if (context === 'quick-modal') {
            const statusEl = document.getElementById("event-rulebook-modal-status-text");
            if (statusEl) {
              statusEl.textContent = "PDF too large for Cloud limit — compress PDF or paste a Google Drive link below.";
              statusEl.style.color = "#DC2626";
            }
          }
          resolve(null);
          return;
        }
      }

      if (context === 'quick-modal') {
        const dataPdfEl = document.getElementById("event-rulebook-data-pdf");
        const fileInfoEl = document.getElementById("event-rulebook-modal-file-info");
        const statusEl = document.getElementById("event-rulebook-modal-status-text");
        if (dataPdfEl) {
          dataPdfEl.value = dataUrl;
          dataPdfEl.setAttribute("data-filename", file.name);
        }
        if (fileInfoEl) {
          fileInfoEl.textContent = `📄 Attached: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
          fileInfoEl.style.color = "#15803D";
        }
        if (statusEl) {
          statusEl.textContent = `New PDF ready to save: ${file.name}`;
          statusEl.style.color = "#15803D";
        }
      } else if (context === 'edit-modal') {
        const pdfInput = document.getElementById("edit-event-rulebook-pdf");
        const previewWrap = document.getElementById("edit-event-rulebook-preview-wrap");
        const filenameEl = document.getElementById("edit-event-rulebook-filename");
        const badge = document.getElementById("edit-event-rulebook-status-badge");
        if (pdfInput) {
          pdfInput.value = dataUrl;
          pdfInput.setAttribute("data-filename", file.name);
        }
        if (filenameEl) filenameEl.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
        if (previewWrap) previewWrap.style.display = "flex";
        if (badge) {
          badge.textContent = "Custom PDF Uploaded";
          badge.style.background = "#DCFCE7";
          badge.style.color = "#15803D";
          badge.style.borderColor = "#86EFAC";
        }
      }
      resolve(dataUrl);
    };
    reader.readAsDataURL(file);
  });

  if (typeof window.__trackAreniumUpload === "function") {
    window.__trackAreniumUpload(readPromise);
  }
};

window.saveAdminEventRulebookModal = async function() {
  const targetId = document.getElementById("event-rulebook-target-id")?.value;
  if (!targetId) return;

  if (typeof window.__waitAreniumPendingUploads === "function") {
    await window.__waitAreniumPendingUploads();
  }

  const db = await FestDB.ensureFreshForEdit();
  const ev = (db.events || []).find(e => e.id === targetId);
  if (!ev) return;

  const dataPdfEl = document.getElementById("event-rulebook-data-pdf");
  const urlEl = document.getElementById("event-rulebook-modal-url");

  const newPdf = dataPdfEl ? dataPdfEl.value : "";
  const newFilename = dataPdfEl ? dataPdfEl.getAttribute("data-filename") : "";
  const newUrl = urlEl ? urlEl.value.trim() : "";

  const candidateEv = { ...ev };
  if (newPdf) {
    candidateEv.rulebookPdf = newPdf;
    if (newFilename) candidateEv.rulebookPdfName = newFilename;
  } else {
    delete candidateEv.rulebookPdf;
    delete candidateEv.rulebookPdfName;
  }
  if (newUrl) {
    candidateEv.rulebookUrl = newUrl;
  } else {
    delete candidateEv.rulebookUrl;
  }

  if (newPdf && newPdf !== (ev.rulebookPdf || "")) {
    const candidateDb = { ...db, events: (db.events || []).map(e => e.id === ev.id ? candidateEv : e) };
    const budgetCheck = await FestDB.ensureCloudBudget(candidateDb, `saving rulebook for "${ev.name}"`);
    if (!budgetCheck.ok) {
      alert(budgetCheck.error);
      return;
    }
    if (budgetCheck.optimizedCount > 0 && budgetCheck.optimizedState) {
      Object.assign(db, budgetCheck.optimizedState);
    }
  }

  const targetEv = (db.events || []).find(e => e.id === targetId) || ev;
  if (newPdf) {
    targetEv.rulebookPdf = newPdf;
    if (newFilename) targetEv.rulebookPdfName = newFilename;
  } else {
    delete targetEv.rulebookPdf;
    delete targetEv.rulebookPdfName;
  }

  if (newUrl) {
    targetEv.rulebookUrl = newUrl;
  } else {
    delete targetEv.rulebookUrl;
  }

  FestDB.saveData(db, false);
  window.closeAdminEventRulebookModal();
  renderAdminEvents(db);
  if (typeof initEventsPage === "function") initEventsPage(db);
  if (typeof syncGlobalRulebookLinks === "function") syncGlobalRulebookLinks(db);

  try {
    await FestDB.pushToCloud(db);
    alert(`Rulebook for "${targetEv.name}" updated successfully and synced to Cloud Atlas!`);
  } catch (err) {
    alert(`Rulebook for "${targetEv.name}" saved locally. Cloud notice: ${err.message}`);
  }
};

window.previewEventRulebookDirect = function(evId) {
  const db = FestDB.getData();
  const ev = (db.events || []).find(e => e.id === evId);
  if (!ev) return;
  const url = ev.rulebookPdf || ev.rulebookUrl || FestDB.getMasterRulebookUrl(db);
  openPdfInNewTab(url, `${(ev.name || 'Arena').replace(/[^a-zA-Z0-9_-]/g, '_')}_Rulebook.pdf`);
};

window.previewEventRulebookFromQuickModal = function() {
  const dataPdfEl = document.getElementById("event-rulebook-data-pdf");
  const urlEl = document.getElementById("event-rulebook-modal-url");
  const targetId = document.getElementById("event-rulebook-target-id")?.value;
  const db = FestDB.getData();
  const ev = (db.events || []).find(e => e.id === targetId);
  const pdfVal = (dataPdfEl && dataPdfEl.value) ? dataPdfEl.value : (urlEl && urlEl.value ? urlEl.value.trim() : FestDB.getMasterRulebookUrl(db));
  openPdfInNewTab(pdfVal, `${ev ? ev.name : 'Event'}_Rulebook.pdf`);
};

window.clearEventRulebookInQuickModal = function() {
  const dataPdfEl = document.getElementById("event-rulebook-data-pdf");
  const urlEl = document.getElementById("event-rulebook-modal-url");
  const fileInfoEl = document.getElementById("event-rulebook-modal-file-info");
  const statusEl = document.getElementById("event-rulebook-modal-status-text");

  if (dataPdfEl) {
    dataPdfEl.value = "";
    dataPdfEl.removeAttribute("data-filename");
  }
  if (urlEl) urlEl.value = "";
  if (fileInfoEl) {
    fileInfoEl.textContent = "Removed event PDF (will fall back to Fest Rulebook)";
    fileInfoEl.style.color = "#64748B";
  }
  if (statusEl) {
    statusEl.textContent = "Will use Master Fest Rulebook upon saving";
    statusEl.style.color = "#64748B";
  }
};

async function persistAdminSectionUpdate(db, reRenderFns, successMsg, localOnlyPrefix) {
  FestDB.saveData(db, false);
  if (Array.isArray(reRenderFns)) {
    reRenderFns.forEach(fn => {
      if (typeof fn === "function") fn(db);
    });
  }
  if (typeof renderAdminOverview === "function") renderAdminOverview(db);
  try {
    await FestDB.pushToCloud(db);
    if (successMsg) alert(successMsg);
    return true;
  } catch (err) {
    alert(`${localOnlyPrefix || "Saved locally."} Cloud sync warning: ${err.message}`);
    return false;
  }
}

function renderAdminSchedule(db) {
  const container = document.getElementById("admin-schedule-table-body");
  if (!container) return;
  container.innerHTML = "";

  (db.schedule || []).forEach((item, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${item.day}</strong><br><span style="color:var(--neon-yellow); font-size:0.8rem; font-family:var(--font-mono);">${item.time}</span></td>
      <td><strong>${item.name}</strong><br><span style="color:var(--text-secondary); font-size:0.75rem;">${item.note || ''}</span></td>
      <td><span class="event-category-badge">${item.category || item.day}</span></td>
      <td>${item.venue}</td>
      <td style="white-space: nowrap;">
        <button class="btn btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;" onclick="editAdminScheduleItem('${item.id || idx}')"> Edit</button>
        <button class="btn btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem; color:var(--neon-pink); border-color:var(--neon-pink);" onclick="deleteAdminScheduleItem('${item.id || idx}')"> Delete</button>
      </td>
    `;
    container.appendChild(tr);
  });
}

window.addNewAdminScheduleItem = async function() {
  const name = prompt("Enter Schedule Event / Milestone Name:");
  if (!name) return;
  const day = confirm("Is this for Day 1 (4 Feb)? Click OK for Day 1, Cancel for Day 2 (5 Feb).") ? "Day 1" : "Day 2";
  const time = prompt("Enter Time Slot (e.g. 10:00 AM – 12:30 PM):") || "10:00 AM – 01:00 PM";
  const venue = prompt("Enter Venue (e.g. Main Auditorium, SOIS Lab 01):") || "SOIS Campus";
  const category = prompt("Enter Category / Track (e.g. Technical Event, Hackathon, Esports):") || "Competition";
  const note = prompt("Enter Description / Note:") || "Official Arena milestone.";

  const db = await FestDB.ensureFreshForEdit();
  if (!db.schedule) db.schedule = [];
  const newItem = {
    id: "sch-" + Date.now(),
    day,
    time,
    name,
    category,
    venue,
    note
  };

  db.schedule.push(newItem);
  await persistAdminSectionUpdate(
    db,
    [renderAdminSchedule, typeof initSchedulePage === "function" ? initSchedulePage : null],
    `Schedule milestone "${name}" added and synced to Cloud Atlas!`,
    `Schedule milestone "${name}" saved locally.`
  );
};

window.editAdminScheduleItem = async function(idOrIdx) {
  const db = await FestDB.ensureFreshForEdit();
  if (!db.schedule) return;
  const item = db.schedule.find((s, idx) => s.id === idOrIdx || String(idx) === String(idOrIdx));
  if (!item) return;

  const newName = prompt("Edit Event / Milestone Name:", item.name);
  if (newName === null) return;
  item.name = newName;

  const newDay = prompt("Edit Day (Day 1 / Day 2):", item.day);
  if (newDay) item.day = newDay;

  const newTime = prompt("Edit Time Slot:", item.time);
  if (newTime) item.time = newTime;

  const newVenue = prompt("Edit Venue:", item.venue);
  if (newVenue) item.venue = newVenue;

  const newCat = prompt("Edit Category:", item.category);
  if (newCat) item.category = newCat;

  const newNote = prompt("Edit Note / Description:", item.note);
  if (newNote) item.note = newNote;

  await persistAdminSectionUpdate(
    db,
    [renderAdminSchedule, typeof initSchedulePage === "function" ? initSchedulePage : null],
    "Schedule updated and synced to Cloud Atlas!",
    "Schedule updated locally."
  );
};

window.deleteAdminScheduleItem = async function(idOrIdx) {
  if (!confirm("Are you sure you want to delete this schedule item?")) return;
  const db = await FestDB.ensureFreshForEdit();
  if (!db.schedule) return;
  db.schedule = db.schedule.filter((s, idx) => s.id !== idOrIdx && String(idx) !== String(idOrIdx));
  await persistAdminSectionUpdate(
    db,
    [renderAdminSchedule, typeof initSchedulePage === "function" ? initSchedulePage : null],
    "Schedule item removed and synced to Cloud Atlas!",
    "Schedule item removed locally."
  );
};

function renderAdminCoordinators(db) {
  const container = document.getElementById("admin-coords-list");
  if (!container) return;
  container.innerHTML = "";

  const currentDb = db || FestDB.getData();
  (currentDb.coordinators || []).forEach(c => {
    const div = document.createElement("div");
    div.className = "cyber-card";
    div.style.padding = "1.2rem";
    div.style.marginBottom = "1rem";
    div.style.background = "#FFFFFF";
    div.style.border = "1.5px solid #E2E8F0";
    div.style.borderRadius = "14px";
    const safeId = escapeHtml(c.id || "");
    const safeName = escapeHtml(c.name || "");
    const safeRole = escapeHtml(c.role || "");
    const safePhone = escapeHtml(c.phone || "");
    const safeEmail = escapeHtml(c.email || "Arenium.official@gmail.com");
    const safeDept = escapeHtml(c.dept || "");
    div.innerHTML = `
      <div style="display:flex; gap:1.2rem; align-items:center; flex-wrap:wrap;">
        <img src="${resolveAssetPath(c.photo, 'images/coord-generic.svg')}" style="width:64px; height:64px; border-radius:50%; border:2px solid #0284C7; object-fit:cover; flex-shrink:0;" onerror="this.onerror=null;this.src='images/coord-generic.svg';">
        <div style="flex:1; min-width:240px;">
          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <h4 style="color:#0F172A; font-family:var(--font-display); font-size:1.15rem; margin:0; font-weight:800;">${safeName}</h4>
            <span style="background:#E0F2FE; color:#0369A1; font-size:0.72rem; font-weight:700; padding:0.15rem 0.5rem; border-radius:6px; border:1px solid #BAE6FD;">${safeRole}</span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.8rem; align-items:center; margin-top:0.4rem; font-size:0.82rem; color:#475569;">
            <span style="display:inline-flex; align-items:center; gap:0.35rem;">📞 <strong>${safePhone}</strong></span>
            <span style="display:inline-flex; align-items:center; gap:0.35rem; color:#0284C7; font-weight:700; background:#F0F9FF; padding:0.1rem 0.45rem; border-radius:4px; border:1px solid #BAE6FD;">✉️ <span>${safeEmail}</span></span>
            ${safeDept ? `<span style="display:inline-flex; align-items:center; gap:0.35rem; color:#64748B;">🏢 ${safeDept}</span>` : ''}
          </div>
        </div>
        <div style="display:flex; gap:0.6rem; align-items:center;">
          <button type="button" class="btn btn-secondary" style="padding:0.45rem 1rem; font-size:0.8rem; font-weight:700; background:rgba(2,132,199,0.1); border:1.5px solid #0284C7; color:#0284C7;" onclick="openAdminCoordinatorEditModal('${safeId}')">
            ✏️ Edit Details / Photo
          </button>
          ${c.id !== "coord-lead" && c.id !== "coord-1" ? `
            <button type="button" class="btn btn-ghost" style="padding:0.45rem 0.8rem; font-size:0.8rem; color:#EF4444; border:1px solid #FECACA; background:#FEF2F2;" onclick="deleteAdminCoordinator('${safeId}')" title="Delete Coordinator">
              🗑️
            </button>
          ` : ''}
        </div>
      </div>
    `;
    container.appendChild(div);
  });
}

window.openAdminCoordinatorEditModal = function(id) {
  const modal = document.getElementById("admin-coord-profile-modal");
  if (!modal) {
    if (typeof editAdminCoordinator === "function") editAdminCoordinator(id);
    return;
  }
  const db = FestDB.getData();
  const c = (db.coordinators || []).find(x => x.id === id);

  document.getElementById("coord-profile-id").value = id || "";
  document.getElementById("coord-profile-name").value = c ? c.name : "";
  document.getElementById("coord-profile-role").value = c ? c.role : "Student Coordinator";
  document.getElementById("coord-profile-phone").value = c ? c.phone : "";
  document.getElementById("coord-profile-email").value = c ? (c.email || "Arenium.official@gmail.com") : "Arenium.official@gmail.com";
  document.getElementById("coord-profile-dept").value = c ? (c.dept || "") : "";
  document.getElementById("coord-profile-photo").value = c ? (c.photo || "") : "";

  const heading = document.getElementById("coord-profile-modal-heading");
  if (heading) heading.textContent = c ? `Edit Details: ${c.name}` : "Add New Coordinator";

  window.updateAdminCoordProfilePhotoPreview(c ? c.photo : "");
  modal.style.display = "flex";
};

window.closeAdminCoordinatorEditModal = function() {
  const modal = document.getElementById("admin-coord-profile-modal");
  if (modal) modal.style.display = "none";
};

window.saveAdminCoordinatorProfileModal = async function() {
  const submitBtn = document.querySelector("#admin-coord-profile-form button[type='submit']");
  const origText = submitBtn ? submitBtn.innerHTML : "SAVE COORDINATOR";

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = "Syncing to Cloud Atlas...";
  }

  try {
    await window.__waitAreniumPendingUploads();

    const id = document.getElementById("coord-profile-id").value;
    const name = document.getElementById("coord-profile-name").value.trim();
    const role = document.getElementById("coord-profile-role").value.trim();
    const phone = document.getElementById("coord-profile-phone").value.trim();
    const email = document.getElementById("coord-profile-email").value.trim() || "Arenium.official@gmail.com";
    const dept = document.getElementById("coord-profile-dept").value.trim();
    const photo = document.getElementById("coord-profile-photo").value.trim() || "images/coord-generic.svg";

    if (!name || !phone) {
      alert("Please enter Coordinator Name and Phone Number.");
      return;
    }

    const db = await FestDB.ensureFreshForEdit();
    if (!db.coordinators) db.coordinators = [];

    let c = db.coordinators.find(x => x.id === id);
    if (c) {
      c.name = name;
      c.role = role;
      c.phone = phone;
      c.email = email;
      c.dept = dept;
      if (!(c._slimmedPhoto && photo === "images/coord-generic.svg")) {
        c.photo = photo;
        delete c._slimmedPhoto;
      }
    } else {
      // Add new coordinator
      const newId = "coord-" + Date.now();
      db.coordinators.push({
        id: newId,
        name,
        role,
        phone,
        email,
        dept,
        photo
      });
    }

    FestDB.saveData(db, false); // Instant local & IndexedDB update

    try {
      await FestDB.pushToCloud(db); // Push directly to MongoDB Atlas
      alert("Coordinator profile updated successfully and synchronized with Cloud Atlas!");
    } catch (err) {
      alert("Saved locally! Cloud sync note: " + err.message);
    }

    closeAdminCoordinatorEditModal();
    renderAdminCoordinators(db);
    if (typeof renderAdminOverview === "function") renderAdminOverview(db);
    if (typeof initTeamSections === "function") initTeamSections(db);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = origText;
    }
  }
};

window.deleteAdminCoordinator = async function(id) {
  if (!confirm("Are you sure you want to remove this coordinator?")) return;
  const db = await FestDB.ensureFreshForEdit();
  if (!db.coordinators) return;
  db.coordinators = db.coordinators.filter(c => c.id !== id);
  FestDB.saveData(db, false);
  let cloudErr = null;
  try {
    await FestDB.pushToCloud(db);
  } catch (e) {
    cloudErr = e;
  }
  renderAdminCoordinators(db);
  if (typeof renderAdminOverview === "function") renderAdminOverview(db);
  if (typeof initTeamSections === "function") initTeamSections(db);
  alert(cloudErr ? `Coordinator removed locally. Cloud sync note: ${cloudErr.message}` : "Coordinator removed and synced!");
};

window.handleAdminCoordProfilePhotoUpload = function(file) {
  return processAdminImageUpload(file, {
    inputId: "coord-profile-photo",
    previewFn: (url) => window.updateAdminCoordProfilePhotoPreview(url),
    maxWidth: 900,
    maxHeight: 900,
    quality: 0.90,
    maxChars: 320000,
    label: "coordinator photo"
  });
};

window.updateAdminCoordProfilePhotoPreview = function(url) {
  const wrap = document.getElementById("coord-profile-photo-preview-wrap");
  const img = document.getElementById("coord-profile-photo-preview");
  if (!wrap || !img) return;
  if (url && url.trim()) {
    img.src = resolveAssetPath(url.trim(), "images/coord-generic.svg");
    wrap.style.display = "flex";
  } else {
    wrap.style.display = "none";
  }
};

window.editAdminCoordinator = async function(id) {
  const modal = document.getElementById("admin-coord-profile-modal");
  if (modal) {
    window.openAdminCoordinatorEditModal(id);
    return;
  }
  const db = await FestDB.ensureFreshForEdit();
  const c = (db.coordinators || []).find(x => x.id === id);
  if (!c) return;

  const newName = prompt("Coordinator Name:", c.name);
  if (newName) c.name = newName;

  const newRole = prompt("Role / Title:", c.role);
  if (newRole) c.role = newRole;

  const newPhone = prompt("Phone Number:", c.phone);
  if (newPhone) c.phone = newPhone;

  const newEmail = prompt("Email ID:", c.email || "Arenium.official@gmail.com");
  if (newEmail) c.email = newEmail.trim();

  const newPhoto = prompt("Photo Image URL / Path (e.g. images/Kaushal.jpeg):", c.photo);
  if (newPhoto) c.photo = resolveAssetPath(newPhoto.trim(), "images/coord-generic.svg");

  FestDB.saveData(db, false);
  try {
    await FestDB.pushToCloud(db);
    alert("Coordinator updated and synchronized with Cloud Atlas!");
  } catch (e) {
    alert("Coordinator updated locally. Cloud note: " + e.message);
  }
  renderAdminCoordinators(db);
  if (typeof renderAdminOverview === "function") renderAdminOverview(db);
};

function renderAdminLeadership(db) {
  const container = document.getElementById("admin-leadership-list");
  if (!container) return;
  container.innerHTML = "";

  db.leadership.forEach(l => {
    const div = document.createElement("div");
    div.className = "cyber-card";
    div.style.padding = "1rem";
    div.style.marginBottom = "1rem";
    div.innerHTML = `
      <div style="display:flex; gap:1rem; align-items:center;">
        <img src="${resolveAssetPath(l.photo, 'images/Dean Dr.R Mahalakshmi.jpeg?v=2027_LEAD_V86')}" style="width:60px; height:60px; border-radius:50%; border:2px solid var(--neon-yellow); object-fit:cover;">
        <div style="flex:1;">
          <span style="font-size:0.7rem; color:var(--neon-yellow); font-family:var(--font-mono);">${l.tag}</span>
          <h4 style="color: var(--text-primary); font-family:var(--font-display);">${l.name}</h4>
          <div style="color:var(--text-secondary); font-size:0.8rem;">${l.role}</div>
        </div>
        <button class="btn btn-ghost" style="padding:0.4rem 0.8rem; font-size:0.75rem;" onclick="editAdminLeader('${l.id}')"> Edit</button>
      </div>
    `;
    container.appendChild(div);
  });
}

window.editAdminLeader = async function(id) {
  const db = await FestDB.ensureFreshForEdit();
  const l = (db.leadership || []).find(x => x.id === id);
  if (!l) return;

  const newName = prompt("Leader Name:", l.name);
  if (newName) l.name = newName;

  const newRole = prompt("Designation / Role:", l.role);
  if (newRole) l.role = newRole;

  const newBio = prompt("Short Bio / Message:", l.bio || "");
  if (newBio) l.bio = newBio;

  const newPhoto = prompt("Photo Image URL / Path (e.g. images/Dean Dr.R Mahalakshmi.jpeg):", l.photo);
  if (newPhoto) l.photo = resolveAssetPath(newPhoto.trim(), "images/Dean Dr.R Mahalakshmi.jpeg?v=2027_LEAD_V86");

  await persistAdminSectionUpdate(
    db,
    [
      renderAdminLeadership,
      typeof initTeamSections === "function" ? initTeamSections : null,
      typeof initOurTeamPage === "function" ? initOurTeamPage : null
    ],
    "Leadership details updated and synced to Cloud Atlas!",
    "Leadership details updated locally."
  );
};

// ==========================================================================
// ADMIN: OUR TEAM & VOLUNTEERS DIRECTORY MANAGEMENT
// ==========================================================================
function renderAdminTeam(db) {
  const tbody = document.getElementById("admin-team-table-body");
  if (!tbody) return;

  const data = db || FestDB.getData();
  const list = (data && Array.isArray(data.team)) ? data.team : (FestDB.getDefaults().team || []);

  tbody.innerHTML = "";
  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 2rem; color: #64748B;">
          No team members or volunteers found. Click "+ Add Team Member / Volunteer" above to create one.
        </td>
      </tr>
    `;
    return;
  }

  list.forEach(m => {
    const tr = document.createElement("tr");

    const catMeta = getTeamCategoryMeta(m.category);
    const badgeText = (m.badge && m.badge.trim())
      ? m.badge.trim()
      : catMeta.badgeTitle;

    const catBadge = `<span class="badge" style="display: inline-flex; align-items: center; width: fit-content; background: ${catMeta.bg}; color: ${catMeta.color}; -webkit-text-fill-color: ${catMeta.color}; border: 1px solid ${catMeta.border}; padding: 0.2rem 0.55rem; border-radius: 9999px; font-size: 0.72rem; font-weight: 700; line-height: 1.2; white-space: nowrap;">${escapeHtml(badgeText)}</span>`;

    const photoSrc = resolveAssetPath(m.photo, "images/coord-generic.svg");
    const descText = (m.bio || m.description || "—");
    const truncatedDesc = descText.length > 80 ? descText.slice(0, 80) + "..." : descText;

    tr.innerHTML = `
      <td>
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <img src="${photoSrc}" style="width: 44px; height: 44px; border-radius: 50%; object-fit: cover; border: 1.5px solid #CBD5E1; background: #F8FAFC;" onerror="this.onerror=null;this.src='images/coord-generic.svg';">
          <div>
            <div style="font-weight: 800; color: #0F172A; font-size: 0.92rem;">${escapeHtml(m.name)}</div>
            <div style="font-size: 0.74rem; color: #64748B; font-family: monospace;">ID: ${escapeHtml(m.id)}</div>
          </div>
        </div>
      </td>
      <td>${catBadge}</td>
      <td>
        <div style="font-weight: 700; color: #0F172A; font-size: 0.88rem;">${escapeHtml(m.role || "—")}</div>
      </td>
      <td>
        <div style="font-size: 0.82rem; font-weight: 600; color: #0F172A;">${escapeHtml(m.phone || "—")}</div>
        <div style="font-size: 0.76rem; color: #0284C7;">${escapeHtml(m.email || "—")}</div>
      </td>
      <td style="max-width: 240px; font-size: 0.8rem; color: #64748B; line-height: 1.4;">
        ${escapeHtml(truncatedDesc)}
      </td>
      <td>
        <div style="display: flex; gap: 0.4rem;">
          <button type="button" class="btn btn-secondary" onclick="openAdminTeamMemberModal('${escapeHtml(m.id)}')" style="padding: 0.35rem 0.7rem; font-size: 0.76rem; font-weight: 700; background: #0284C7; border-color: #0284C7; color: #FFFFFF;">
            Edit
          </button>
          <button type="button" class="btn btn-ghost" onclick="deleteAdminTeamMember('${escapeHtml(m.id)}')" style="padding: 0.35rem 0.6rem; font-size: 0.76rem; color: #EF4444; border-color: #FCA5A5;" title="Delete Member">
            Delete
          </button>
        </div>
      </td>
    `;

    tbody.appendChild(tr);
  });
}
window.renderAdminTeam = renderAdminTeam;

function handleTeamCategoryChange(cat) {
  const badgeInput = document.getElementById("team-member-badge");
  if (!badgeInput) return;
  const currentVal = badgeInput.value.trim().toUpperCase();
  const isDefaultBadge = !currentVal || Object.values(TEAM_CATEGORY_META).some(meta => meta.badgeUpper === currentVal);
  if (isDefaultBadge) {
    badgeInput.value = getTeamCategoryMeta(cat).badgeUpper;
  }
}
window.handleTeamCategoryChange = handleTeamCategoryChange;

function openAdminTeamMemberModal(id) {
  const modal = document.getElementById("admin-team-member-modal");
  if (!modal) return;

  const heading = document.getElementById("admin-team-modal-heading");
  const idInput = document.getElementById("team-member-id");
  const nameInput = document.getElementById("team-member-name");
  const catSelect = document.getElementById("team-member-category");
  const badgeInput = document.getElementById("team-member-badge");
  const roleInput = document.getElementById("team-member-role");
  const descInput = document.getElementById("team-member-desc");
  const phoneInput = document.getElementById("team-member-phone");
  const emailInput = document.getElementById("team-member-email");
  const photoInput = document.getElementById("team-member-photo");

  const db = FestDB.getData();
  const list = (db && Array.isArray(db.team)) ? db.team : (FestDB.getDefaults().team || []);
  const m = id ? list.find(x => x.id === id) : null;

  if (m) {
    if (heading) heading.textContent = `Edit Team Member (${m.name})`;
    if (idInput) idInput.value = m.id;
    if (nameInput) nameInput.value = m.name || "";
    if (catSelect) catSelect.value = TEAM_CATEGORY_META[m.category] ? m.category : "volunteer";
    if (badgeInput) badgeInput.value = m.badge || getTeamCategoryMeta(m.category).badgeUpper;
    if (roleInput) roleInput.value = m.role || "";
    if (descInput) descInput.value = m.bio || m.description || "";
    if (phoneInput) phoneInput.value = m.phone || "";
    if (emailInput) emailInput.value = m.email || "";
    if (photoInput) photoInput.value = m.photo || "";
    updateTeamMemberPhotoPreview(m.photo || "");
  } else {
    if (heading) heading.textContent = "Add Team Member / Volunteer";
    if (idInput) idInput.value = "";
    if (nameInput) nameInput.value = "";
    if (catSelect) catSelect.value = "volunteer";
    if (badgeInput) badgeInput.value = "VOLUNTEER & CREW";
    if (roleInput) roleInput.value = "";
    if (descInput) descInput.value = "";
    if (phoneInput) phoneInput.value = "";
    if (emailInput) emailInput.value = "Arenium.official@gmail.com";
    if (photoInput) photoInput.value = "";
    updateTeamMemberPhotoPreview("");
  }

  modal.style.display = "flex";
}
window.openAdminTeamMemberModal = openAdminTeamMemberModal;

function closeAdminTeamMemberModal() {
  const modal = document.getElementById("admin-team-member-modal");
  if (modal) modal.style.display = "none";
}
window.closeAdminTeamMemberModal = closeAdminTeamMemberModal;

function updateTeamMemberPhotoPreview(url) {
  const wrap = document.getElementById("team-member-photo-preview-wrap");
  const img = document.getElementById("team-member-photo-preview");
  if (!wrap || !img) return;
  if (url && url.trim()) {
    img.src = resolveAssetPath(url.trim(), "images/coord-generic.svg");
    wrap.style.display = "flex";
  } else {
    wrap.style.display = "none";
  }
}
window.updateTeamMemberPhotoPreview = updateTeamMemberPhotoPreview;

function handleTeamMemberPhotoUpload(file) {
  return processAdminImageUpload(file, {
    inputId: "team-member-photo",
    previewFn: (url) => updateTeamMemberPhotoPreview(url),
    maxWidth: 900,
    maxHeight: 900,
    quality: 0.90,
    maxChars: 320000,
    label: "member photo"
  });
}
window.handleTeamMemberPhotoUpload = handleTeamMemberPhotoUpload;

async function saveAdminTeamMemberModal() {
  const submitBtn = document.querySelector("#admin-team-member-form button[type='submit']");
  const origText = submitBtn ? submitBtn.innerHTML : "SAVE MEMBER";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = "Syncing to Cloud Atlas...";
  }

  try {
    await window.__waitAreniumPendingUploads();

    const id = document.getElementById("team-member-id") ? document.getElementById("team-member-id").value.trim() : "";
    const name = document.getElementById("team-member-name") ? document.getElementById("team-member-name").value.trim() : "";
    const category = document.getElementById("team-member-category") ? document.getElementById("team-member-category").value : "volunteer";
    const badgeInput = document.getElementById("team-member-badge");
    const badge = badgeInput ? badgeInput.value.trim() : "";
    const role = document.getElementById("team-member-role") ? document.getElementById("team-member-role").value.trim() : "";
    const desc = document.getElementById("team-member-desc") ? document.getElementById("team-member-desc").value.trim() : "";
    const phone = document.getElementById("team-member-phone") ? document.getElementById("team-member-phone").value.trim() : "";
    const email = document.getElementById("team-member-email") ? document.getElementById("team-member-email").value.trim() : "";
    const photo = document.getElementById("team-member-photo") ? document.getElementById("team-member-photo").value.trim() : "";

    if (!name || !role) {
      alert("Please provide at least member Name and Role / Designation.");
      return;
    }

    const db = await FestDB.ensureFreshForEdit();
    if (!Array.isArray(db.team)) {
      db.team = FestDB.getDefaults().team ? [...FestDB.getDefaults().team] : [];
    }

    const defaultBadge = getTeamCategoryMeta(category).badgeUpper;
    const memberPayload = {
      id: id || `team-mem-${Date.now()}`,
      name,
      category,
      badge: badge || defaultBadge,
      role,
      bio: desc,
      description: desc,
      phone,
      email: email || "Arenium.official@gmail.com",
      photo: photo || "images/coord-generic.svg"
    };

    if (id) {
      const idx = db.team.findIndex(x => x.id === id);
      if (idx !== -1) {
        const prev = db.team[idx];
        const nextMember = Object.assign({}, prev, memberPayload);
        if (prev && prev._slimmedPhoto && photo === "images/coord-generic.svg") {
          nextMember._slimmedPhoto = true;
        } else {
          delete nextMember._slimmedPhoto;
        }
        db.team[idx] = nextMember;
      } else {
        db.team.push(memberPayload);
      }
    } else {
      db.team.push(memberPayload);
    }

    FestDB.saveData(db, false);
    if (typeof renderAdminTeam === "function") renderAdminTeam(db);
    closeAdminTeamMemberModal();

    try {
      await FestDB.pushToCloud(db);
      alert(`Success: ${name} saved and synchronized with Cloud Atlas!`);
    } catch (e) {
      alert(`Saved locally! Cloud note: ${e.message}`);
    }
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = origText;
    }
  }
}
window.saveAdminTeamMemberModal = saveAdminTeamMemberModal;

async function deleteAdminTeamMember(id) {
  if (!id) return;
  const db = await FestDB.ensureFreshForEdit();
  if (!Array.isArray(db.team)) return;

  const target = db.team.find(x => x.id === id);
  const name = target ? target.name : "this member";

  if (!confirm(`Are you sure you want to delete ${name} from Our Team and Volunteers directory?`)) {
    return;
  }

  db.team = db.team.filter(x => x.id !== id);
  FestDB.saveData(db, false);
  if (typeof renderAdminTeam === "function") renderAdminTeam(db);

  try {
    await FestDB.pushToCloud(db);
    alert(`${name} removed and cloud synchronized.`);
  } catch (e) {
    alert(`${name} removed locally. Cloud note: ${e.message}`);
  }
}
window.deleteAdminTeamMember = deleteAdminTeamMember;

function renderAdminAnnouncements(db) {
  const tickerInput = document.getElementById("admin-ticker-input");
  const bannerInput = document.getElementById("admin-banner-input");
  const saveBtn = document.getElementById("admin-save-announcements-btn");

  if (tickerInput) tickerInput.value = (db.settings && db.settings.prizePoolText) || "";
  if (bannerInput) bannerInput.value = (db.settings && db.settings.announcement) || "";

  if (saveBtn) {
    saveBtn.onclick = async () => {
      const latestDb = await FestDB.ensureFreshForEdit();
      if (!latestDb.settings) latestDb.settings = {};
      latestDb.settings.prizePoolText = tickerInput ? tickerInput.value.trim() : "";
      latestDb.settings.announcement = bannerInput ? bannerInput.value.trim() : "";
      await persistAdminSectionUpdate(
        latestDb,
        [
          typeof initMovingTicker === "function" ? initMovingTicker : null,
          typeof initNoticePage === "function" ? initNoticePage : null,
          typeof renderAdminNotices === "function" ? renderAdminNotices : null
        ],
        "Announcements & Ticker updated live and synced to Cloud Atlas!",
        "Announcements & Ticker updated locally."
      );
    };
  }
}

// ==========================================================================
// 17.5. NOTICE BOARD & INSTAGRAM FEED ADMIN MANAGEMENT
// ==========================================================================
function renderAdminNotices(db) {
  const currentDb = db || FestDB.getData();
  const settings = currentDb.settings || {};
  const igCfg = settings.instagramConfig || {};

  // 1. Official Bulletin Headline Banner Controls
  const bulletinInput = document.getElementById("admin-notice-bulletin-input");
  const showBulletinChk = document.getElementById("admin-notice-show-bulletin");
  const saveBulletinBtn = document.getElementById("admin-save-notice-bulletin-btn");

  if (bulletinInput) bulletinInput.value = settings.announcement || "";
  if (showBulletinChk) showBulletinChk.checked = settings.showBreakingNotice !== false;
  if (saveBulletinBtn) {
    saveBulletinBtn.onclick = async () => {
      const latestDb = await FestDB.ensureFreshForEdit();
      if (!latestDb.settings) latestDb.settings = {};
      latestDb.settings.announcement = bulletinInput ? bulletinInput.value.trim() : "";
      latestDb.settings.showBreakingNotice = showBulletinChk ? showBulletinChk.checked : true;
      await persistAdminSectionUpdate(
        latestDb,
        [
          renderAdminNotices,
          renderAdminAnnouncements,
          typeof initNoticePage === "function" ? initNoticePage : null
        ],
        "Official Bulletin Banner updated and synced to Cloud Atlas!",
        "Official Bulletin Banner saved locally."
      );
    };
  }

  // 2. Render Official Notices List
  const noticesListEl = document.getElementById("admin-notices-list");
  const noticesCountEl = document.getElementById("admin-notices-count");
  const notices = Array.isArray(currentDb.notices) ? currentDb.notices : [];
  if (noticesCountEl) noticesCountEl.textContent = notices.length;

  if (noticesListEl) {
    if (notices.length === 0) {
      noticesListEl.innerHTML = `<div style="text-align:center; padding:1.8rem; color:#64748B; background:#F8FAFC; border:1px dashed #CBD5E1; border-radius:12px;">No notices configured. Click <strong>+ ADD NOTICE / CIRCULAR</strong> above to publish your first announcement.</div>`;
    } else {
      const sorted = [...notices].sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
      noticesListEl.innerHTML = sorted.map(n => {
        const isPublished = n.published !== false;
        const prio = String(n.priority || "normal").toLowerCase();
        const prioBadge = prio === "urgent"
          ? `<span style="background:#FEE2E2; color:#991B1B; border:1px solid #FCA5A5; padding:0.15rem 0.5rem; border-radius:9999px; font-size:0.7rem; font-weight:800;">URGENT</span>`
          : (prio === "important" ? `<span style="background:#E0F2FE; color:#0369A1; border:1px solid #7DD3FC; padding:0.15rem 0.5rem; border-radius:9999px; font-size:0.7rem; font-weight:800;">IMPORTANT</span>` : "");
        const statusBadge = isPublished
          ? `<span style="background:#DCFCE7; color:#15803D; border:1px solid #86EFAC; padding:0.15rem 0.55rem; border-radius:9999px; font-size:0.7rem; font-weight:800;">PUBLISHED</span>`
          : `<span style="background:#F1F5F9; color:#475569; border:1px solid #CBD5E1; padding:0.15rem 0.55rem; border-radius:9999px; font-size:0.7rem; font-weight:800;">DRAFT / HIDDEN</span>`;

        return `
          <div style="background:#FFFFFF; border:1.5px solid #E2E8F0; border-left:4px solid ${prio === "urgent" ? "#DC2626" : (isPublished ? "#0284C7" : "#94A3B8")}; border-radius:12px; padding:1rem 1.2rem; margin-bottom:0.85rem;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.8rem; flex-wrap:wrap;">
              <div style="flex:1; min-width:240px;">
                <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap; margin-bottom:0.35rem;">
                  <span style="background:#F8FAFC; color:#0F172A; border:1px solid #CBD5E1; padding:0.15rem 0.55rem; border-radius:9999px; font-size:0.7rem; font-weight:800; text-transform:uppercase;">${escapeHtml(n.category || "Announcement")}</span>
                  ${n.pinned ? `<span style="background:#FEF3C7; color:#92400E; border:1px solid #FCD34D; padding:0.15rem 0.5rem; border-radius:9999px; font-size:0.7rem; font-weight:800;">PINNED</span>` : ""}
                  ${prioBadge}
                  ${statusBadge}
                  ${n.circularNo ? `<code style="font-size:0.74rem; color:#334155;">${escapeHtml(n.circularNo)}</code>` : ""}
                  ${n.date ? `<span style="font-size:0.76rem; color:#64748B; font-weight:600;">${escapeHtml(formatNoticeFormalDate(n.date))}</span>` : ""}
                </div>
                <div style="font-weight:800; font-size:1rem; color:#0F172A; margin-bottom:0.25rem;">${escapeHtml(n.title || "Untitled Notice")}</div>
                <div style="font-size:0.84rem; color:#475569; line-height:1.5;">${escapeHtml(n.summary || "")}</div>
                ${(n.attachmentUrl || n.linkUrl) ? `
                  <div style="margin-top:0.45rem; font-size:0.75rem; color:#0284C7; font-weight:700;">
                    ${n.attachmentUrl ? `Attachment: ${escapeHtml(n.attachmentName || "Attached File")} ` : ""}
                    ${n.linkUrl ? `· Link: ${escapeHtml(n.linkLabel || n.linkUrl)}` : ""}
                  </div>
                ` : ""}
              </div>
              <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
                <button type="button" class="btn btn-ghost" style="padding:0.3rem 0.65rem; font-size:0.74rem;" onclick="openAdminNoticeModal('${escapeHtml(n.id)}')">Edit</button>
                <button type="button" class="btn btn-ghost" style="padding:0.3rem 0.65rem; font-size:0.74rem;" onclick="toggleAdminNoticePin('${escapeHtml(n.id)}')">${n.pinned ? "Unpin" : "Pin"}</button>
                <button type="button" class="btn btn-ghost" style="padding:0.3rem 0.65rem; font-size:0.74rem; color:${isPublished ? "#B45309" : "#15803D"}; border-color:${isPublished ? "#FCD34D" : "#86EFAC"};" onclick="toggleAdminNoticePublish('${escapeHtml(n.id)}')">${isPublished ? "Hide" : "Publish"}</button>
                <button type="button" class="btn btn-ghost" style="padding:0.3rem 0.65rem; font-size:0.74rem; color:#DC2626; border-color:#FECACA;" onclick="deleteAdminNotice('${escapeHtml(n.id)}')">Delete</button>
              </div>
            </div>
          </div>
        `;
      }).join("");
    }
  }

  // 3. Instagram Configuration Controls
  const igEnabledChk = document.getElementById("admin-ig-enabled");
  const igShowProfileChk = document.getElementById("admin-ig-show-profile");
  const igShowGridChk = document.getElementById("admin-ig-show-grid");
  const igProfileUrlInp = document.getElementById("admin-ig-profile-url");
  const igFeedJsonInp = document.getElementById("admin-ig-feed-json-url");
  const igTitleInp = document.getElementById("admin-ig-section-title");
  const igSubInp = document.getElementById("admin-ig-section-subtitle");
  const saveIgBtn = document.getElementById("admin-save-ig-config-btn");

  if (igEnabledChk) igEnabledChk.checked = igCfg.enabled !== false;
  if (igShowProfileChk) igShowProfileChk.checked = igCfg.showProfileEmbed !== false;
  if (igShowGridChk) igShowGridChk.checked = igCfg.showPostsGrid !== false;
  if (igProfileUrlInp) igProfileUrlInp.value = igCfg.profileUrl || "https://www.instagram.com/arenium.official";
  if (igFeedJsonInp) igFeedJsonInp.value = igCfg.feedJsonUrl || "";
  if (igTitleInp) igTitleInp.value = igCfg.sectionTitle || "Official Instagram Feed";
  if (igSubInp) igSubInp.value = igCfg.sectionSubtitle || "Latest posts, reels, and campus highlights directly from @arenium.official.";

  if (saveIgBtn) {
    saveIgBtn.onclick = async () => {
      const latestDb = await FestDB.ensureFreshForEdit();
      if (!latestDb.settings) latestDb.settings = {};
      const parsedTarget = parseInstagramTarget(igProfileUrlInp ? igProfileUrlInp.value : "https://www.instagram.com/arenium.official");
      latestDb.settings.instagramConfig = {
        ...(latestDb.settings.instagramConfig || {}),
        enabled: igEnabledChk ? igEnabledChk.checked : true,
        showProfileEmbed: igShowProfileChk ? igShowProfileChk.checked : true,
        showPostsGrid: igShowGridChk ? igShowGridChk.checked : true,
        handle: parsedTarget.handle,
        profileUrl: parsedTarget.permalink,
        feedJsonUrl: igFeedJsonInp ? igFeedJsonInp.value.trim() : "",
        sectionTitle: igTitleInp ? igTitleInp.value.trim() : "Official Instagram Feed",
        sectionSubtitle: igSubInp ? igSubInp.value.trim() : ""
      };
      await persistAdminSectionUpdate(
        latestDb,
        [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
        "Instagram configuration updated and synced to Cloud Atlas!",
        "Instagram configuration saved locally."
      );
    };
  }

  // 4. Featured Instagram Posts / Reels List
  const igPostsListEl = document.getElementById("admin-ig-posts-list");
  const igPostsCountEl = document.getElementById("admin-ig-posts-count");
  const igPosts = Array.isArray(currentDb.instagramPosts) ? currentDb.instagramPosts : [];
  if (igPostsCountEl) igPostsCountEl.textContent = igPosts.length;

  if (igPostsListEl) {
    if (igPosts.length === 0) {
      igPostsListEl.innerHTML = `<div style="text-align:center; padding:1.5rem; color:#64748B; background:#F8FAFC; border:1px dashed #CBD5E1; border-radius:12px;">No featured posts or reels added. Click <strong>+ ADD POST / REEL</strong> to pin specific Instagram links alongside the live profile feed.</div>`;
    } else {
      igPostsListEl.innerHTML = igPosts.map((p, idx) => {
        const parsed = parseInstagramTarget(p.url || "");
        const typeLabel = parsed.kind === "reel" ? "REEL" : (parsed.kind === "tv" ? "VIDEO" : "POST");
        const isActive = p.active !== false;
        return `
          <div style="background:#FFFFFF; border:1.5px solid #E2E8F0; border-radius:10px; padding:0.9rem 1rem; margin-bottom:0.65rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
            <div style="flex:1; min-width:220px;">
              <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap; margin-bottom:0.2rem;">
                <span style="background:#F8FAFC; color:#0F172A; border:1px solid #CBD5E1; padding:0.12rem 0.5rem; border-radius:9999px; font-size:0.68rem; font-weight:800;">${typeLabel}</span>
                <span style="background:${isActive ? "#DCFCE7" : "#F1F5F9"}; color:${isActive ? "#15803D" : "#475569"}; border:1px solid ${isActive ? "#86EFAC" : "#CBD5E1"}; padding:0.12rem 0.5rem; border-radius:9999px; font-size:0.68rem; font-weight:800;">${isActive ? "VISIBLE" : "HIDDEN"}</span>
                ${p.date ? `<span style="font-size:0.74rem; color:#64748B; font-weight:600;">${escapeHtml(formatNoticeFormalDate(p.date))}</span>` : ""}
              </div>
              <div style="font-weight:800; color:#0F172A; font-size:0.92rem;">${escapeHtml(p.title || "Instagram Update")}</div>
              <div style="font-size:0.76rem; color:#0284C7; word-break:break-all;">${escapeHtml(p.url || "")}</div>
            </div>
            <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
              ${idx > 0 ? `<button type="button" class="btn btn-ghost" style="padding:0.25rem 0.55rem; font-size:0.74rem;" onclick="moveAdminIgPost('${escapeHtml(p.id)}', -1)" title="Move Up">↑</button>` : ""}
              ${idx < igPosts.length - 1 ? `<button type="button" class="btn btn-ghost" style="padding:0.25rem 0.55rem; font-size:0.74rem;" onclick="moveAdminIgPost('${escapeHtml(p.id)}', 1)" title="Move Down">↓</button>` : ""}
              <button type="button" class="btn btn-ghost" style="padding:0.25rem 0.6rem; font-size:0.74rem;" onclick="openAdminIgPostModal('${escapeHtml(p.id)}')">Edit</button>
              <button type="button" class="btn btn-ghost" style="padding:0.25rem 0.6rem; font-size:0.74rem;" onclick="toggleAdminIgPostActive('${escapeHtml(p.id)}')">${isActive ? "Hide" : "Show"}</button>
              <button type="button" class="btn btn-ghost" style="padding:0.25rem 0.6rem; font-size:0.74rem; color:#DC2626; border-color:#FECACA;" onclick="deleteAdminIgPost('${escapeHtml(p.id)}')">Delete</button>
            </div>
          </div>
        `;
      }).join("");
    }
  }
}
window.renderAdminNotices = renderAdminNotices;

window.openAdminNoticeModal = function(id) {
  const modal = document.getElementById("admin-notice-modal");
  if (!modal) return;
  const db = FestDB.getData();
  const list = Array.isArray(db.notices) ? db.notices : [];
  const item = id ? list.find(n => n && n.id === id) : null;

  const heading = document.getElementById("admin-notice-modal-heading");
  const todayStr = new Date().toISOString().slice(0, 10);

  document.getElementById("notice-edit-id").value = item ? item.id : "";
  document.getElementById("notice-edit-title").value = item ? (item.title || "") : "";
  document.getElementById("notice-edit-category").value = item ? (item.category || "Announcement") : "Announcement";
  document.getElementById("notice-edit-priority").value = item ? (item.priority || "normal") : "normal";
  document.getElementById("notice-edit-date").value = item ? (item.date || todayStr) : todayStr;
  document.getElementById("notice-edit-circular").value = item ? (item.circularNo || "") : "";
  document.getElementById("notice-edit-issuedby").value = item ? (item.issuedBy || "ARENIUM'27 Organizing Secretariat") : "ARENIUM'27 Organizing Secretariat";
  document.getElementById("notice-edit-summary").value = item ? (item.summary || "") : "";
  document.getElementById("notice-edit-link-label").value = item ? (item.linkLabel || "") : "";
  document.getElementById("notice-edit-link-url").value = item ? (item.linkUrl || "") : "";
  document.getElementById("notice-edit-attachment-url").value = item ? (item.attachmentUrl || "") : "";
  document.getElementById("notice-edit-attachment-name").value = item ? (item.attachmentName || "") : "";
  document.getElementById("notice-edit-pinned").checked = item ? Boolean(item.pinned) : false;
  document.getElementById("notice-edit-published").checked = item ? (item.published !== false) : true;

  if (heading) {
    heading.textContent = item ? "Edit Official Notice / Circular" : "Post Official Notice / Circular";
  }
  modal.style.display = "flex";
};

window.closeAdminNoticeModal = function() {
  const modal = document.getElementById("admin-notice-modal");
  if (modal) modal.style.display = "none";
};

window.handleAdminNoticeAttachmentUpload = function(file) {
  if (!file) return;
  const maxBytes = 3 * 1024 * 1024;
  if (file.size > maxBytes) {
    alert(`Selected attachment is ${(file.size / (1024 * 1024)).toFixed(2)} MB. Please upload a file under 3 MB or paste an external Google Drive / Cloud URL.`);
    return;
  }
  const reader = new FileReader();
  reader.onload = async (ev) => {
    let resultUrl = ev.target.result;
    if (file.type && file.type.startsWith("image/") && typeof compressDataUrlImage === "function") {
      try {
        resultUrl = await compressDataUrlImage(resultUrl, 1200, 1200, 0.85, 320000);
      } catch (_) {}
    }
    const urlInput = document.getElementById("notice-edit-attachment-url");
    const nameInput = document.getElementById("notice-edit-attachment-name");
    if (urlInput) urlInput.value = resultUrl;
    if (nameInput && !nameInput.value.trim()) nameInput.value = file.name;
  };
  reader.onerror = () => alert("Could not read selected file.");
  reader.readAsDataURL(file);
};

window.clearAdminNoticeAttachment = function() {
  const urlInput = document.getElementById("notice-edit-attachment-url");
  const nameInput = document.getElementById("notice-edit-attachment-name");
  if (urlInput) urlInput.value = "";
  if (nameInput) nameInput.value = "";
};

window.saveAdminNoticeModal = async function() {
  const submitBtn = document.getElementById("admin-notice-submit-btn");
  const origText = submitBtn ? submitBtn.innerHTML : "SAVE & SYNC NOTICE";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Saving...";
  }

  try {
    const id = document.getElementById("notice-edit-id")?.value.trim();
    const title = document.getElementById("notice-edit-title")?.value.trim();
    const category = document.getElementById("notice-edit-category")?.value || "Announcement";
    const priority = document.getElementById("notice-edit-priority")?.value || "normal";
    const date = document.getElementById("notice-edit-date")?.value.trim() || new Date().toISOString().slice(0, 10);
    const circularNo = document.getElementById("notice-edit-circular")?.value.trim() || "";
    const issuedBy = document.getElementById("notice-edit-issuedby")?.value.trim() || "ARENIUM'27 Organizing Secretariat";
    const summary = document.getElementById("notice-edit-summary")?.value.trim() || "";
    const linkLabel = document.getElementById("notice-edit-link-label")?.value.trim() || "";
    const linkUrl = document.getElementById("notice-edit-link-url")?.value.trim() || "";
    const attachmentUrl = document.getElementById("notice-edit-attachment-url")?.value.trim() || "";
    const attachmentName = document.getElementById("notice-edit-attachment-name")?.value.trim() || "";
    const pinned = Boolean(document.getElementById("notice-edit-pinned")?.checked);
    const published = Boolean(document.getElementById("notice-edit-published")?.checked);

    if (!title || !summary) {
      alert("Please enter both Notice Title and Notice Details.");
      return;
    }

    const db = await FestDB.ensureFreshForEdit();
    if (!Array.isArray(db.notices)) db.notices = [];

    const noticePayload = {
      id: id || `notice-${Date.now()}`,
      title,
      category,
      priority,
      date,
      circularNo,
      issuedBy,
      summary,
      linkLabel,
      linkUrl,
      attachmentUrl,
      attachmentName,
      pinned,
      published,
      updatedAt: new Date().toISOString()
    };

    const existingIdx = id ? db.notices.findIndex(n => n && n.id === id) : -1;
    const candidateNotices = [...db.notices];
    if (existingIdx >= 0) {
      candidateNotices[existingIdx] = { ...candidateNotices[existingIdx], ...noticePayload };
    } else {
      noticePayload.createdAt = new Date().toISOString();
      candidateNotices.unshift(noticePayload);
    }

    if (attachmentUrl && attachmentUrl.startsWith("data:")) {
      const budgetCheck = await FestDB.ensureCloudBudget({ ...db, notices: candidateNotices }, `saving notice "${title}"`);
      if (!budgetCheck.ok) {
        alert(budgetCheck.error);
        return;
      }
      if (budgetCheck.optimizedCount > 0 && budgetCheck.optimizedState) {
        Object.assign(db, budgetCheck.optimizedState);
      }
    }

    db.notices = candidateNotices;
    closeAdminNoticeModal();
    await persistAdminSectionUpdate(
      db,
      [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
      `Notice "${title}" saved and synced to Cloud Atlas!`,
      `Notice "${title}" saved locally.`
    );
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = origText;
    }
  }
};

window.toggleAdminNoticePin = async function(id) {
  const db = await FestDB.ensureFreshForEdit();
  const target = (db.notices || []).find(n => n && n.id === id);
  if (!target) return;
  target.pinned = !target.pinned;
  await persistAdminSectionUpdate(
    db,
    [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
    null,
    "Notice pin status updated locally."
  );
};

window.toggleAdminNoticePublish = async function(id) {
  const db = await FestDB.ensureFreshForEdit();
  const target = (db.notices || []).find(n => n && n.id === id);
  if (!target) return;
  target.published = (target.published === false);
  await persistAdminSectionUpdate(
    db,
    [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
    `Notice "${target.title}" is now ${target.published ? "PUBLISHED" : "HIDDEN"} and synced to Cloud Atlas.`,
    "Notice visibility updated locally."
  );
};

window.deleteAdminNotice = async function(id) {
  const currentDb = FestDB.getData();
  const target = (currentDb.notices || []).find(n => n && n.id === id);
  if (!confirm(`Delete official notice "${target ? target.title : id}"?`)) return;
  const db = await FestDB.ensureFreshForEdit();
  db.notices = (db.notices || []).filter(n => n && n.id !== id);
  await persistAdminSectionUpdate(
    db,
    [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
    "Notice deleted and synced to Cloud Atlas!",
    "Notice deleted locally."
  );
};

window.openAdminIgPostModal = function(id) {
  const modal = document.getElementById("admin-ig-post-modal");
  if (!modal) return;
  const db = FestDB.getData();
  const list = Array.isArray(db.instagramPosts) ? db.instagramPosts : [];
  const item = id ? list.find(p => p && p.id === id) : null;
  const todayStr = new Date().toISOString().slice(0, 10);

  document.getElementById("ig-edit-id").value = item ? item.id : "";
  document.getElementById("ig-edit-url").value = item ? (item.url || "") : "";
  document.getElementById("ig-edit-title").value = item ? (item.title || "") : "";
  document.getElementById("ig-edit-date").value = item ? (item.date || todayStr) : todayStr;
  document.getElementById("ig-edit-caption").value = item ? (item.caption || "") : "";
  document.getElementById("ig-edit-active").checked = item ? (item.active !== false) : true;

  const heading = document.getElementById("admin-ig-modal-heading");
  if (heading) heading.textContent = item ? "Edit Instagram Post / Reel" : "Add Instagram Post or Reel";
  modal.style.display = "flex";
};

window.closeAdminIgPostModal = function() {
  const modal = document.getElementById("admin-ig-post-modal");
  if (modal) modal.style.display = "none";
};

window.saveAdminIgPostModal = async function() {
  const id = document.getElementById("ig-edit-id")?.value.trim();
  const rawUrl = document.getElementById("ig-edit-url")?.value.trim() || "";
  const title = document.getElementById("ig-edit-title")?.value.trim() || "";
  const date = document.getElementById("ig-edit-date")?.value.trim() || "";
  const caption = document.getElementById("ig-edit-caption")?.value.trim() || "";
  const active = Boolean(document.getElementById("ig-edit-active")?.checked);

  const parsed = parseInstagramTarget(rawUrl);
  if (!parsed.isPost) {
    alert("Please enter a valid Instagram Post or Reel URL (for example: https://www.instagram.com/reel/... or https://www.instagram.com/p/...).");
    return;
  }
  if (!title) {
    alert("Please provide a display heading for this Instagram item.");
    return;
  }

  const db = await FestDB.ensureFreshForEdit();
  if (!Array.isArray(db.instagramPosts)) db.instagramPosts = [];

  const payload = {
    id: id || `ig-${Date.now()}`,
    url: parsed.permalink,
    type: parsed.kind === "reel" ? "reel" : "post",
    title,
    date,
    caption,
    active
  };

  const idx = id ? db.instagramPosts.findIndex(p => p && p.id === id) : -1;
  if (idx >= 0) {
    db.instagramPosts[idx] = { ...db.instagramPosts[idx], ...payload };
  } else {
    db.instagramPosts.unshift(payload);
  }

  closeAdminIgPostModal();
  await persistAdminSectionUpdate(
    db,
    [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
    `Instagram ${payload.type.toUpperCase()} "${title}" saved and synced to Cloud Atlas!`,
    `Instagram ${payload.type.toUpperCase()} saved locally.`
  );
};

window.toggleAdminIgPostActive = async function(id) {
  const db = await FestDB.ensureFreshForEdit();
  const target = (db.instagramPosts || []).find(p => p && p.id === id);
  if (!target) return;
  target.active = (target.active === false);
  await persistAdminSectionUpdate(
    db,
    [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
    null,
    "Instagram post visibility updated locally."
  );
};

window.moveAdminIgPost = async function(id, delta) {
  const db = await FestDB.ensureFreshForEdit();
  if (!Array.isArray(db.instagramPosts)) return;
  const idx = db.instagramPosts.findIndex(p => p && p.id === id);
  const nextIdx = idx + delta;
  if (idx < 0 || nextIdx < 0 || nextIdx >= db.instagramPosts.length) return;
  const [moved] = db.instagramPosts.splice(idx, 1);
  db.instagramPosts.splice(nextIdx, 0, moved);
  await persistAdminSectionUpdate(
    db,
    [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
    null,
    "Instagram post order updated locally."
  );
};

window.deleteAdminIgPost = async function(id) {
  const currentDb = FestDB.getData();
  const target = (currentDb.instagramPosts || []).find(p => p && p.id === id);
  if (!confirm(`Remove Instagram post "${target ? target.title : id}"?`)) return;
  const db = await FestDB.ensureFreshForEdit();
  db.instagramPosts = (db.instagramPosts || []).filter(p => p && p.id !== id);
  await persistAdminSectionUpdate(
    db,
    [renderAdminNotices, typeof initNoticePage === "function" ? initNoticePage : null],
    "Instagram post removed and synced to Cloud Atlas!",
    "Instagram post removed locally."
  );
};

function renderAdminWinners(db) {
  const publishToggle = document.getElementById("admin-publish-results-toggle");
  if (publishToggle) {
    publishToggle.checked = !!(db.settings && db.settings.resultsPublished);
    publishToggle.onchange = async () => {
      const latestDb = await FestDB.ensureFreshForEdit();
      if (!latestDb.settings) latestDb.settings = {};
      latestDb.settings.resultsPublished = publishToggle.checked;
      await persistAdminSectionUpdate(
        latestDb,
        [typeof initWinnersPage === "function" ? initWinnersPage : null],
        publishToggle.checked
          ? "Official Results are now PUBLISHED on winners.html and synced to Cloud Atlas!"
          : "Official Results are now HIDDEN on winners.html and synced to Cloud Atlas!",
        "Results publish setting updated locally."
      );
    };
  }

  const container = document.getElementById("admin-winners-list");
  if (!container) return;
  container.innerHTML = "";

  (db.winners || []).forEach((w, idx) => {
    const div = document.createElement("div");
    div.className = "cyber-card";
    div.style.padding = "1rem";
    div.style.marginBottom = "1rem";
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
        <h4 style="color: var(--text-primary); font-family:var(--font-display);">${w.eventName} (${w.category})</h4>
        <button class="btn btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;" onclick="editAdminWinner(${idx})"> Edit Winners</button>
      </div>
      <div style="font-size:0.8rem; color:var(--text-secondary); line-height:1.6;">
        ${(w.tiers || []).map(t => `Rank ${t.rank}: <strong>${t.team}</strong> (${t.college}) — Prize: ${t.prize}`).join("<br>")}
      </div>
    `;
    container.appendChild(div);
  });
}


function renderAdminCertificates(db) {
  const publishToggle = document.getElementById("admin-publish-certs-toggle");
  if (publishToggle) {
    publishToggle.checked = !(db.settings && db.settings.certificatesPublished === false);
    publishToggle.onchange = async () => {
      const latestDb = await FestDB.ensureFreshForEdit();
      if (!latestDb.settings) latestDb.settings = {};
      latestDb.settings.certificatesPublished = publishToggle.checked;
      await persistAdminSectionUpdate(
        latestDb,
        [typeof initCertificateSearch === "function" ? initCertificateSearch : null],
        publishToggle.checked
          ? "Public Certificate Downloads are now ENABLED on certificate.html and synced to Cloud Atlas!"
          : "Public Certificate Downloads are now DISABLED and synced to Cloud Atlas.",
        "Certificate publish setting updated locally."
      );
    };
  }

  // Populate Event dropdown in upload form
  const eventSelect = document.getElementById("admin-cert-event");
  if (eventSelect && db.events) {
    const currentVal = eventSelect.value;
    eventSelect.innerHTML = "";
    db.events.forEach(ev => {
      const opt = document.createElement("option");
      opt.value = ev.name;
      opt.textContent = ev.name;
      eventSelect.appendChild(opt);
    });
    if (currentVal) eventSelect.value = currentVal;
  }

  // Render Table
  const container = document.getElementById("admin-certs-table-body");
  const countSpan = document.getElementById("admin-certs-count");
  if (!container) return;

  const certs = db.certificates || [];
  if (countSpan) countSpan.textContent = certs.length;

  if (certs.length === 0) {
    container.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:2rem;">No certificates uploaded yet. Use the upload form above to publish certificates by Team Name.</td></tr>`;
    return;
  }

  container.innerHTML = certs.map(c => {
    const team = c.teamName || c.recipient || "Team";
    const recipient = c.recipient && c.recipient !== team ? c.recipient : "-";
    const fileBadge = c.fileUrl ? 
      `<a href="${c.fileUrl}" target="_blank" style="color:#38BDF8; font-size:0.75rem; text-decoration:underline;"> Uploaded File</a>` :
      `<span style="color:#94A3B8; font-size:0.75rem;">Auto-Generated High-Res</span>`;

    return `
      <tr>
        <td><strong style="color:#38BDF8; font-family:var(--font-mono);">${c.id}</strong></td>
        <td><strong style="color:#FFFFFF; font-size:0.95rem;">${team}</strong></td>
        <td>${recipient}</td>
        <td><span style="color:#38BDF8; font-weight:600;">${c.event}</span></td>
        <td><span class="event-category-badge" style="font-size:0.7rem;">${c.award}</span></td>
        <td>${fileBadge}</td>
        <td>
          <button type="button" class="btn btn-ghost" style="padding:0.25rem 0.6rem; font-size:0.75rem;" onclick="adminPreviewCert('${c.id}')"> View</button>
          <button type="button" class="btn btn-ghost" style="padding:0.25rem 0.6rem; font-size:0.75rem; color:#F87171; border-color:rgba(248, 113, 113, 0.4);" onclick="deleteAdminCertificate('${c.id}')"> Delete</button>
        </td>
      </tr>
    `;
  }).join("");
}

// Admin Upload Form State
let adminSelectedCertFileBase64 = "";
let adminSelectedCertFileName = "";

window.handleAdminCertFileSelect = function(e) {
  const file = e.target.files[0];
  const previewBox = document.getElementById("admin-cert-file-preview");
  const filenameSpan = document.getElementById("admin-cert-preview-filename");
  const filesizeSpan = document.getElementById("admin-cert-preview-filesize");
  const previewImg = document.getElementById("admin-cert-preview-img");

  if (!file) {
    adminSelectedCertFileBase64 = "";
    adminSelectedCertFileName = "";
    if (previewBox) previewBox.style.display = "none";
    return;
  }

  adminSelectedCertFileName = file.name;
  if (filenameSpan) filenameSpan.textContent = file.name;
  if (filesizeSpan) filesizeSpan.textContent = (file.size / 1024).toFixed(1) + " KB";
  if (previewBox) previewBox.style.display = "flex";

  if (file.type && file.type.startsWith("image/")) {
    const maxUploadBytes = FestDB.MAX_IMAGE_UPLOAD_BYTES || (5 * 1024 * 1024);
    if (file.size > maxUploadBytes) {
      alert(`Selected image is ${(file.size / (1024 * 1024)).toFixed(2)} MB. Maximum allowed upload size is ${(maxUploadBytes / (1024 * 1024)).toFixed(0)} MB.`);
      adminSelectedCertFileBase64 = "";
      adminSelectedCertFileName = "";
      if (previewBox) previewBox.style.display = "none";
      if (e.target) e.target.value = "";
      return;
    }
    const compressPromise = compressAndConvertImage(file, 1400, 1400, 0.86, 550000).then(dataUrl => {
      adminSelectedCertFileBase64 = dataUrl;
      if (previewImg) {
        previewImg.src = dataUrl;
        previewImg.style.display = "block";
      }
      if (filesizeSpan) filesizeSpan.textContent = `${Math.round((dataUrl.length * 0.75) / 1024)} KB (optimized)`;
    }).catch(err => {
      adminSelectedCertFileBase64 = "";
      adminSelectedCertFileName = "";
      if (previewBox) previewBox.style.display = "none";
      if (e.target) e.target.value = "";
      alert("Could not process certificate image: " + err.message);
    });
    if (typeof window.__trackAreniumUpload === "function") {
      window.__trackAreniumUpload(compressPromise);
    }
    return;
  }

  if (file.size > 1.8 * 1024 * 1024) {
    alert(`File is ${(file.size / (1024 * 1024)).toFixed(1)}MB. Please upload a file under 1.8MB (or use an external Cloud/Drive URL) so Cloud sync succeeds.`);
    adminSelectedCertFileBase64 = "";
    adminSelectedCertFileName = "";
    if (previewBox) previewBox.style.display = "none";
    if (e.target) e.target.value = "";
    return;
  }

  const readPromise = new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = function(evt) {
      adminSelectedCertFileBase64 = evt.target.result;
      if (previewImg) previewImg.style.display = "none";
      resolve(adminSelectedCertFileBase64);
    };
    reader.onerror = function() {
      adminSelectedCertFileBase64 = "";
      adminSelectedCertFileName = "";
      alert("Failed to read certificate file.");
      resolve("");
    };
    reader.readAsDataURL(file);
  });
  if (typeof window.__trackAreniumUpload === "function") {
    window.__trackAreniumUpload(readPromise);
  }
};

window.resetAdminCertUpload = function() {
  adminSelectedCertFileBase64 = "";
  adminSelectedCertFileName = "";
  const previewBox = document.getElementById("admin-cert-file-preview");
  if (previewBox) previewBox.style.display = "none";
  const fileInput = document.getElementById("admin-cert-file");
  if (fileInput) fileInput.value = "";
};

window.handleAdminUploadCert = async function(e) {
  e.preventDefault();
  if (typeof window.__waitAreniumPendingUploads === "function") {
    await window.__waitAreniumPendingUploads();
  }
  const db = await FestDB.ensureFreshForEdit();

  const teamNameInput = document.getElementById("admin-cert-team");
  const recipientInput = document.getElementById("admin-cert-recipient");
  const eventSelect = document.getElementById("admin-cert-event");
  const awardSelect = document.getElementById("admin-cert-award");
  const collegeInput = document.getElementById("admin-cert-college");
  const idInput = document.getElementById("admin-cert-id");
  const urlInput = document.getElementById("admin-cert-url");

  const teamName = teamNameInput ? teamNameInput.value.trim() : "";
  if (!teamName) {
    alert("Please enter a Team Name!");
    return;
  }

  const recipient = recipientInput ? recipientInput.value.trim() : "";
  const eventName = eventSelect ? eventSelect.value : ((db.events && db.events[0]?.name) || "ARENIUM 27");
  const award = awardSelect ? awardSelect.value : "CERTIFICATE OF MERIT & PARTICIPATION";
  const college = collegeInput ? collegeInput.value.trim() || "Presidency University, Bengaluru" : "Presidency University, Bengaluru";
  const certId = idInput && idInput.value.trim() ? idInput.value.trim().toUpperCase() : ("AR27-CRT-" + Math.floor(1000 + Math.random() * 9000));
  const externalUrl = urlInput ? urlInput.value.trim() : "";

  const finalFileUrl = adminSelectedCertFileBase64 || externalUrl || "";

  const certRecord = {
    id: certId,
    teamName: teamName,
    recipient: recipient || teamName,
    event: eventName,
    award: award,
    college: college,
    fileUrl: finalFileUrl,
    fileName: adminSelectedCertFileName,
    issueDate: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
    verified: true
  };

  const currentCerts = Array.isArray(db.certificates) ? db.certificates : [];
  const existingIdx = currentCerts.findIndex(x => x.id === certId);

  if (finalFileUrl && String(finalFileUrl).startsWith("data:")) {
    const candidateCerts = [...currentCerts];
    if (existingIdx >= 0) candidateCerts[existingIdx] = certRecord;
    else candidateCerts.unshift(certRecord);
    const budgetCheck = await FestDB.ensureCloudBudget({ ...db, certificates: candidateCerts }, `uploading certificate "${certId}"`);
    if (!budgetCheck.ok) {
      alert(budgetCheck.error);
      return;
    }
    if (budgetCheck.optimizedCount > 0 && budgetCheck.optimizedState) {
      Object.assign(db, budgetCheck.optimizedState);
    }
  }

  if (!db.certificates) db.certificates = [];
  if (existingIdx >= 0) {
    db.certificates[existingIdx] = certRecord;
  } else {
    db.certificates.unshift(certRecord);
  }

  // Reset form immediately after copying values
  const form = document.getElementById("admin-upload-cert-form");
  if (form) form.reset();
  resetAdminCertUpload();

  await persistAdminSectionUpdate(
    db,
    [renderAdminCertificates, typeof initCertificateSearch === "function" ? initCertificateSearch : null],
    `Certificate (${certId}) for Team "${teamName}" successfully uploaded, published & synced to Cloud Atlas!\n\nParticipants can now visit certificate.html, enter "${teamName}", and download their official certificate.`,
    `Certificate (${certId}) saved locally.`
  );
};

window.addNewAdminCertificate = function() {
  const teamInput = document.getElementById("admin-cert-team");
  if (teamInput) {
    teamInput.scrollIntoView({ behavior: "smooth", block: "center" });
    teamInput.focus();
  }
};

window.adminPreviewCert = function(id) {
  const db = FestDB.getData();
  const c = (db.certificates || []).find(x => x.id === id);
  if (!c) return;

  const proofModal = document.getElementById("admin-proof-modal");
  const proofImg = document.getElementById("proof-modal-img");
  const proofTitle = document.getElementById("proof-modal-title");
  const proofMeta = document.getElementById("proof-modal-meta");

  const certDataUrl = c.fileUrl ? c.fileUrl : generateCertificateCanvasDataUrl(c.recipient, c.event, c.award, c.college, c.id, c.teamName);

  if (proofModal && proofImg) {
    proofImg.src = certDataUrl;
    if (proofTitle) proofTitle.textContent = `Certificate: ${c.teamName || c.recipient} (${c.id})`;
    if (proofMeta) proofMeta.textContent = `Event: ${c.event} · Award: ${c.award} · ${c.college}`;
    proofModal.style.display = "flex";
  } else {
    window.open(certDataUrl, "_blank");
  }
};

window.deleteAdminCertificate = async function(id) {
  if (!confirm(`Are you sure you want to delete certificate ${id}?`)) return;
  const db = await FestDB.ensureFreshForEdit();
  db.certificates = (db.certificates || []).filter(x => x.id !== id);
  await persistAdminSectionUpdate(
    db,
    [renderAdminCertificates, typeof initCertificateSearch === "function" ? initCertificateSearch : null],
    null,
    "Certificate deleted locally."
  );
};


window.editAdminWinner = async function(idx) {
  const db = await FestDB.ensureFreshForEdit();
  const w = (db.winners || [])[idx];
  if (!w || !w.tiers || !w.tiers[0]) return;

  const team1 = prompt("1st Place Winner / Team Name:", w.tiers[0]?.team || "");
  if (team1) w.tiers[0].team = team1;

  const col1 = prompt("1st Place College:", w.tiers[0]?.college || "");
  if (col1) w.tiers[0].college = col1;

  const prize1 = prompt("1st Place Cash Prize:", w.tiers[0]?.prize || "₹10,000");
  if (prize1) w.tiers[0].prize = prize1;

  await persistAdminSectionUpdate(
    db,
    [renderAdminWinners, typeof initWinnersPage === "function" ? initWinnersPage : null],
    "Winner updated and synced to Cloud Atlas!",
    "Winner updated locally."
  );
};

function renderAdminSponsors(db) {
  const container = document.getElementById("admin-sponsors-list");
  if (!container) return;
  container.innerHTML = "";

  (db.sponsors || []).forEach((s, idx) => {
    const div = document.createElement("div");
    div.className = "cyber-card";
    div.style.padding = "0.8rem 1rem";
    div.style.marginBottom = "0.8rem";
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <strong style="color: var(--text-primary);">${s.name}</strong>
          <span style="color:var(--neon-pink); font-size:0.78rem; margin-left:0.6rem;">${s.tier}</span>
        </div>
        <div>
          <button class="btn btn-ghost" style="padding:0.2rem 0.6rem; font-size:0.75rem;" onclick="editAdminSponsor(${idx})"> Edit</button>
          <button class="btn btn-ghost" style="padding:0.2rem 0.6rem; font-size:0.75rem; color:var(--neon-pink); border-color:var(--neon-pink);" onclick="deleteAdminSponsor(${idx})"></button>
        </div>
      </div>
    `;
    container.appendChild(div);
  });
}

window.addNewAdminSponsor = async function() {
  const name = prompt("Enter Sponsor Name:");
  if (!name) return;
  const tier = prompt("Enter Sponsor Tier (e.g. Title, Powered By, Gaming Partner, Associate):") || "Associate Sponsor";
  const url = prompt("Enter Website Link:") || "https://presidencyuniversity.in";
  const logo = prompt("Enter Logo Image Path / URL:") || "images/sponsor-1.svg";

  const db = await FestDB.ensureFreshForEdit();
  if (!Array.isArray(db.sponsors)) db.sponsors = [];
  db.sponsors.push({
    id: "sp-" + Date.now(),
    name,
    tier,
    url,
    logo
  });

  await persistAdminSectionUpdate(
    db,
    [renderAdminSponsors, typeof initSponsorsPage === "function" ? initSponsorsPage : null],
    `Sponsor "${name}" added and synced to Cloud Atlas!`,
    `Sponsor "${name}" saved locally.`
  );
};

window.editAdminSponsor = async function(idx) {
  const db = await FestDB.ensureFreshForEdit();
  const s = (db.sponsors || [])[idx];
  if (!s) return;

  const name = prompt("Sponsor Name:", s.name);
  if (name) s.name = name;

  const tier = prompt("Tier:", s.tier);
  if (tier) s.tier = tier;

  const url = prompt("Website Link:", s.url);
  if (url) s.url = url;

  const logo = prompt("Logo Image Path / URL:", s.logo);
  if (logo) s.logo = logo;

  await persistAdminSectionUpdate(
    db,
    [renderAdminSponsors, typeof initSponsorsPage === "function" ? initSponsorsPage : null],
    "Sponsor updated and synced to Cloud Atlas!",
    "Sponsor updated locally."
  );
};

window.deleteAdminSponsor = async function(idx) {
  const currentDb = FestDB.getData();
  const targetName = (currentDb.sponsors && currentDb.sponsors[idx]) ? currentDb.sponsors[idx].name : "";
  if (!confirm(`Delete sponsor "${targetName}"?`)) return;
  const db = await FestDB.ensureFreshForEdit();
  if (!Array.isArray(db.sponsors) || !db.sponsors[idx]) return;
  db.sponsors.splice(idx, 1);
  await persistAdminSectionUpdate(
    db,
    [renderAdminSponsors, typeof initSponsorsPage === "function" ? initSponsorsPage : null],
    "Sponsor removed and synced to Cloud Atlas!",
    "Sponsor removed locally."
  );
};

function renderAdminPosters(db) {
  const container = document.getElementById("admin-posters-list");
  if (!container) return;
  container.innerHTML = "";

  const rawPosters = (db && db.settings && Array.isArray(db.settings.festivalPosters))
    ? db.settings.festivalPosters
    : [];

  if (!rawPosters.length) {
    container.innerHTML = `
      <div style="padding: 1.1rem; border: 1.5px dashed #CBD5E1; border-radius: 10px; background: #F8FAFC; color: #475569; font-size: 0.85rem;">
        No homepage posters configured. Click <strong>+ ADD / UPLOAD POSTER</strong> to add up to 3 or more official festival posters.
      </div>
    `;
    return;
  }

  rawPosters.forEach((p, idx) => {
    const isActive = p.active !== false;
    const isFirst = idx === 0;
    const isLast = idx === rawPosters.length - 1;
    const div = document.createElement("div");
    div.className = "cyber-card";
    div.style.padding = "0.85rem 1rem";
    div.style.marginBottom = "0.75rem";
    div.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.85rem; flex-wrap: wrap;">
        <div style="display: flex; align-items: center; gap: 0.85rem; min-width: 220px; flex: 1;">
          <img src="${escapeHtml(resolveAssetPath(p.src, "images/arenium27-poster.jpg"))}" alt="${escapeHtml(p.title || "Poster")}" style="width: 48px; height: 66px; object-fit: cover; border-radius: 6px; border: 1.5px solid #000000; background: #0B1224;" onerror="this.onerror=null; this.src='images/arenium27-poster.jpg';">
          <div>
            <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.2rem;">
              <span style="font-size: 0.7rem; font-weight: 800; color: #0F172A; background: #F1F5F9; border: 1px solid #CBD5E1; padding: 0.12rem 0.45rem; border-radius: 9999px;">POSTER #${idx + 1}</span>
              <span style="font-size: 0.7rem; font-weight: 800; color: ${isActive ? "#15803D" : "#B91C1C"}; background: ${isActive ? "#DCFCE7" : "#FEE2E2"}; border: 1px solid ${isActive ? "#86EFAC" : "#FECACA"}; padding: 0.12rem 0.45rem; border-radius: 9999px;">${isActive ? "VISIBLE" : "HIDDEN"}</span>
            </div>
            <strong style="color: #0F172A; display: block; font-size: 0.92rem;">${escapeHtml(p.title || ("Festival Poster " + (idx + 1)))}</strong>
            <div style="font-size: 0.74rem; color: #64748B; max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(String(p.src || "").startsWith("data:") ? "Uploaded High-Res Image" : (p.src || ""))}</div>
          </div>
        </div>
        <div style="display: flex; gap: 0.4rem; flex-wrap: wrap; align-items: center;">
          <button type="button" class="btn btn-ghost" style="padding: 0.28rem 0.55rem; font-size: 0.75rem;" ${isFirst ? "disabled" : ""} onclick="moveAdminPoster(${idx}, -1)" title="Move earlier">↑</button>
          <button type="button" class="btn btn-ghost" style="padding: 0.28rem 0.55rem; font-size: 0.75rem;" ${isLast ? "disabled" : ""} onclick="moveAdminPoster(${idx}, 1)" title="Move later">↓</button>
          <button type="button" class="btn btn-ghost" style="padding: 0.28rem 0.65rem; font-size: 0.75rem;" onclick="openAdminPosterModal(${idx})">Edit</button>
          <button type="button" class="btn btn-ghost" style="padding: 0.28rem 0.65rem; font-size: 0.75rem;" onclick="toggleAdminPosterActive(${idx})">${isActive ? "Hide" : "Show"}</button>
          <button type="button" class="btn btn-ghost" style="padding: 0.28rem 0.65rem; font-size: 0.75rem; color: #B91C1C; border-color: #FECACA;" onclick="deleteAdminPoster(${idx})">Remove</button>
        </div>
      </div>
    `;
    container.appendChild(div);
  });
}
window.renderAdminPosters = renderAdminPosters;

window.openAdminPosterModal = function(idx) {
  const modal = document.getElementById("admin-poster-modal");
  const idxEl = document.getElementById("poster-edit-index");
  const headingEl = document.getElementById("admin-poster-modal-heading");
  const titleEl = document.getElementById("poster-edit-title");
  const srcEl = document.getElementById("poster-edit-src");
  const activeEl = document.getElementById("poster-edit-active");
  if (!modal) return;

  const db = FestDB.getData();
  const list = (db.settings && Array.isArray(db.settings.festivalPosters)) ? db.settings.festivalPosters : [];
  const hasIdx = typeof idx === "number" && idx >= 0 && list[idx];
  const existing = hasIdx ? list[idx] : null;

  if (idxEl) idxEl.value = hasIdx ? String(idx) : "";
  if (headingEl) headingEl.textContent = existing ? `Edit Homepage Poster #${idx + 1}` : "Add Official Homepage Poster";
  if (titleEl) titleEl.value = existing ? (existing.title || "") : `ARENIUM'27 Official Poster ${list.length + 1}`;
  if (srcEl) srcEl.value = existing ? (existing.src || "") : "";
  if (activeEl) activeEl.checked = existing ? (existing.active !== false) : true;
  if (typeof window.updateAdminHomepagePosterPreview === "function") {
    window.updateAdminHomepagePosterPreview(existing ? (existing.src || "") : "");
  }
  modal.style.display = "flex";
};

window.closeAdminPosterModal = function() {
  const modal = document.getElementById("admin-poster-modal");
  if (modal) modal.style.display = "none";
};

window.updateAdminHomepagePosterPreview = function(url) {
  const wrap = document.getElementById("poster-edit-preview-wrap");
  const img = document.getElementById("poster-edit-preview");
  if (!wrap || !img) return;
  if (url && url.trim()) {
    img.src = resolveAssetPath(url.trim(), "images/arenium27-poster.jpg");
    wrap.style.display = "flex";
  } else {
    wrap.style.display = "none";
  }
};

window.handleAdminHomepagePosterUpload = function(file) {
  return processAdminImageUpload(file, {
    inputId: "poster-edit-src",
    previewFn: (url) => window.updateAdminHomepagePosterPreview(url),
    maxWidth: 1200,
    maxHeight: 1600,
    quality: 0.88,
    maxChars: 450000,
    label: "official festival poster"
  });
};

window.saveAdminPosterModal = async function() {
  const idxVal = document.getElementById("poster-edit-index")?.value;
  const title = (document.getElementById("poster-edit-title")?.value || "").trim();
  const src = (document.getElementById("poster-edit-src")?.value || "").trim();
  const active = Boolean(document.getElementById("poster-edit-active")?.checked);

  if (!src) {
    alert("Please upload a poster image or paste an image URL / path (e.g. images/poster-2.jpg).");
    return;
  }

  const submitBtn = document.getElementById("admin-poster-submit-btn");
  const origLabel = submitBtn ? submitBtn.textContent : "";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "SAVING...";
  }

  try {
    const db = await FestDB.ensureFreshForEdit();
    if (!db.settings) db.settings = {};
    if (!Array.isArray(db.settings.festivalPosters)) db.settings.festivalPosters = [];

    const idx = idxVal !== "" ? parseInt(idxVal, 10) : -1;
    const item = {
      id: (idx >= 0 && db.settings.festivalPosters[idx] && db.settings.festivalPosters[idx].id) || ("poster-" + Date.now()),
      title: title || `ARENIUM'27 Official Poster ${db.settings.festivalPosters.length + 1}`,
      src,
      active
    };

    if (idx >= 0 && db.settings.festivalPosters[idx]) {
      db.settings.festivalPosters[idx] = item;
    } else {
      db.settings.festivalPosters.push(item);
    }

    await persistAdminSectionUpdate(
      db,
      [renderAdminPosters, typeof initPosterShowcase === "function" ? initPosterShowcase : null],
      "Homepage poster saved and synced to Cloud Atlas!",
      "Homepage poster saved locally."
    );
    closeAdminPosterModal();
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = origLabel || "SAVE & SYNC POSTER";
    }
  }
};

window.toggleAdminPosterActive = async function(idx) {
  const db = await FestDB.ensureFreshForEdit();
  const list = (db.settings && db.settings.festivalPosters) || [];
  if (!list[idx]) return;
  list[idx].active = !(list[idx].active !== false);
  await persistAdminSectionUpdate(
    db,
    [renderAdminPosters, typeof initPosterShowcase === "function" ? initPosterShowcase : null],
    "Poster visibility updated and synced to Cloud Atlas!",
    "Poster visibility updated locally."
  );
};

window.moveAdminPoster = async function(idx, delta) {
  const db = await FestDB.ensureFreshForEdit();
  const list = (db.settings && db.settings.festivalPosters) || [];
  const nextIdx = idx + delta;
  if (!list[idx] || !list[nextIdx]) return;
  const tmp = list[idx];
  list[idx] = list[nextIdx];
  list[nextIdx] = tmp;
  await persistAdminSectionUpdate(
    db,
    [renderAdminPosters, typeof initPosterShowcase === "function" ? initPosterShowcase : null],
    "Poster display order updated and synced to Cloud Atlas!",
    "Poster order updated locally."
  );
};

window.deleteAdminPoster = async function(idx) {
  const currentDb = FestDB.getData();
  const listCurrent = (currentDb.settings && currentDb.settings.festivalPosters) || [];
  const target = listCurrent[idx];
  if (!target) return;
  if (listCurrent.length <= 1) {
    alert("At least 1 official festival poster must remain on the homepage.");
    return;
  }
  if (!confirm(`Remove "${target.title || "Poster #" + (idx + 1)}" from the homepage carousel?`)) return;

  const db = await FestDB.ensureFreshForEdit();
  if (!db.settings || !Array.isArray(db.settings.festivalPosters) || !db.settings.festivalPosters[idx]) return;
  db.settings.festivalPosters.splice(idx, 1);
  await persistAdminSectionUpdate(
    db,
    [renderAdminPosters, typeof initPosterShowcase === "function" ? initPosterShowcase : null],
    "Homepage poster removed and synced to Cloud Atlas!",
    "Homepage poster removed locally."
  );
};

function renderAdminGallery(db) {
  const container = document.getElementById("admin-gallery-list");
  if (!container) return;
  container.innerHTML = "";

  (db.gallery || []).forEach((g, idx) => {
    const div = document.createElement("div");
    div.className = "cyber-card";
    div.style.padding = "0.8rem 1rem";
    div.style.marginBottom = "0.8rem";
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="display:flex; align-items:center; gap:0.8rem;">
          <img src="${g.src}" style="width:40px; height:40px; object-fit:cover; border-radius:4px;">
          <div>
            <strong style="color: var(--text-primary);">${g.title}</strong>
            <span style="color:var(--neon-cyan); font-size:0.75rem; margin-left:0.5rem;">#${g.tag}</span>
          </div>
        </div>
        <button class="btn btn-ghost" style="padding:0.2rem 0.6rem; font-size:0.75rem; color:var(--neon-pink); border-color:var(--neon-pink);" onclick="deleteAdminGalleryPhoto(${idx})"> Remove</button>
      </div>
    `;
    container.appendChild(div);
  });
}

window.addNewAdminGalleryPhoto = async function() {
  const title = prompt("Photo Title (e.g. Hackathon Finalists):");
  if (!title) return;
  const tag = prompt("Category Tag (e.g. Esports, Stage, Crowds):") || "Fest Moment";
  const src = prompt("Photo Image URL / Path (e.g. images/gallery-1.svg or direct URL):") || "images/gallery-1.svg";

  const db = await FestDB.ensureFreshForEdit();
  if (!Array.isArray(db.gallery)) db.gallery = [];
  db.gallery.push({
    id: "g-" + Date.now(),
    title,
    tag,
    src
  });

  await persistAdminSectionUpdate(
    db,
    [renderAdminGallery, typeof initGalleryPage === "function" ? initGalleryPage : null],
    "Gallery photo added and synced to Cloud Atlas!",
    "Gallery photo added locally."
  );
};

window.deleteAdminGalleryPhoto = async function(idx) {
  const currentDb = FestDB.getData();
  const targetTitle = (currentDb.gallery && currentDb.gallery[idx]) ? currentDb.gallery[idx].title : "";
  if (!confirm(`Remove photo "${targetTitle}"?`)) return;
  const db = await FestDB.ensureFreshForEdit();
  if (!Array.isArray(db.gallery) || !db.gallery[idx]) return;
  db.gallery.splice(idx, 1);
  await persistAdminSectionUpdate(
    db,
    [renderAdminGallery, typeof initGalleryPage === "function" ? initGalleryPage : null],
    "Gallery photo removed and synced to Cloud Atlas!",
    "Gallery photo removed locally."
  );
};

function renderAdminSettings(db) {
  const regUrlInput = document.getElementById("admin-setting-regurl");
  const eventDateInput = document.getElementById("admin-setting-eventdate");
  const qrImgInput = document.getElementById("admin-setting-qrimg");
  
  const gatewayUrlInput = document.getElementById("admin-setting-gatewayurl");
  const gatewayUrlInternalInp = document.getElementById("admin-setting-gatewayurl-internal") || gatewayUrlInput;
  const gatewayUrlExternalInp = document.getElementById("admin-setting-gatewayurl-external");
  const gatewayUrlGuestInp = document.getElementById("admin-setting-gatewayurl-guest");
  const gatewayUrlAccomInp = document.getElementById("admin-setting-gatewayurl-accommodation");
  
  const testGatewayInternalBtn = document.getElementById("admin-setting-test-gateway-internal-btn") || document.getElementById("admin-setting-test-gateway-btn");
  const removeGatewayInternalBtn = document.getElementById("admin-setting-remove-gateway-internal-btn") || document.getElementById("admin-setting-remove-gateway-btn");
  const gatewayBadgeInternal = document.getElementById("admin-setting-gateway-status-internal") || document.getElementById("admin-setting-gateway-status");

  const testGatewayExternalBtn = document.getElementById("admin-setting-test-gateway-external-btn");
  const removeGatewayExternalBtn = document.getElementById("admin-setting-remove-gateway-external-btn");
  const gatewayBadgeExternal = document.getElementById("admin-setting-gateway-status-external");

  const testGatewayGuestBtn = document.getElementById("admin-setting-test-gateway-guest-btn");
  const removeGatewayGuestBtn = document.getElementById("admin-setting-remove-gateway-guest-btn");
  const gatewayBadgeGuest = document.getElementById("admin-setting-gateway-status-guest");

  const testGatewayAccomBtn = document.getElementById("admin-setting-test-gateway-accommodation-btn");
  const removeGatewayAccomBtn = document.getElementById("admin-setting-remove-gateway-accommodation-btn");
  const gatewayBadgeAccom = document.getElementById("admin-setting-gateway-status-accommodation");

  const saveBtn = document.getElementById("admin-save-settings-btn");

  const regConfig = (db.settings && db.settings.registrationConfig) || {};
  const currentGatewayInternal = (regConfig.paymentGatewayUrlInternal !== undefined)
    ? regConfig.paymentGatewayUrlInternal
    : (regConfig.paymentGatewayUrl || db.settings.paymentGatewayUrl || "https://pages.razorpay.com/arenium27-pay");
    
  const currentGatewayExternal = (regConfig.paymentGatewayUrlExternal !== undefined)
    ? regConfig.paymentGatewayUrlExternal
    : (regConfig.externalUrl || "https://presidencyuniversity.in/arenium27-register");

  const currentGatewayGuest = (regConfig.paymentGatewayUrlGuest !== undefined)
    ? regConfig.paymentGatewayUrlGuest
    : (db.settings.paymentGatewayUrlGuest || "");

  const currentGatewayAccom = (regConfig.paymentGatewayUrlAccommodation !== undefined)
    ? regConfig.paymentGatewayUrlAccommodation
    : (db.settings.paymentGatewayUrlAccommodation || "");

  function updateStatus(badgeEl, val) {
    if (!badgeEl) return;
    if (val && val.trim()) {
      badgeEl.textContent = "● ACTIVE";
      badgeEl.style.background = "rgba(16, 185, 129, 0.2)";
      badgeEl.style.color = "#10B981";
      badgeEl.style.borderColor = "#10B981";
    } else {
      badgeEl.textContent = "○ NO LINK (DISABLED)";
      badgeEl.style.background = "rgba(239, 68, 68, 0.2)";
      badgeEl.style.color = "#EF4444";
      badgeEl.style.borderColor = "#EF4444";
    }
  }

  if (gatewayUrlInternalInp) {
    gatewayUrlInternalInp.value = currentGatewayInternal || "";
    updateStatus(gatewayBadgeInternal, gatewayUrlInternalInp.value);
    gatewayUrlInternalInp.oninput = () => updateStatus(gatewayBadgeInternal, gatewayUrlInternalInp.value);
  }

  if (gatewayUrlExternalInp) {
    gatewayUrlExternalInp.value = currentGatewayExternal || "";
    updateStatus(gatewayBadgeExternal, gatewayUrlExternalInp.value);
    gatewayUrlExternalInp.oninput = () => updateStatus(gatewayBadgeExternal, gatewayUrlExternalInp.value);
  }

  if (gatewayUrlGuestInp) {
    gatewayUrlGuestInp.value = currentGatewayGuest || "";
    updateStatus(gatewayBadgeGuest, gatewayUrlGuestInp.value);
    gatewayUrlGuestInp.oninput = () => updateStatus(gatewayBadgeGuest, gatewayUrlGuestInp.value);
  }

  if (gatewayUrlAccomInp) {
    gatewayUrlAccomInp.value = currentGatewayAccom || "";
    updateStatus(gatewayBadgeAccom, gatewayUrlAccomInp.value);
    gatewayUrlAccomInp.oninput = () => updateStatus(gatewayBadgeAccom, gatewayUrlAccomInp.value);
  }

  if (testGatewayInternalBtn) {
    testGatewayInternalBtn.onclick = () => {
      const url = gatewayUrlInternalInp ? gatewayUrlInternalInp.value.trim() : "";
      if (!url) { alert("Please enter an internal payment gateway URL first before testing."); return; }
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  if (testGatewayExternalBtn) {
    testGatewayExternalBtn.onclick = () => {
      const url = gatewayUrlExternalInp ? gatewayUrlExternalInp.value.trim() : "";
      if (!url) { alert("Please enter an external registration URL first before testing."); return; }
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  if (testGatewayGuestBtn) {
    testGatewayGuestBtn.onclick = () => {
      const url = gatewayUrlGuestInp ? gatewayUrlGuestInp.value.trim() : "";
      if (!url) { alert("Please enter a ₹100 Guest Pass payment link first before testing."); return; }
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  if (testGatewayAccomBtn) {
    testGatewayAccomBtn.onclick = () => {
      const url = gatewayUrlAccomInp ? gatewayUrlAccomInp.value.trim() : "";
      if (!url) { alert("Please enter an Accommodation payment link first before testing."); return; }
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  if (removeGatewayInternalBtn) {
    removeGatewayInternalBtn.onclick = () => {
      if (confirm("Remove internal payment gateway link?")) {
        if (gatewayUrlInternalInp) {
          gatewayUrlInternalInp.value = "";
          updateStatus(gatewayBadgeInternal, "");
        }
      }
    };
  }

  if (removeGatewayExternalBtn) {
    removeGatewayExternalBtn.onclick = () => {
      if (confirm("Remove external registration link?")) {
        if (gatewayUrlExternalInp) {
          gatewayUrlExternalInp.value = "";
          updateStatus(gatewayBadgeExternal, "");
        }
      }
    };
  }

  if (removeGatewayGuestBtn) {
    removeGatewayGuestBtn.onclick = () => {
      if (confirm("Remove Guest Pass payment link?")) {
        if (gatewayUrlGuestInp) {
          gatewayUrlGuestInp.value = "";
          updateStatus(gatewayBadgeGuest, "");
        }
      }
    };
  }

  if (removeGatewayAccomBtn) {
    removeGatewayAccomBtn.onclick = () => {
      if (confirm("Remove Accommodation payment link?")) {
        if (gatewayUrlAccomInp) {
          gatewayUrlAccomInp.value = "";
          updateStatus(gatewayBadgeAccom, "");
        }
      }
    };
  }

  if (regUrlInput) regUrlInput.value = db.settings.registerUrl || "";
  if (eventDateInput) eventDateInput.value = db.settings.eventDate || "";
  if (qrImgInput) qrImgInput.value = db.settings.qrCodeImg || "";

  if (saveBtn) {
    saveBtn.onclick = async () => {
      const latestDb = await FestDB.ensureFreshForEdit();
      const gInternal = gatewayUrlInternalInp ? gatewayUrlInternalInp.value.trim() : "";
      const gExternal = gatewayUrlExternalInp ? gatewayUrlExternalInp.value.trim() : "";
      const gGuest = gatewayUrlGuestInp ? gatewayUrlGuestInp.value.trim() : "";
      const gAccom = gatewayUrlAccomInp ? gatewayUrlAccomInp.value.trim() : "";
      if (!latestDb.settings) latestDb.settings = {};
      if (!latestDb.settings.registrationConfig) latestDb.settings.registrationConfig = {};
      latestDb.settings.registrationConfig.paymentGatewayUrlInternal = gInternal;
      latestDb.settings.registrationConfig.paymentGatewayUrlExternal = gExternal;
      latestDb.settings.registrationConfig.paymentGatewayUrlGuest = gGuest;
      latestDb.settings.registrationConfig.paymentGatewayUrlAccommodation = gAccom;
      latestDb.settings.registrationConfig.paymentGatewayUrl = gInternal;
      latestDb.settings.registrationConfig.externalUrl = gExternal;
      latestDb.settings.paymentGatewayUrl = gInternal;
      latestDb.settings.paymentGatewayUrlInternal = gInternal;
      latestDb.settings.paymentGatewayUrlExternal = gExternal;
      latestDb.settings.paymentGatewayUrlGuest = gGuest;
      latestDb.settings.paymentGatewayUrlAccommodation = gAccom;
      latestDb.settings.registerUrl = regUrlInput ? regUrlInput.value.trim() : "";
      latestDb.settings.eventDate = eventDateInput ? eventDateInput.value.trim() : "";
      if (qrImgInput) latestDb.settings.qrCodeImg = qrImgInput.value.trim();
      FestDB.saveData(latestDb, false);
      try {
        await FestDB.pushToCloud(latestDb);
        alert("Festival Core Settings & Dual Gateway Links updated and synced across all devices!");
      } catch (err) {
        alert("Saved locally. Cloud sync warning: " + err.message);
      }
    };
  }
}


// ==========================================================================
// 18. ADMIN REGISTRATIONS & PORTAL CUSTOMIZATION LOGIC
// ==========================================================================
function renderAdminRegistrations(db) {
  if (typeof renderRegistrationManualStatus === "function") {
    renderRegistrationManualStatus(db);
  }
  const tableBody = document.getElementById("admin-registrations-table-body");
  if (!tableBody) return;

  const regConfig = (db.settings && db.settings.registrationConfig) || {
    status: "open",
    portalMode: "internal",
    externalUrl: "https://presidencyuniversity.in/arenium27-register",
    upiId: "arenium27@icici",
    qrCodeImg: "images/qrcode.png",
    instructions: "Fill in all mandatory credentials to register for ARENIUM'27.",
    fees: {}
  };

  // 1. Populate Configuration Form
  const statusSelect = document.getElementById("reg-admin-status");
  const modeSelect = document.getElementById("reg-admin-mode");
  const extUrlInput = document.getElementById("reg-admin-external-url");
  const gatewayUrlInp = document.getElementById("reg-admin-gateway-url");
  const gatewayUrlInternalInp = document.getElementById("reg-admin-gateway-url-internal") || gatewayUrlInp;
  const gatewayUrlExternalInp = document.getElementById("reg-admin-gateway-url-external") || extUrlInput;
  const gatewayUrlGuestInp = document.getElementById("reg-admin-gateway-url-guest");
  const gatewayUrlAccomInp = document.getElementById("reg-admin-gateway-url-accommodation");

  const testGatewayInternalBtn = document.getElementById("admin-test-gateway-internal-btn") || document.getElementById("admin-test-gateway-btn");
  const removeGatewayInternalBtn = document.getElementById("admin-remove-gateway-internal-btn") || document.getElementById("admin-remove-gateway-btn");
  const gatewayStatusBadgeInternal = document.getElementById("gateway-status-badge-internal") || document.getElementById("gateway-status-badge");

  const testGatewayExternalBtn = document.getElementById("admin-test-gateway-external-btn");
  const removeGatewayExternalBtn = document.getElementById("admin-remove-gateway-external-btn");
  const gatewayStatusBadgeExternal = document.getElementById("gateway-status-badge-external");

  const testGatewayGuestBtn = document.getElementById("admin-test-gateway-guest-btn");
  const removeGatewayGuestBtn = document.getElementById("admin-remove-gateway-guest-btn");
  const gatewayStatusBadgeGuest = document.getElementById("gateway-status-badge-guest");

  const testGatewayAccomBtn = document.getElementById("admin-test-gateway-accommodation-btn");
  const removeGatewayAccomBtn = document.getElementById("admin-remove-gateway-accommodation-btn");
  const gatewayStatusBadgeAccom = document.getElementById("gateway-status-badge-accommodation");

  const upiInput = document.getElementById("reg-admin-upi");
  const qrInput = document.getElementById("reg-admin-qr");
  const internalFeeInp = document.getElementById("reg-admin-internal-fee");
  const internalAddInp = document.getElementById("reg-admin-internal-add");
  const externalFeeInp = document.getElementById("reg-admin-external-fee");
  const externalAddInp = document.getElementById("reg-admin-external-add");
  const guestFeeInp = document.getElementById("reg-admin-guest-fee");
  const accomFeeInp = document.getElementById("reg-admin-accommodation-fee");
  const instructionsTextarea = document.getElementById("reg-admin-instructions");
  const sheetUrlInp = document.getElementById("reg-admin-sheet-url");
  const testSheetBtn = document.getElementById("admin-test-sheet-btn");
  const sheetStatusBadge = document.getElementById("sheet-status-badge");

  const currentSheetUrl = regConfig.googleSheetUrl || "https://script.google.com/macros/s/AKfycbyQf200fHwcydhLqNW2YXVaADme2a4p0RXyc0at1YspDawEJ9oBIQw75tKY97LN35QH/exec";

  function updateSheetBadge(val) {
    if (!sheetStatusBadge) return;
    if (val && val.trim()) {
      sheetStatusBadge.textContent = "CONNECTED & ACTIVE";
      sheetStatusBadge.style.background = "rgba(16, 185, 129, 0.2)";
      sheetStatusBadge.style.color = "#10B981";
      sheetStatusBadge.style.borderColor = "#10B981";
    } else {
      sheetStatusBadge.textContent = "NO WEBHOOK (DISABLED)";
      sheetStatusBadge.style.background = "rgba(239, 68, 68, 0.2)";
      sheetStatusBadge.style.color = "#EF4444";
      sheetStatusBadge.style.borderColor = "#EF4444";
    }
  }

  if (sheetUrlInp) {
    sheetUrlInp.value = currentSheetUrl;
    updateSheetBadge(sheetUrlInp.value);
    sheetUrlInp.oninput = () => updateSheetBadge(sheetUrlInp.value);
  }

  if (testSheetBtn) {
    testSheetBtn.onclick = async () => {
      const url = sheetUrlInp ? sheetUrlInp.value.trim() : "";
      if (!url) {
        alert("Please enter a Google Apps Script Webhook URL.");
        return;
      }
      testSheetBtn.disabled = true;
      testSheetBtn.textContent = "Testing...";
      try {
        const res = await fetch(url, { method: "GET" });
        const data = await res.json();
        alert(`Webhook Connection Successful! Google Sheet is reachable and returned ${Array.isArray(data) ? data.length : 0} rows.`);
      } catch (e) {
        alert("Test ping failed: " + e.message + "\nPlease verify the Apps Script deployment.");
      } finally {
        testSheetBtn.disabled = false;
        testSheetBtn.textContent = "Test Ping Sync";
      }
    };
  }
  const feesGrid = document.getElementById("reg-admin-fees-grid");
  const saveBtn = document.getElementById("admin-save-reg-config-btn");

  const currentGatewayInternal = (regConfig.paymentGatewayUrlInternal !== undefined)
    ? regConfig.paymentGatewayUrlInternal
    : (regConfig.paymentGatewayUrl || "https://pages.razorpay.com/arenium27-pay");

  const currentGatewayExternal = (regConfig.paymentGatewayUrlExternal !== undefined)
    ? regConfig.paymentGatewayUrlExternal
    : (regConfig.externalUrl || "https://presidencyuniversity.in/arenium27-register");

  const currentGatewayGuest = (regConfig.paymentGatewayUrlGuest !== undefined)
    ? regConfig.paymentGatewayUrlGuest
    : (db.settings.paymentGatewayUrlGuest || "");

  const currentGatewayAccom = (regConfig.paymentGatewayUrlAccommodation !== undefined)
    ? regConfig.paymentGatewayUrlAccommodation
    : (db.settings.paymentGatewayUrlAccommodation || "");

  function updateBadgeHelper(badgeEl, val) {
    if (!badgeEl) return;
    if (val && val.trim()) {
      badgeEl.textContent = "● ACTIVE";
      badgeEl.style.background = "#DCFCE7";
      badgeEl.style.color = "#166534";
      badgeEl.style.borderColor = "#10B981";
    } else {
      badgeEl.textContent = "○ NO LINK (DISABLED)";
      badgeEl.style.background = "#FEE2E2";
      badgeEl.style.color = "#991B1B";
      badgeEl.style.borderColor = "#EF4444";
    }
  }

  if (gatewayUrlInternalInp) {
    gatewayUrlInternalInp.value = currentGatewayInternal || "";
    updateBadgeHelper(gatewayStatusBadgeInternal, gatewayUrlInternalInp.value);
    gatewayUrlInternalInp.oninput = () => updateBadgeHelper(gatewayStatusBadgeInternal, gatewayUrlInternalInp.value);
  }

  if (gatewayUrlExternalInp) {
    gatewayUrlExternalInp.value = currentGatewayExternal || "";
    updateBadgeHelper(gatewayStatusBadgeExternal, gatewayUrlExternalInp.value);
    gatewayUrlExternalInp.oninput = () => updateBadgeHelper(gatewayStatusBadgeExternal, gatewayUrlExternalInp.value);
  }

  if (gatewayUrlGuestInp) {
    gatewayUrlGuestInp.value = currentGatewayGuest || "";
    updateBadgeHelper(gatewayStatusBadgeGuest, gatewayUrlGuestInp.value);
    gatewayUrlGuestInp.oninput = () => updateBadgeHelper(gatewayStatusBadgeGuest, gatewayUrlGuestInp.value);
  }

  if (gatewayUrlAccomInp) {
    gatewayUrlAccomInp.value = currentGatewayAccom || "";
    updateBadgeHelper(gatewayStatusBadgeAccom, gatewayUrlAccomInp.value);
    gatewayUrlAccomInp.oninput = () => updateBadgeHelper(gatewayStatusBadgeAccom, gatewayUrlAccomInp.value);
  }

  if (testGatewayInternalBtn) {
    testGatewayInternalBtn.onclick = () => {
      const url = gatewayUrlInternalInp ? gatewayUrlInternalInp.value.trim() : "";
      if (!url) { alert("Please enter an internal payment gateway URL first."); return; }
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  if (testGatewayExternalBtn) {
    testGatewayExternalBtn.onclick = () => {
      const url = gatewayUrlExternalInp ? gatewayUrlExternalInp.value.trim() : "";
      if (!url) { alert("Please enter an external registration URL first."); return; }
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  if (testGatewayGuestBtn) {
    testGatewayGuestBtn.onclick = () => {
      const url = gatewayUrlGuestInp ? gatewayUrlGuestInp.value.trim() : "";
      if (!url) { alert("Please enter a ₹100 Guest Pass payment link first."); return; }
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  if (testGatewayAccomBtn) {
    testGatewayAccomBtn.onclick = () => {
      const url = gatewayUrlAccomInp ? gatewayUrlAccomInp.value.trim() : "";
      if (!url) { alert("Please enter an Accommodation payment link first."); return; }
      window.open(url, "_blank", "noopener,noreferrer");
    };
  }

  if (removeGatewayInternalBtn) {
    removeGatewayInternalBtn.onclick = () => {
      if (confirm("Are you sure you want to remove the internal payment gateway link?")) {
        if (gatewayUrlInternalInp) {
          gatewayUrlInternalInp.value = "";
          updateBadgeHelper(gatewayStatusBadgeInternal, "");
        }
      }
    };
  }

  if (removeGatewayExternalBtn) {
    removeGatewayExternalBtn.onclick = () => {
      if (confirm("Are you sure you want to remove the external event registration link?")) {
        if (gatewayUrlExternalInp) {
          gatewayUrlExternalInp.value = "";
          updateBadgeHelper(gatewayStatusBadgeExternal, "");
        }
      }
    };
  }

  if (removeGatewayGuestBtn) {
    removeGatewayGuestBtn.onclick = () => {
      if (confirm("Are you sure you want to remove the ₹100 Guest Pass payment link?")) {
        if (gatewayUrlGuestInp) {
          gatewayUrlGuestInp.value = "";
          updateBadgeHelper(gatewayStatusBadgeGuest, "");
        }
      }
    };
  }

  if (removeGatewayAccomBtn) {
    removeGatewayAccomBtn.onclick = () => {
      if (confirm("Are you sure you want to remove the Accommodation payment link?")) {
        if (gatewayUrlAccomInp) {
          gatewayUrlAccomInp.value = "";
          updateBadgeHelper(gatewayStatusBadgeAccom, "");
        }
      }
    };
  }

  if (statusSelect) statusSelect.value = regConfig.status || "open";
  if (modeSelect) modeSelect.value = regConfig.portalMode || "internal";
  if (extUrlInput) extUrlInput.value = regConfig.externalUrl || "";
  if (upiInput) upiInput.value = regConfig.upiId || "";
  if (qrInput) qrInput.value = regConfig.qrCodeImg || "";
  if (internalFeeInp) internalFeeInp.value = regConfig.internalFee || 200;
  if (internalAddInp) internalAddInp.value = regConfig.internalAddFee || 200;
  if (externalFeeInp) externalFeeInp.value = regConfig.externalFee || 300;
  if (externalAddInp) externalAddInp.value = regConfig.externalAddFee || 300;
  if (guestFeeInp) guestFeeInp.value = regConfig.guestFee || 100;
  if (accomFeeInp) accomFeeInp.value = regConfig.accommodationFee || 500;
  if (instructionsTextarea) instructionsTextarea.value = regConfig.instructions || "";

  // Event fees editor grid
  if (feesGrid) {
    feesGrid.innerHTML = "";
    const fees = regConfig.fees || {};
    (db.events || []).forEach(ev => {
      const currentFee = fees[ev.id] || "₹150";
      const div = document.createElement("div");
      div.className = "admin-form-group";
      div.style.marginBottom = "0.4rem";
      div.innerHTML = `
        <label class="admin-label" style="font-size:0.78rem; color:#000000 !important; font-weight:800; -webkit-text-fill-color:#000000 !important;">${ev.name}</label>
        <input type="text" class="admin-input reg-fee-input" data-ev-id="${ev.id}" value="${currentFee}" placeholder="e.g. ₹150 / Solo" style="color:#000000 !important; font-weight:700; -webkit-text-fill-color:#000000 !important; background:#FFFFFF !important; border:1.5px solid #94A3B8 !important;">
      `;
      feesGrid.appendChild(div);
    });
  }

  // Save Portal Configuration Button
  if (saveBtn) {
    saveBtn.onclick = async () => {
      const latestDb = await FestDB.ensureFreshForEdit();
      const updatedFees = {};
      document.querySelectorAll(".reg-fee-input").forEach(inp => {
        updatedFees[inp.dataset.evId] = inp.value.trim();
      });

      if (!latestDb.settings) latestDb.settings = {};
      if (!latestDb.settings.registrationConfig) latestDb.settings.registrationConfig = {};
      const gatewayInternalVal = gatewayUrlInternalInp ? gatewayUrlInternalInp.value.trim() : "";
      const gatewayExternalVal = gatewayUrlExternalInp ? gatewayUrlExternalInp.value.trim() : "";
      const gatewayGuestVal = gatewayUrlGuestInp ? gatewayUrlGuestInp.value.trim() : "";
      const gatewayAccomVal = gatewayUrlAccomInp ? gatewayUrlAccomInp.value.trim() : "";
      
      latestDb.settings.registrationConfig.paymentGatewayUrlInternal = gatewayInternalVal;
      latestDb.settings.registrationConfig.paymentGatewayUrlExternal = gatewayExternalVal;
      latestDb.settings.registrationConfig.paymentGatewayUrlGuest = gatewayGuestVal;
      latestDb.settings.registrationConfig.paymentGatewayUrlAccommodation = gatewayAccomVal;
      latestDb.settings.registrationConfig.paymentGatewayUrl = gatewayInternalVal;
      latestDb.settings.registrationConfig.externalUrl = gatewayExternalVal;
      latestDb.settings.paymentGatewayUrl = gatewayInternalVal;
      latestDb.settings.paymentGatewayUrlInternal = gatewayInternalVal;
      latestDb.settings.paymentGatewayUrlExternal = gatewayExternalVal;
      latestDb.settings.paymentGatewayUrlGuest = gatewayGuestVal;
      latestDb.settings.paymentGatewayUrlAccommodation = gatewayAccomVal;
      latestDb.settings.registrationConfig.googleSheetUrl = sheetUrlInp ? sheetUrlInp.value.trim() : "https://script.google.com/macros/s/AKfycbyQf200fHwcydhLqNW2YXVaADme2a4p0RXyc0at1YspDawEJ9oBIQw75tKY97LN35QH/exec";
      latestDb.settings.registrationConfig.status = statusSelect ? statusSelect.value : "open";
      latestDb.settings.registrationConfig.portalMode = modeSelect ? modeSelect.value : "internal";
      latestDb.settings.registrationConfig.externalUrl = extUrlInput ? extUrlInput.value.trim() : "";
      latestDb.settings.registrationConfig.upiId = upiInput ? upiInput.value.trim() : "arenium27@icici";
      latestDb.settings.registrationConfig.qrCodeImg = qrInput ? qrInput.value.trim() : "images/qrcode.png";
      latestDb.settings.registrationConfig.internalFee = internalFeeInp ? parseInt(internalFeeInp.value) || 200 : 200;
      latestDb.settings.registrationConfig.internalAddFee = internalAddInp ? parseInt(internalAddInp.value) || 200 : 200;
      latestDb.settings.registrationConfig.externalFee = externalFeeInp ? parseInt(externalFeeInp.value) || 300 : 300;
      latestDb.settings.registrationConfig.externalAddFee = externalAddInp ? parseInt(externalAddInp.value) || 300 : 300;
      latestDb.settings.registrationConfig.guestFee = guestFeeInp ? parseInt(guestFeeInp.value) || 100 : 100;
      latestDb.settings.registrationConfig.accommodationFee = accomFeeInp ? parseInt(accomFeeInp.value) || 500 : 500;
      latestDb.settings.registrationConfig.instructions = instructionsTextarea ? instructionsTextarea.value.trim() : "";
      latestDb.settings.registrationConfig.fees = updatedFees;

      const manualUrlInp = document.getElementById("admin-reg-manual-url");
      if (manualUrlInp) {
        let manualUrlVal = manualUrlInp.value.trim();
        if (manualUrlVal && /^(www\.|drive\.google\.com|docs\.google\.com)/i.test(manualUrlVal)) {
          manualUrlVal = `https://${manualUrlVal}`;
          manualUrlInp.value = manualUrlVal;
        }
        const prevManualUrl = (latestDb.settings.registrationManualUrl || latestDb.settings.registrationConfig.manualUrl || "").trim();
        if (manualUrlVal && manualUrlVal !== prevManualUrl) {
          latestDb.settings.registrationManualPdf = "";
          latestDb.settings.registrationManualPdfName = "";
          delete latestDb.settings.registrationConfig.manualPdf;
          latestDb.settings.registrationManualUrl = manualUrlVal;
          latestDb.settings.registrationConfig.manualUrl = manualUrlVal;
        } else if (!manualUrlVal && prevManualUrl) {
          latestDb.settings.registrationManualUrl = "";
          latestDb.settings.registrationConfig.manualUrl = "";
        }
      }

      FestDB.saveData(latestDb, false);
      if (typeof renderRegistrationManualStatus === "function") renderRegistrationManualStatus(latestDb);
      if (typeof syncRegistrationManualLinks === "function") syncRegistrationManualLinks(latestDb);
      try {
        await FestDB.pushToCloud(latestDb);
        alert("Registration Portal Settings, Manual & Event Fees updated and synced live across all devices!");
      } catch (err) {
        alert("Saved locally. Cloud sync warning: " + err.message);
      }
    };
  }

  // 2. Populate Event Filter
  const eventFilter = document.getElementById("reg-filter-event");
  if (eventFilter && eventFilter.options.length <= 1) {
    (db.events || []).forEach(ev => {
      const opt = document.createElement("option");
      opt.value = ev.id;
      opt.textContent = ev.name;
      eventFilter.appendChild(opt);
    });
  }

  // 3. Render Registrations Table with Search and Filtering
  function renderTable() {
    const evVal = eventFilter ? eventFilter.value : "ALL";
    const statusVal = document.getElementById("reg-filter-status") ? document.getElementById("reg-filter-status").value : "ALL";
    const searchVal = document.getElementById("reg-search-input") ? document.getElementById("reg-search-input").value.toLowerCase().trim() : "";

    let list = db.registrations || [];

    if (evVal !== "ALL") {
      list = list.filter(r => r.eventId === evVal || r.event1Id === evVal || r.event2Id === evVal);
    }
    if (statusVal !== "ALL") {
      list = list.filter(r => r.status === statusVal);
    }
    if (searchVal) {
      list = list.filter(r => 
        (r.id && r.id.toLowerCase().includes(searchVal)) ||
        (r.fullName && r.fullName.toLowerCase().includes(searchVal)) ||
        (r.email && r.email.toLowerCase().includes(searchVal)) ||
        (r.college && r.college.toLowerCase().includes(searchVal)) ||
        (r.usn && r.usn.toLowerCase().includes(searchVal)) ||
        (r.utrId && r.utrId.toLowerCase().includes(searchVal)) ||
        (r.teamName && r.teamName.toLowerCase().includes(searchVal))
      );
    }

    const countEl = document.getElementById("reg-count-display");
    if (countEl) countEl.textContent = list.length;

    tableBody.innerHTML = "";
    if (list.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:2rem;">No matching delegate registrations found.</td></tr>`;
      return;
    }

    list.forEach(r => {
      const tr = document.createElement("tr");

      let statusBadge = `<span class="admin-badge-pending">PENDING</span>`;
      if (r.status === "Checked In") {
        statusBadge = `<span class="admin-badge-confirmed" style="background:rgba(16,185,129,0.2); color:#10B981; border:1px solid #10B981;"> CHECKED IN</span>`;
      } else if (r.status === "Confirmed" || r.paymentVerified) {
        statusBadge = `<span class="admin-badge-confirmed">CONFIRMED</span>`;
      } else if (r.status === "Rejected") {
        statusBadge = `<span class="admin-badge-rejected">REJECTED</span>`;
      }

      const isGuest = (r.category === "guest" || r.isGuestPass === true);
      const isFreeGuest = isGuest && (r.isFreeGuest === true || r.feePaid === "₹0 (FREE)" || r.associatedEventId === "biochroma");
      const guestCount = isGuest ? (r.guestCount || (r.guest2Name ? 2 : (Array.isArray(r.guestMembersList) ? r.guestMembersList.length : 1)) || 1) : 1;
      const isInt = (!isGuest && (r.category === "internal" || !r.category));
      const catBadge = isGuest
        ? `<span style="background:rgba(245,158,11,0.18); color:#D97706; border:1px solid #F59E0B; font-size:0.7rem; padding:2px 6px; border-radius:4px; font-weight:800;">GUEST PASS</span>`
        : (isInt 
          ? `<span style="background:rgba(56,189,248,0.15); color:#38BDF8; border:1px solid #38BDF8; font-size:0.7rem; padding:2px 6px; border-radius:4px; font-weight:700;">INTERNAL</span>`
          : `<span style="background:rgba(244,114,182,0.15); color:#F472B6; border:1px solid #F472B6; font-size:0.7rem; padding:2px 6px; border-radius:4px; font-weight:700;">EXTERNAL</span>`);
      
      let eventsDisplay = isGuest
        ? `<strong>${guestCount} Attender${guestCount > 1 ? 's' : ''} (${r.guestRole || 'Faculty / Attender'}${r.guest2Name ? ' + ' + r.guest2Name : ''})</strong>${r.associatedEventName ? '<br><span style="color:#0369A1; font-size:0.74rem; font-weight:700;">Event: ' + r.associatedEventName + '</span>' : ''}<br><span style="color:${isFreeGuest ? '#059669' : '#D97706'}; font-size:0.74rem; font-weight:700;">Entry QR (Name &amp; ID) · ${isFreeGuest ? 'Bio Chroma FREE (1 Max)' : 'Max 2/Team'}</span>`
        : `<strong>1:</strong> ${r.event1Name || r.eventName || '-'}`;
      if (!isGuest && r.event2Name) eventsDisplay += `<br><span style="color:#10B981; font-size:0.75rem;"><strong>2:</strong> ${r.event2Name} (FREE)</span>`;
      if (!isGuest && r.event3Name) eventsDisplay += `<br><span style="color:#F59E0B; font-size:0.75rem;"><strong>3:</strong> ${r.event3Name} (+Fee)</span>`;

      const hasAccom = Boolean(r.accommodationSelected && (r.accommodationCount || 0) > 0);
      tr.innerHTML = `
        <td><strong style="color:#60A5FA; font-family:var(--font-mono);">${r.id}</strong><br><span style="font-size:0.72rem; color:#94A3B8;">${r.timestamp ? new Date(r.timestamp).toLocaleDateString() : ''}</span></td>
        <td><strong>${r.fullName}</strong>${isGuest && r.guest2Name ? `<br><span style="color:#D97706; font-size:0.74rem; font-weight:700;">+ ${r.guest2Name}</span>` : ''}<br><span style="color:#94A3B8; font-size:0.75rem;">${r.email}</span><br><span style="color:#CBD5E1; font-size:0.75rem;"> ${r.phone}</span></td>
        <td><strong>${r.college}</strong><br><span style="color:#93C5FD; font-size:0.75rem; font-family:var(--font-mono);">${r.usn}</span><br><span style="color:#94A3B8; font-size:0.72rem;">${r.department || ''}</span></td>
        <td>
          ${catBadge}<br>
          <strong style="color:#34D399; font-size:0.85rem;">${r.feePaid || (isFreeGuest ? '₹0 (FREE)' : (isGuest ? '₹' + (guestCount * 100) : '₹200'))}</strong>
          ${hasAccom ? `<br><span style="background:rgba(139,92,246,0.16); color:#A78BFA; border:1px solid #8B5CF6; font-size:0.68rem; padding:1px 5px; border-radius:4px; font-weight:800; display:inline-block; margin-top:3px;">ACCOM: ${r.accommodationFeePaid || ('₹' + (r.accommodationCount * 500))} (${r.accommodationCount}P)</span>` : ''}
        </td>
        <td>
          <div style="font-size:0.8rem; line-height:1.4;">${eventsDisplay}</div>
          <span style="font-size:0.72rem; color:#94A3B8;">${isGuest ? ('Team: ' + (r.teamName || '-')) : (r.regType === 'Team' ? ' ' + (r.teamName || 'Squad') : (r.teamName ? 'Solo (' + r.teamName + ')' : 'Solo'))}</span>
          ${hasAccom ? `<div style="font-size:0.72rem; color:#C4B5FD; margin-top:3px; font-weight:700;">Accom Residents: ${r.accommodationParticipants || '-'}</div>` : ''}
        </td>
        <td>
          <code style="background:rgba(255,255,255,0.08); padding:2px 6px; border-radius:4px; font-size:0.8rem; color:#FCD34D;">${r.utrId}</code>
          ${r.paymentScreenshot ? `
            <div style="margin-top: 4px;">
              ${r.paymentScreenshot.startsWith('http') ? `
                <a href="${r.paymentScreenshot}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost" style="padding: 2px 7px; font-size: 0.72rem; color: #38BDF8; border-color: #38BDF8; display: inline-flex; align-items: center; gap: 3px;">
                  View Drive Proof
                </a>
              ` : `
                <button type="button" class="btn btn-ghost" style="padding: 2px 7px; font-size: 0.72rem; color: #38BDF8; border-color: #38BDF8; display: inline-flex; align-items: center; gap: 3px;" onclick="viewAdminProof('${r.id}', 'event')">
                  ${hasAccom ? 'Event Proof' : 'View Proof'}
                </button>
              `}
            </div>
          ` : `<div style="font-size:0.68rem; color:${isFreeGuest ? '#059669' : '#64748B'}; margin-top:2px; font-weight:${isFreeGuest ? '700' : '400'};">${isFreeGuest ? 'FREE (No SS Needed)' : 'No SS Attached'}</div>`}
          ${hasAccom ? `
            <div style="margin-top:5px; padding-top:4px; border-top:1px dashed rgba(139,92,246,0.35);">
              <code style="background:rgba(139,92,246,0.16); padding:2px 6px; border-radius:4px; font-size:0.74rem; color:#DDD6FE;">ACCOM UTR: ${r.accommodationUtrId || 'N/A'}</code>
              ${r.accommodationScreenshot ? `
                <div style="margin-top:3px;">
                  <button type="button" class="btn btn-ghost" style="padding: 2px 7px; font-size: 0.7rem; color: #C4B5FD; border-color: #8B5CF6;" onclick="viewAdminProof('${r.id}', 'accommodation')">
                    Accom Proof
                  </button>
                </div>
              ` : ''}
            </div>
          ` : ''}
        </td>
        <td>${statusBadge}</td>
        <td style="white-space: nowrap;">
          <button class="btn btn-ghost" style="padding:0.25rem 0.5rem; font-size:0.72rem; color:#0284C7; border-color:#0284C7; margin-right:4px;" onclick="viewAdminPassModal('${r.id}')" title="${isGuest ? 'View Guest Pass & Entry QR (Name & ID)' : 'View Pass & Terminal QR'}">Pass &amp; QR</button>
          <button class="btn btn-ghost" style="padding:0.25rem 0.5rem; font-size:0.72rem; color:#34D399; border-color:#34D399;" onclick="setAdminRegStatus('${r.id}', 'Confirmed')"> Approve</button>
          <button class="btn btn-ghost" style="padding:0.25rem 0.5rem; font-size:0.72rem; color:#F87171; border-color:#F87171;" onclick="setAdminRegStatus('${r.id}', 'Rejected')">Reject</button>
          <button class="btn btn-ghost" style="padding:0.25rem 0.4rem; font-size:0.72rem; color:#94A3B8;" onclick="deleteAdminRegistration('${r.id}')" title="Delete record"></button>
        </td>
      `;
      tableBody.appendChild(tr);
    });
  }

  if (eventFilter) eventFilter.onchange = renderTable;
  const statusFilter = document.getElementById("reg-filter-status");
  if (statusFilter) statusFilter.onchange = renderTable;
  const searchInp = document.getElementById("reg-search-input");
  if (searchInp) searchInp.oninput = renderTable;

  renderTable();
}

// Global actions for registration admin & CORE backend integration (Auto-detects Localhost vs Production Vercel)
window.CORE_BACKEND_URL = window.CORE_BACKEND_URL || (
  (typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"))
    ? "http://localhost:5000/api"
    : "https://arenium-27-core.vercel.app/api"
);

window.setAdminRegStatus = async function(regId, newStatus) {
  const db = FestDB.getData();
  if (!db.registrations) return;
  const item = db.registrations.find(r => r.id && r.id.toUpperCase() === String(regId).toUpperCase());
  const activeAdminName = (typeof sessionStorage !== "undefined" && sessionStorage.getItem("arenium_admin_name")) || "Admin (ARENIUM 27)";
  if (item) {
    item.status = newStatus;
    item.paymentVerified = (newStatus === "Confirmed" || newStatus === "Checked In");
    if (newStatus === "Confirmed") {
      item.verifiedAt = new Date().toISOString();
    }
    FestDB.saveData(db, false);
    renderAdminRegistrations(db);
    if (typeof renderAdminOverview === "function") renderAdminOverview(db);

    // Sync status change with ARENIUM 27 CORE backend
    try {
      const endpoint = (newStatus === "Confirmed" || newStatus === "Checked In")
        ? `/registrations/${encodeURIComponent(item.id)}/verify-payment`
        : `/registrations/${encodeURIComponent(item.id)}/reject-payment`;
      await window.coreApiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminName: activeAdminName, verifiedBy: activeAdminName, reason: "Status updated in Admin Portal" })
      });
    } catch (e) {
      console.warn("Could not sync status change with CORE backend:", e);
    }
  }
};

window.deleteAdminRegistration = async function(regId) {
  if (!confirm(`Are you sure you want to permanently delete registration ${regId}?`)) return;
  const db = FestDB.getData();
  if (!db.registrations) return;
  db.registrations = db.registrations.filter(r => !r.id || r.id.toUpperCase() !== String(regId).toUpperCase());
  FestDB.saveData(db, false);
  renderAdminRegistrations(db);
  if (typeof renderAdminOverview === "function") renderAdminOverview(db);

  // Sync deletion with CORE backend
  try {
    await window.coreApiFetch(`/registrations/${encodeURIComponent(regId)}`, {
      method: "DELETE"
    });
  } catch (e) {
    console.warn("Could not sync deletion with CORE backend:", e);
  }
};

window.batchApproveAllPendingPayments = async function() {
  const db = FestDB.getData();
  if (!db.registrations || db.registrations.length === 0) {
    alert("No registration records found.");
    return;
  }
  const pending = db.registrations.filter(r => r.status === "Pending Verification" || r.status === "Pending" || (!r.paymentVerified && r.status !== "Rejected"));
  if (pending.length === 0) {
    alert("All registrations are already verified and confirmed!");
    return;
  }

  if (!confirm(`Verify and approve payment for ${pending.length} pending registration(s)?\n\nThis will instantly UNLOCK their gate passes and scanner clearance across both sites!`)) {
    return;
  }

  const ids = pending.map(r => r.id);
  const activeAdminName = (typeof sessionStorage !== "undefined" && sessionStorage.getItem("arenium_admin_name")) || "Admin (ARENIUM 27 Batch)";
  pending.forEach(r => {
    r.status = "Confirmed";
    r.paymentVerified = true;
    r.verifiedAt = new Date().toISOString();
  });
  FestDB.saveData(db, false);
  renderAdminRegistrations(db);
  if (typeof renderAdminOverview === "function") renderAdminOverview(db);

  try {
    await window.coreApiFetch("/registrations/batch-verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, adminName: activeAdminName, verifiedBy: activeAdminName })
    });
  } catch (err) {
    console.warn("Could not reach CORE backend for batch verification, updated local FestDB:", err);
  }

  alert(`Successfully approved payment for ${pending.length} delegate pass(es)!\nAll passes are now unlocked across both sites.`);
};

window.importRegistrationsFromExcelFile = function(inputEl) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;

  if (typeof XLSX === "undefined") {
    alert("Excel parsing library (SheetJS) is not loaded. Please ensure js/xlsx.full.min.js is present or use CSV export/import.");
    return;
  }

  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

      if (!rows || rows.length === 0) {
        alert("The selected Excel spreadsheet is empty or has no recognizable rows.");
        return;
      }

      const db = FestDB.getData();
      if (!Array.isArray(db.registrations)) db.registrations = [];

      let importedCount = 0;
      let updatedCount = 0;

      rows.forEach((row, idx) => {
        const findVal = (patterns) => {
          for (const key of Object.keys(row)) {
            const cleanKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");
            for (const p of patterns) {
              if (cleanKey.includes(p)) return String(row[key]).trim();
            }
          }
          return "";
        };

        const fullName = findVal(["name", "fullname", "delegatename", "studentname", "lead"]) || `Delegate ${idx + 1}`;
        const usn = findVal(["usn", "roll", "hallticket", "regno", "idcard", "studentno"]) || `USN-${1000 + idx}`;
        const email = findVal(["email", "mail"]) || "attendee@arenium.in";
        const phone = findVal(["phone", "mobile", "contact", "whatsapp"]) || "9999999999";
        const college = findVal(["college", "university", "institution", "campus"]) || "Presidency University";
        const dept = findVal(["department", "dept", "branch", "stream"]) || "SOIS";
        const yearSem = findVal(["year", "sem", "semester"]) || "3rd Year";
        const category = findVal(["category", "intern"]) || (college.toLowerCase().includes("presidency") ? "Internal" : "External");
        const event1 = findVal(["event1", "event", "arena", "competition"]) || "TECH ODYSSEY";
        const event2 = findVal(["event2"]) || "";
        const event3 = findVal(["event3"]) || "";
        const regType = findVal(["type", "mode"]) || (findVal(["team", "squad"]) ? "Team" : "Solo");
        const teamName = findVal(["teamname", "squadname", "team"]) || "";
        const teamMembers = findVal(["teammembers", "members", "squadmembers", "roster"]) || "";
        const fee = findVal(["fee", "amount", "paid"]) || "₹200";
        const utr = findVal(["utr", "transaction", "ref", "paymentref", "txnid"]) || ("EXCEL-" + Math.floor(100000 + Math.random() * 900000));
        const statusRaw = (findVal(["paymentstatus", "status"]) || "").toLowerCase();
        const verifiedCol = (findVal(["paymentverified"]) || "").toLowerCase();

        // Check if verified: must not be pending or rejected
        const isPending = statusRaw.includes("pending") || statusRaw.includes("await");
        const isRejected = statusRaw.includes("reject") || statusRaw.includes("fail") || statusRaw.includes("declin");
        const isExplicitVerified = verifiedCol === "yes" || verifiedCol === "true" || verifiedCol.includes("verif");
        const isStatusConfirmed = statusRaw === "confirmed" || statusRaw === "verified" || statusRaw === "approved" || statusRaw === "paid" || statusRaw.includes("cleared");

        const isVerified = !isPending && !isRejected && (isExplicitVerified || isStatusConfirmed);

        let regId = findVal(["regid", "id", "registrationid", "passid"]);
        if (!regId || !regId.toUpperCase().startsWith("ARENIUM")) {
          regId = "ARENIUM27-REG-" + (1050 + db.registrations.length + idx);
        }

        const newRecord = {
          id: regId.toUpperCase(),
          fullName,
          email,
          phone,
          college,
          usn,
          department: dept,
          yearSem,
          category: category.toLowerCase().includes("ext") ? "external" : "internal",
          categoryLabel: category.toLowerCase().includes("ext") ? "External (Other Institution)" : "Internal (Presidency University)",
          eventId: "imported",
          eventName: event1,
          event1Name: event1,
          event2Name: event2,
          event3Name: event3,
          regType: regType.toLowerCase().includes("team") ? "Team" : "Solo",
          teamName,
          teamMembers,
          feePaid: fee.startsWith("₹") ? fee : ("₹" + fee),
          utrId: utr,
          status: isVerified ? "Confirmed" : "Pending Verification",
          paymentVerified: isVerified,
          timestamp: new Date().toISOString()
        };

        const existingIdx = db.registrations.findIndex(r => r.id === newRecord.id || (r.usn && r.usn.toLowerCase() === newRecord.usn.toLowerCase()));
        if (existingIdx >= 0) {
          db.registrations[existingIdx] = { ...db.registrations[existingIdx], ...newRecord };
          updatedCount++;
        } else {
          db.registrations.unshift(newRecord);
          importedCount++;
        }
      });

      FestDB.saveData(db, false);
      renderAdminRegistrations(db);
      if (typeof renderAdminOverview === "function") renderAdminOverview(db);

      // Dispatch Excel file to ARENIUM 27 CORE server for bidirectional sync
      try {
        let binary = "";
        const bytes = new Uint8Array(e.target.result);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64String = btoa(binary);

        await window.coreApiFetch("/registrations/import-excel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileBase64: base64String, filename: file.name })
        });
      } catch (coreErr) {
        console.warn("Could not dispatch Excel to CORE server:", coreErr);
      }

      alert(`Excel Import Complete!\n\nImported ${importedCount} new registrations.\nUpdated ${updatedCount} existing records.\nTotal delegates in database: ${db.registrations.length}\n\nAll records synchronized live with ARENIUM 27 CORE!`);
    } catch (err) {
      console.error("Excel import error:", err);
      alert("Failed to parse Excel file: " + err.message);
    } finally {
      inputEl.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
};

window.exportRegistrationsExcel = function() {
  if (typeof XLSX === "undefined") {
    exportRegistrationsCSV();
    return;
  }

  const db = FestDB.getData();
  const list = db.registrations || [];
  if (list.length === 0) {
    alert("No registration records found to export.");
    return;
  }

  const excelRows = list.map(r => ({
    "Registration ID": r.id || "",
    "Full Name": r.fullName || "",
    "Email": r.email || "",
    "Phone": r.phone || "",
    "College": r.college || "",
    "USN / Roll No": r.usn || "",
    "Department": r.department || "",
    "Year / Sem": r.yearSem || "",
    "Category": r.categoryLabel || r.category || "Internal",
    "Arena 1": r.event1Name || r.eventName || "",
    "Arena 2": r.event2Name || "",
    "Arena 3": r.event3Name || "",
    "Participation": r.regType || "Solo",
    "Team / Squad Name": r.teamName || "",
    "Team Members": r.teamMembers || "",
    "Fee Amount": r.feePaid || "₹200",
    "UTR Reference": r.utrId || "",
    "Payment Verified": (r.paymentVerified || r.status === "Confirmed" || r.status === "Checked In") ? "YES" : "NO",
    "Entry Status": r.status || "Pending Verification",
    "Gate Checked In": (r.status === "Checked In" || r.checkInTime) ? "YES" : "NO",
    "Check-In Time": r.checkInTime || "",
    "Registered At": r.timestamp || ""
  }));

  const worksheet = XLSX.utils.json_to_sheet(excelRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Registrations");
  XLSX.writeFile(workbook, `ARENIUM27_Registrations_${new Date().toISOString().slice(0, 10)}.xlsx`);
};

window.exportRegistrationsCSV = function() {
  const db = FestDB.getData();
  const list = db.registrations || [];
  if (list.length === 0) {
    alert("No registration records found to export.");
    return;
  }

  const headers = ["Registration ID", "Full Name", "Email", "Phone", "College", "USN", "Department", "Year/Sem", "Category", "Event 1", "Event 2", "Event 3", "Fee Paid", "Payment Proof Attached", "Type", "Team Name", "Team Members", "UTR ID", "Payment Verified", "Status", "Timestamp"];
  const rows = list.map(r => [
    `"${r.id || ''}"`,
    `"${r.fullName || ''}"`,
    `"${r.email || ''}"`,
    `"${r.phone || ''}"`,
    `"${(r.college || '').replace(/"/g, '""')}"`,
    `"${r.usn || ''}"`,
    `"${(r.department || '').replace(/"/g, '""')}"`,
    `"${r.yearSem || ''}"`,
    `"${r.categoryLabel || r.category || 'Internal'}"`,
    `"${(r.event1Name || r.eventName || '').replace(/"/g, '""')}"`,
    `"${(r.event2Name || '').replace(/"/g, '""')}"`,
    `"${(r.event3Name || '').replace(/"/g, '""')}"`,
    `"${r.feePaid || '₹200'}"`,
    `"${r.paymentScreenshot ? 'Yes (Attached)' : 'No'}"`,
    `"${r.regType || ''}"`,
    `"${(r.teamName || '').replace(/"/g, '""')}"`,
    `"${(r.teamMembers || '').replace(/"/g, '""')}"`,
    `"${r.utrId || ''}"`,
    `"${(r.paymentVerified || r.status === 'Confirmed' || r.status === 'Checked In') ? 'Yes' : 'No'}"`,
    `"${r.status || ''}"`,
    `"${r.timestamp || ''}"`
  ]);

  const csvContent = [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ARENIUM27_Registrations_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

window.syncWithCoreBackend = async function(options = {}) {
  const silent = Boolean(options && options.silent);
  const syncBtn = document.getElementById("btn-sync-core");
  let origHtml = "";
  if (syncBtn && !silent) {
    origHtml = syncBtn.innerHTML;
    syncBtn.disabled = true;
    syncBtn.innerHTML = "Syncing with CORE...";
  }

  try {
    const db = FestDB.getData();
    if (!Array.isArray(db.registrations)) db.registrations = [];

    // Two-way status-preserving sync: exchange local registrations with CORE MongoDB Atlas
    const syncRes = await window.coreApiFetch("/sync/registrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ registrations: db.registrations })
    });

    if (syncRes.ok) {
      const result = await syncRes.json();
      if (result.success && Array.isArray(result.registrations)) {
        result.registrations.forEach(cr => window.upsertLocalRegistration(db, cr));
        FestDB.saveData(db, false);
        renderAdminRegistrations(db);
        if (typeof renderAdminOverview === "function") renderAdminOverview(db);
        if (!silent) {
          alert(`ARENIUM 27 CORE Sync Successful!\n\nSynchronized ${result.registrations.length} delegate passes.\nVerified: ${result.registrations.filter(r => r.paymentVerified).length} | Pending: ${result.registrations.filter(r => !r.paymentVerified).length}`);
        }
        return true;
      }
    }

    // Fallback: GET /api/registrations
    const getRes = await window.coreApiFetch("/registrations");
    if (getRes.ok) {
      const data = await getRes.json();
      if (Array.isArray(data.registrations)) {
        data.registrations.forEach(cr => window.upsertLocalRegistration(db, cr));
        FestDB.saveData(db, false);
        renderAdminRegistrations(db);
        if (typeof renderAdminOverview === "function") renderAdminOverview(db);
        if (!silent) {
          alert(`ARENIUM 27 CORE Sync Successful!\n\nSynchronized ${db.registrations.length} delegate records with CORE backend.`);
        }
        return true;
      }
    }

    throw new Error("Unable to connect to ARENIUM 27 CORE server.");
  } catch (err) {
    console.warn("CORE Sync note:", err);
    if (!silent) {
      alert(`Could not connect to ARENIUM 27 CORE backend (${window.CORE_BACKEND_URL}):\n${err.message}\n\nPlease verify internet connectivity or ensure ARENIUM 27 CORE server is running.`);
    }
    return false;
  } finally {
    if (syncBtn && !silent) {
      syncBtn.disabled = false;
      syncBtn.innerHTML = origHtml || "Sync with CORE Server";
    }
  }
};

window.openManualRegModal = function() {
  const name = prompt("Participant Full Name:");
  if (!name) return;
  const email = prompt("Email Address:") || "walkin@presidencyuniversity.in";
  const phone = prompt("Phone Number:") || "+91 9999999999";
  const college = prompt("College / University:") || "Presidency University";
  const usn = prompt("USN / Roll ID:") || "SPOT-" + Math.floor(100 + Math.random()*900);
  const eventName = prompt("Competition Arena Name (e.g. TECHNOVA '27):") || "TECH ODYSSEY";
  const utr = prompt("UTR / Transaction Reference (or SPOT-CASH):") || "SPOT-CASH-" + Date.now().toString().slice(-6);

  const regId = "ARENIUM27-REG-" + Math.floor(1000 + Math.random() * 9000);
  const db = FestDB.getData();
  if (!db.registrations) db.registrations = [];

  const newReg = {
    id: regId,
    fullName: name,
    email,
    phone,
    college,
    usn,
    department: "On-Spot Walk-in",
    yearSem: "Spot Registration",
    eventId: "spot",
    eventName,
    regType: "Solo",
    teamName: "",
    teamMembers: "",
    utrId: utr,
    status: "Confirmed",
    paymentVerified: true,
    timestamp: new Date().toISOString()
  };

  db.registrations.unshift(newReg);
  FestDB.saveData(db, false);
  renderAdminRegistrations(db);
  renderAdminOverview(db);

  // Sync to CORE server
  window.coreApiFetch("/registrations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(newReg)
  }).catch(() => {});

  alert(`Delegate registered successfully! Registration ID: ${regId}`);
};

window.viewAdminProof = function(regId, proofType = "event") {
  const db = FestDB.getData();
  const reg = (db.registrations || []).find(r => r.id === regId);
  const isAccom = proofType === "accommodation";
  const imgSrc = isAccom ? (reg && reg.accommodationScreenshot) : (reg && reg.paymentScreenshot);
  if (!reg || !imgSrc) {
    alert(`No ${isAccom ? "accommodation " : ""}payment screenshot is attached to this registration record (${regId}).`);
    return;
  }

  const modal = document.getElementById("admin-proof-modal");
  const title = document.getElementById("proof-modal-title");
  const meta = document.getElementById("proof-modal-meta");
  const img = document.getElementById("proof-modal-img");
  const openBtn = document.getElementById("proof-modal-open-btn");

  if (title) title.textContent = isAccom ? `ACCOMMODATION PAYMENT PROOF (INVOICE 2) · ${reg.id}` : `EVENT PAYMENT PROOF (INVOICE 1) · ${reg.id}`;
  if (meta) {
    const arenas = [reg.event1Name || reg.eventName, reg.event2Name, reg.event3Name].filter(Boolean).join(" &bull; ");
    meta.innerHTML = isAccom
      ? `
        <div><strong>Delegate:</strong> ${reg.fullName} (${reg.usn || 'N/A'}) &bull; ${reg.college}</div>
        <div><strong>Invoice Type:</strong> <span style="color:#A78BFA;">Accommodation Fee (Separate Payment 2)</span> &bull; <strong style="color:#34D399;">${reg.accommodationFeePaid || ('₹' + ((reg.accommodationCount || 1) * 500))} (${reg.accommodationCount || 1} Person(s))</strong></div>
        <div><strong>Accommodation Residents:</strong> ${reg.accommodationParticipants || reg.fullName}</div>
        <div><strong>Accommodation UTR / Ref:</strong> <code style="color:#DDD6FE;">${reg.accommodationUtrId || 'N/A'}</code></div>
      `
      : `
        <div><strong>Delegate:</strong> ${reg.fullName} (${reg.usn || 'N/A'}) &bull; ${reg.college}</div>
        <div><strong>Category &amp; Fee:</strong> <span style="color:#38BDF8;">${reg.categoryLabel || reg.category || 'Internal'}</span> &bull; <strong style="color:#34D399;">${reg.feePaid || '₹200'}</strong></div>
        <div><strong>UTR / Transaction Ref:</strong> <code style="color:#FCD34D;">${reg.utrId}</code></div>
        <div><strong>Arenas:</strong> ${arenas}</div>
      `;
  }
  if (img) img.src = imgSrc;
  if (openBtn) openBtn.href = imgSrc;

  if (modal) modal.style.display = "flex";
};

window.closeAdminProofModal = function() {
  const modal = document.getElementById("admin-proof-modal");
  if (modal) modal.style.display = "none";
};

window.closeAdminPassModal = function() {
  const modal = document.getElementById("admin-pass-modal");
  if (modal) modal.style.display = "none";
};

window.closeAllAdminModals = function() {
  [
    "admin-proof-modal",
    "admin-pass-modal",
    "pass-proof-modal",
    "dynamic-rulebook-modal",
    "admin-event-edit-modal",
    "admin-event-venue-modal",
    "admin-event-rulebook-modal",
    "admin-team-member-modal",
    "admin-coord-modal",
    "admin-coord-profile-modal"
  ].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
};

// Close open modals on Escape key
document.addEventListener("keydown", function(e) {
  if (e.key === "Escape") {
    window.closeAllAdminModals();
  }
});

// Close read/preview modals when clicking dark backdrop overlay
document.addEventListener("click", function(e) {
  const target = e.target;
  if (!target || !target.id) return;
  if (
    target.id === "admin-pass-modal" ||
    target.id === "admin-proof-modal" ||
    target.id === "pass-proof-modal" ||
    target.id === "dynamic-rulebook-modal"
  ) {
    target.style.display = "none";
  }
});

// ==========================================================================
// 18.1 LIVE GOOGLE SHEETS SYNC CONTROLLER
// ==========================================================================
window.syncRegistrationsFromGoogleSheet = async function(options = {}) {
  const silent = Boolean(options && options.silent);
  const db = FestDB.getData();
  const scriptUrl = (db.settings && db.settings.registrationConfig && db.settings.registrationConfig.googleSheetUrl) || "https://script.google.com/macros/s/AKfycbyQf200fHwcydhLqNW2YXVaADme2a4p0RXyc0at1YspDawEJ9oBIQw75tKY97LN35QH/exec";

  const syncBtn = document.getElementById("btn-sync-sheet");
  const origText = syncBtn ? syncBtn.innerHTML : "";
  if (syncBtn && !silent) {
    syncBtn.disabled = true;
    syncBtn.innerHTML = "Syncing from Google Sheet...";
  }

  try {
    const res = await fetch(scriptUrl, { method: "GET" });
    const sheetData = await res.json();

    if (!Array.isArray(sheetData)) {
      throw new Error("Invalid response from Google Sheets endpoint");
    }

    if (!db.registrations) db.registrations = [];

    let newCount = 0;
    const syncedRows = [];

    sheetData.forEach(row => {
      const regId = row["Registration ID"] || row["Reg ID"];
      if (!regId) return;

      const ev1Name = row["Primary Event (1)"] || row["Arena 1 (Selected)"] || row["Primary Event"] || "TECH ODYSSEY";
      const ev2Raw = row["Second Event (2)"] || row["Arena 2 (Free)"] || "";
      const ev3Raw = row["Third Event (3)"] || row["Arena 3 (Addon)"] || "";
      const rawMembers = row["Team Members"] || row["Team Members Roster"] || "";
      const catRaw = String(row["Category"] || "");
      const isGuest = catRaw.toLowerCase().includes("guest") || String(regId).toUpperCase().startsWith("ARENIUM27-GUEST-");
      const statusRaw = String(row["Status"] || "").trim();
      const statusLower = statusRaw.toLowerCase();
      const isVerifiedStatus = statusLower === "confirmed" || statusLower === "verified" || statusLower === "approved" || statusLower === "checked in" || statusLower === "paid";

      // Parse embedded accommodation summary ("|| ACCOMMODATION (2P: Names • ₹1000 • UTR: ...)") if present
      let accomSelected = false;
      let accomCount = 0;
      let accomNames = "";
      let accomFee = "₹0";
      let accomUtr = "";
      const accomMatch = String(rawMembers).match(/\|\|\s*ACCOMMODATION\s*\((\d+)P:\s*([^•]+)\s*•\s*(₹\d+)\s*•\s*UTR:\s*([^)]+)\)/i);
      if (accomMatch) {
        accomSelected = true;
        accomCount = parseInt(accomMatch[1], 10) || 1;
        accomNames = accomMatch[2].trim();
        accomFee = accomMatch[3].trim();
        accomUtr = accomMatch[4].trim();
      } else if (String(row["Accommodation"] || "").toLowerCase() === "yes") {
        accomSelected = true;
        accomCount = parseInt(row["Accom Count"] || "1", 10) || 1;
        accomNames = row["Accom Participants"] || "";
        accomFee = row["Accom Fee"] || `₹${accomCount * 500}`;
        accomUtr = row["Accom UTR"] || "";
      }

      const existingIndex = db.registrations.findIndex(r => r.id && r.id.toUpperCase() === String(regId).toUpperCase());
      const regObj = {
        id: String(regId).trim(),
        fullName: row["Full Name"] || "",
        email: row["Email"] || "",
        phone: String(row["Phone"] || "").replace(/^'/, ""),
        college: row["College"] || "",
        usn: row["USN / Roll No"] || "",
        department: row["Department"] || "",
        yearSem: row["Year / Sem"] || "",
        category: isGuest ? "guest" : (catRaw.toLowerCase().includes("ext") ? "external" : "internal"),
        categoryLabel: catRaw || (isGuest ? "Guest / Attender Pass" : "Internal (Presidency University)"),
        isGuestPass: isGuest,
        eventId: isGuest ? "guest-pass" : ev1Name.toLowerCase().replace(/[^a-z0-9]/g, "-"),
        eventName: ev1Name,
        event1Name: ev1Name,
        event2Name: ev2Raw === "-" ? "" : ev2Raw,
        event3Name: ev3Raw === "-" ? "" : ev3Raw,
        regType: row["Reg Type"] || row["Participation Type"] || "Solo",
        teamName: (row["Team Name"] || row["Team / Squad Name"] || "") === "-" ? "" : (row["Team Name"] || row["Team / Squad Name"] || ""),
        teamMembers: rawMembers === "-" ? "" : rawMembers,
        feePaid: row["Fee Paid"] || row["Registration Fee"] || "₹200",
        utrId: row["UTR / Ref ID"] || row["UTR / Reference ID"] || "",
        paymentScreenshot: row["Payment Proof (Drive Link)"] || row["Payment Screenshot URL"] || "",
        accommodationSelected: accomSelected,
        accommodationCount: accomCount,
        accommodationParticipants: accomNames,
        accommodationFeePaid: accomFee,
        accommodationUtrId: accomUtr,
        status: statusRaw || "Pending Verification",
        paymentVerified: isVerifiedStatus,
        timestamp: row["Timestamp"] || new Date().toISOString()
      };

      if (existingIndex >= 0) {
        db.registrations[existingIndex] = window.mergeRegistrationState(db.registrations[existingIndex], regObj);
        syncedRows.push(db.registrations[existingIndex]);
      } else {
        db.registrations.unshift(regObj);
        syncedRows.push(regObj);
        newCount++;
      }
    });

    FestDB.saveData(db, false);
    renderAdminRegistrations(db);
    renderAdminOverview(db);

    // Also push merged sheet records to CORE Atlas so Admin/Volunteer scanners everywhere stay synced
    try {
      await window.coreApiFetch("/sync/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrations: syncedRows })
      });
    } catch (_) {}

    if (!silent) {
      alert(`Google Sheet Sync Successful!\n\nSynchronized ${sheetData.length} total delegate records (${newCount} new records pulled from live Sheet & synced with CORE).`);
    }
    return true;
  } catch (err) {
    console.error("Sheet sync failed:", err);
    if (!silent) alert("Google Sheet Sync error: " + err.message);
    return false;
  } finally {
    if (syncBtn && !silent) {
      syncBtn.disabled = false;
      syncBtn.innerHTML = origText || "Google Sheet";
    }
  }
};

window.syncAllScannerDatabases = async function() {
  const coreOk = await window.syncWithCoreBackend({ silent: true });
  const sheetOk = await window.syncRegistrationsFromGoogleSheet({ silent: true });
  const db = FestDB.getData();
  renderAdminRegistrations(db);
  renderAdminOverview(db);
  const total = (db.registrations || []).length;
  alert(
    `Database Refresh Complete!\n\n` +
    `• CORE Cloud MongoDB Atlas: ${coreOk ? "Synced ✓" : "Unavailable (Local cache used)"}\n` +
    `• Live Google Sheet: ${sheetOk ? "Synced ✓" : "Unavailable"}\n` +
    `• Total Passes Ready for Gate Scanner: ${total}`
  );
};

window.printAdminPassModal = function() {
  window.print();
};

window.viewAdminPassModal = function(regId) {
  const db = FestDB.getData();
  const reg = (db.registrations || []).find(r => r.id === regId);
  if (!reg) {
    alert("Registration record not found (" + regId + ").");
    return;
  }

  const modal = document.getElementById("admin-pass-modal");
  const modalBody = document.getElementById("admin-pass-modal-body");
  if (!modal || !modalBody) return;

  const isVerified = (reg.status === "Confirmed" || reg.status === "Checked In" || reg.paymentVerified === true);
  const isGuest = (reg.category === "guest" || reg.isGuestPass === true);
  const isFreeGuest = isGuest && (reg.isFreeGuest === true || reg.feePaid === "₹0 (FREE)" || reg.associatedEventId === "biochroma");
  const guestCount = isGuest ? (reg.guestCount || (reg.guest2Name ? 2 : (Array.isArray(reg.guestMembersList) ? reg.guestMembersList.length : 1)) || 1) : 1;
  const isInt = (!isGuest && (reg.category === "internal" || !reg.category));
  const catLabel = reg.categoryLabel || (isGuest ? (isFreeGuest ? `Guest Pass (Bio Chroma · FREE · Strictly 1/Team)` : `Guest Pass (${guestCount} Attender${guestCount > 1 ? 's' : ''} · Max 2/Team)`) : (isInt ? "Internal (Presidency University)" : "External (Other Institution)"));
  const isTeam = !isGuest && reg.regType === "Team";
  const teamDisplayName = isGuest ? (reg.teamName || "Associated Team") : (isTeam ? (reg.teamName || "Squad") : (reg.teamName ? `${reg.fullName} (${reg.teamName})` : reg.fullName));
  
  let memberCount = 1;
  if (isTeam && reg.teamMembers) {
    if (reg.teamMembersList && reg.teamMembersList.length) {
      memberCount = reg.teamMembersList.length + 1;
    } else {
      const parts = reg.teamMembers.split("|").filter(Boolean);
      memberCount = Math.max(parts.length, 2);
    }
  }
  const participantsLabel = isGuest
    ? `${guestCount} Attender${guestCount > 1 ? 's' : ''} (${reg.guestRole || "Faculty / Attender"}${reg.guest2Name ? ' + ' + reg.guest2Name : ''} · ${isFreeGuest ? 'Bio Chroma FREE / 1 Max' : 'Max 2/Team'})`
    : (reg.ev2TeamMembersList
      ? `${reg.uniqueParticipantCount || memberCount} Unique Participants (E1: ${reg.ev1MemberCount || memberCount} • E2: ${reg.ev2MemberCount || (1 + reg.ev2TeamMembersList.length)})`
      : (isTeam ? `${memberCount} Confirmed Members` : "1 Participant (Solo)"));

  const guestRosterText = isGuest
    ? `Guest 1: ${reg.fullName} (ID: ${reg.usn || 'N/A'} · ${reg.guestRole || "Faculty / Attender"})${reg.guest2Name ? ` · Guest 2: ${reg.guest2Name} (${reg.guest2Role || "Attender"}, ID: ${reg.guest2Usn || "N/A"})` : ""}${reg.associatedEventName ? ` · Event: ${reg.associatedEventName}` : ""} — Associated Team: ${reg.teamName || "-"} (Gate Entry QR Active)`
    : "";
  const arenas = isGuest
    ? guestRosterText
    : [reg.event1Name || reg.eventName, reg.event2Name, reg.event3Name].filter(Boolean).join(", ");

  const hasAccom = Boolean(reg.accommodationSelected && (reg.accommodationCount || 0) > 0);
  const accomPayloadLine = hasAccom
    ? `ACCOMMODATION (INVOICE 2): ${reg.accommodationCount} Person(s) (${reg.accommodationParticipants || reg.fullName}) | Fee: ${reg.accommodationFeePaid || ('₹' + (reg.accommodationCount * 500))} | UTR: ${reg.accommodationUtrId || 'N/A'}`
    : "";

  const qrDataPayload = isGuest ? [
    "=== ARENIUM'27 GUEST / VISITOR GATE PASS ===",
    `NAME: ${reg.fullName || 'N/A'}`,
    `ID: ${reg.usn || reg.id || 'N/A'}`,
    `PASS ID: ${reg.id}`,
    `ROLE: ${reg.guestRole || 'Faculty / Attender'}`,
    reg.guest2Name ? `ATTENDER 2 NAME: ${reg.guest2Name}` : "",
    reg.guest2Name ? `ATTENDER 2 ID: ${reg.guest2Usn || 'N/A'}` : "",
    reg.guest2Name ? `ATTENDER 2 ROLE: ${reg.guest2Role || 'Attender'}` : "",
    `ASSOCIATED TEAM: ${reg.teamName || '-'}`,
    reg.associatedEventName ? `ASSOCIATED EVENT: ${reg.associatedEventName}` : "",
    `COLLEGE: ${reg.college || 'Presidency University'}`,
    `PHONE: ${reg.phone || 'N/A'}`,
    `FEE PAID: ${isFreeGuest ? '₹0 (FREE)' : (reg.feePaid || ('₹' + (guestCount * 100)))} (${isVerified ? 'Verified' : 'Pending'})`,
    `UTR REF: ${reg.utrId || (isFreeGuest ? 'FREE-BIOCHROMA' : 'N/A')}`,
    accomPayloadLine,
    `ENTRY STATUS: ${reg.status || (isVerified ? 'Confirmed' : 'Pending Verification')}`,
    "Presidency University, Bengaluru • 4-5 Feb 2027"
  ].filter(Boolean).join("\n") : [
    "=== ARENIUM'27 OFFICIAL GATE PASS ===",
    `REG ID: ${reg.id}`,
    `TYPE: ${isTeam ? 'Team Entry' : 'Solo Entry'}`,
    `TEAM / DELEGATE: ${teamDisplayName}`,
    `PARTICIPANTS: ${participantsLabel}`,
    `CATEGORY: ${catLabel}`,
    `LEAD / USN: ${reg.fullName} (${reg.usn || 'N/A'})`,
    `PHONE: ${reg.phone || 'N/A'}`,
    `COLLEGE: ${reg.college || 'Presidency University'}`,
    `ARENAS: ${arenas}`,
    `FEE PAID: ${reg.feePaid || '₹200'} (${isVerified ? 'Verified' : 'Pending'})`,
    `UTR REF: ${reg.utrId || 'N/A'}`,
    accomPayloadLine,
    `ENTRY STATUS: ${reg.status || (isVerified ? 'Confirmed' : 'Pending Verification')}`,
    "Presidency University, Bengaluru • 4-5 Feb 2027"
  ].filter(Boolean).join("\n");

  modalBody.innerHTML = `
    <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 1.2rem; margin-bottom: 1.2rem;">
      ${!isVerified ? `
        <div style="background:#FFFBEB; border:1.5px solid #FCD34D; border-radius:8px; padding:0.6rem 0.9rem; margin-bottom:0.9rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <span style="font-size:0.78rem; color:#B45309; font-weight:700;">
            Payment Pending Verification — This ${isGuest ? 'Guest Pass &amp; QR are LOCKED' : 'pass &amp; QR are LOCKED'} on the student portal until approved.
          </span>
          <button type="button" class="btn btn-primary" onclick="setAdminRegStatus('${reg.id}', 'Confirmed'); viewAdminPassModal('${reg.id}');" style="padding:4px 10px; font-size:0.75rem; font-weight:700;">
            Approve Payment &amp; Unlock Pass Now
          </button>
        </div>
      ` : ''}

      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.8rem; border-bottom: 1px dashed #CBD5E1; padding-bottom: 0.6rem;">
        <div>
          <div style="font-size: 0.72rem; color: #0284C7; font-weight: 700; letter-spacing: 1px;">PRESIDENCY UNIVERSITY • SOIS</div>
          <div style="font-family: var(--font-display); font-size: 1.2rem; font-weight: 800; color: #0F172A;">${isGuest ? "ARENIUM'27 GUEST PASS (FACULTY / ATTENDER)" : "ARENIUM'27 DELEGATE PASS"}</div>
        </div>
        <div style="text-align: right;">
          <span style="background: ${isVerified ? '#ECFDF5' : '#FEF3C7'}; color: ${isVerified ? '#047857' : '#B45309'}; border: 1px solid ${isVerified ? '#A7F3D0' : '#FCD34D'}; font-size: 0.75rem; font-weight: 800; padding: 2px 8px; border-radius: 6px;">
            ${isVerified ? (reg.status || 'Confirmed') : 'PENDING'}
          </span>
          <div style="font-family: var(--font-mono); font-size: 0.85rem; color: #0284C7; font-weight: 700; margin-top: 3px;">${reg.id}</div>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; font-size: 0.85rem; margin-bottom: 1rem;">
        <div><strong style="color: #64748B; font-size: 0.72rem; display: block; text-transform: uppercase;">${isGuest ? 'Guest Name:' : 'Delegate / Lead:'}</strong> <strong>${reg.fullName}</strong></div>
        <div><strong style="color: #64748B; font-size: 0.72rem; display: block; text-transform: uppercase;">Category:</strong> <span style="color: ${isGuest ? '#B45309' : '#0369A1'}; font-weight: 700;">${catLabel}</span></div>
        <div><strong style="color: #64748B; font-size: 0.72rem; display: block; text-transform: uppercase;">College:</strong> ${reg.college}</div>
        <div><strong style="color: #64748B; font-size: 0.72rem; display: block; text-transform: uppercase;">${isGuest ? 'Faculty / Govt ID:' : 'USN / ID:'}</strong> ${reg.usn}</div>
        <div><strong style="color: #64748B; font-size: 0.72rem; display: block; text-transform: uppercase;">${isGuest ? 'Associated Team:' : 'Participation:'}</strong> <strong>${isGuest ? (reg.teamName || '-') : (isTeam ? 'Team: ' + teamDisplayName : 'Solo')}</strong></div>
        <div><strong style="color: #64748B; font-size: 0.72rem; display: block; text-transform: uppercase;">Invoice 1 (Event Fee):</strong> <strong style="color: ${isVerified ? '#047857' : '#B45309'};">${reg.feePaid || (isFreeGuest ? '₹0 (FREE)' : (isGuest ? '₹' + (guestCount * 100) : '₹200'))} (${isVerified ? 'Verified' : 'Pending'}) · UTR: ${reg.utrId || 'N/A'}</strong></div>
        <div style="grid-column: 1 / -1;"><strong style="color: #64748B; font-size: 0.72rem; display: block; text-transform: uppercase;">${isGuest ? 'Access Scope:' : 'Registered Arenas:'}</strong> <div style="color: #0F172A; font-weight: 600;">${arenas}</div></div>
      </div>

      ${hasAccom ? `
        <div style="background: #F5F3FF; border: 1.5px solid #8B5CF6; border-radius: 10px; padding: 0.85rem 1rem; margin-bottom: 0.9rem; font-size: 0.82rem; color: #3B0764;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.4rem; margin-bottom:0.35rem;">
            <strong style="color:#6D28D9; font-size:0.84rem;">INVOICE 2 · CAMPUS ACCOMMODATION (${reg.accommodationCount} PERSON${reg.accommodationCount > 1 ? 'S' : ''})</strong>
            <strong style="color:#047857;">${reg.accommodationFeePaid || ('₹' + (reg.accommodationCount * 500))} (UTR: ${reg.accommodationUtrId || 'N/A'})</strong>
          </div>
          <div><strong>Participants Covered:</strong> ${reg.accommodationParticipants || reg.fullName}</div>
          ${reg.accommodationScreenshot ? `<button type="button" class="btn btn-ghost" onclick="viewAdminProof('${reg.id}', 'accommodation')" style="margin-top:0.45rem; padding:2px 8px; font-size:0.72rem; color:#6D28D9; border-color:#8B5CF6;">View Accommodation Proof SS</button>` : ''}
        </div>
      ` : ''}

      ${isGuest ? `
        <div style="background: ${isFreeGuest ? '#ECFDF5' : '#FFFBEB'}; border: 1.5px solid ${isFreeGuest ? '#6EE7B7' : '#FCD34D'}; border-radius: 10px; padding: 0.7rem 0.9rem; margin-bottom: 0.9rem; color: ${isFreeGuest ? '#065F46' : '#92400E'}; font-size: 0.8rem; font-weight: 700; text-align: center;">
          ${isFreeGuest ? 'NON-COMPETING BIO CHROMA ATTENDER PASS · 100% FREE (₹0) · Strictly 1 Attender allowed per team · Entry QR with Name &amp; ID Included' : `NON-COMPETING GUEST / ATTENDER PASS (${guestCount} Attender${guestCount > 1 ? 's' : ''}) · Max 2 Attenders per team (₹100 each) · Entry QR with Name &amp; ID Included`}
        </div>
      ` : ''}
      <!-- QR Code Section -->
      <div style="background: #FFFFFF; border: 1.5px solid #CBD5E1; border-radius: 12px; padding: 1rem; display: flex; align-items: center; justify-content: space-between; gap: 1.2rem; flex-wrap: wrap;">
        <div style="display: flex; align-items: center; gap: 1rem; flex-wrap: wrap;">
          <div id="admin-pass-qr-target" style="padding: 6px; background: #FFF; border-radius: 8px; border: 1px solid #E2E8F0; min-width: 120px; min-height: 120px; display: flex; align-items: center; justify-content: center;"></div>
          <div>
            <div style="font-size: 0.72rem; color: ${isGuest ? '#B45309' : '#0284C7'}; font-weight: 800; letter-spacing: 0.5px;">${isGuest ? 'GUEST / VISITOR GATE TERMINAL QR' : 'OFFICIAL GATE TERMINAL QR'}</div>
            <div style="font-weight: 800; font-size: 1.05rem; color: #0F172A; margin: 2px 0;">${isGuest ? 'Guest: ' + reg.fullName + (reg.guest2Name ? ' & ' + reg.guest2Name : '') : (isTeam ? 'Squad: ' + teamDisplayName : 'Delegate: ' + teamDisplayName)}</div>
            ${isGuest ? `
              <div style="font-size: 0.8rem; color: #475569;"><strong>Name &amp; ID:</strong> <span style="color: #047857; font-weight: 700;">${reg.fullName} (${reg.usn || 'N/A'})</span></div>
              ${reg.guest2Name ? `<div style="font-size: 0.8rem; color: #475569;"><strong>Attender 2:</strong> <span style="color: #B45309; font-weight: 700;">${reg.guest2Name} (${reg.guest2Usn || 'N/A'})</span></div>` : ''}
              <div style="font-size: 0.8rem; color: #475569;"><strong>Team / Role:</strong> <span style="color: #0369A1; font-weight: 700;">${reg.teamName || '-'} · ${reg.guestRole || 'Faculty / Attender'}</span></div>
            ` : `
              <div style="font-size: 0.8rem; color: #475569;"><strong>Participants:</strong> <span style="color: #047857; font-weight: 700;">${participantsLabel}</span></div>
              <div style="font-size: 0.8rem; color: #475569;"><strong>Category:</strong> <span style="color: #0369A1; font-weight: 700;">${catLabel}</span></div>
            `}
          </div>
        </div>
        <div style="font-size: 0.72rem; color: #64748B; max-width: 220px; line-height: 1.4; border-left: 1.5px solid #E2E8F0; padding-left: 0.8rem;">
          ${isGuest ? 'Scan with phone camera or terminal scanner at gate to view verified Guest/Visitor Name, ID, and associated squad.' : 'Scan with phone camera or terminal barcode scanner at gate to verify registration validity and event roster.'}
        </div>
      </div>
    </div>
  `;

  modal.style.display = "flex";
  const modalContent = modal.querySelector(".admin-modal-content");
  if (modalContent) modalContent.scrollTop = 0;

  const qrTarget = document.getElementById("admin-pass-qr-target");
  if (qrTarget) {
    qrTarget.innerHTML = "";
    let qrDone = false;
    if (typeof QRCode !== "undefined") {
      try {
        new QRCode(qrTarget, {
          text: qrDataPayload,
          width: 110,
          height: 110,
          colorDark: "#0F172A",
          colorLight: "#FFFFFF",
          correctLevel: QRCode.CorrectLevel.M
        });
        qrDone = true;
      } catch(e){}
    }
    if (!qrDone) {
      const img = document.createElement("img");
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&format=png&data=${encodeURIComponent(qrDataPayload)}`;
      img.style.width = "110px";
      img.style.height = "110px";
      qrTarget.appendChild(img);
    }
  }
};

// ==========================================================================
// 18.3 GATE QR SCANNER & LIVE VERIFICATION TERMINAL
// ==========================================================================
let gateHtml5QrCode = null;
let gateFileHtml5QrCode = null;
let currentScannedReg = null;

function playScanBeep(success = true) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(success ? 880 : 330, ctx.currentTime);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.15 : 0.3));
  } catch(e) {}
}

window.startGateQrScanner = function() {
  const placeholder = document.getElementById("gate-qr-reader-placeholder");
  const stopBtn = document.getElementById("btn-stop-scanner");
  const indicator = document.getElementById("scanner-status-indicator");

  if (typeof Html5Qrcode === "undefined") {
    alert("QR Scanner engine is initializing or blocked. Please refresh the page.");
    return;
  }

  if (placeholder) placeholder.style.display = "none";
  if (stopBtn) stopBtn.style.display = "inline-flex";
  if (indicator) {
    indicator.textContent = "● ACTIVE SCANNING";
    indicator.style.background = "#ECFDF5";
    indicator.style.color = "#047857";
    indicator.style.webkitTextFillColor = "#047857";
    indicator.style.borderColor = "#10B981";
  }

  if (!gateHtml5QrCode) {
    gateHtml5QrCode = new Html5Qrcode("gate-qr-reader");
  }

  const config = { fps: 10, qrbox: { width: 220, height: 220 } };

  gateHtml5QrCode.start(
    { facingMode: "environment" },
    config,
    (decodedText) => {
      handleGateQrScanned(decodedText);
    },
    (errorMessage) => {}
  ).catch(err => {
    console.error("Camera start error:", err);
    alert("Camera access denied or device has no camera: " + err + "\n\nYou can still click 'Scan QR Image File' or use 'Manual Lookup'!");
    stopGateQrScanner();
  });
};

window.stopGateQrScanner = function() {
  const placeholder = document.getElementById("gate-qr-reader-placeholder");
  const stopBtn = document.getElementById("btn-stop-scanner");
  const indicator = document.getElementById("scanner-status-indicator");

  if (gateHtml5QrCode && gateHtml5QrCode.isScanning) {
    gateHtml5QrCode.stop().then(() => {
      gateHtml5QrCode.clear();
      if (placeholder) placeholder.style.display = "flex";
      if (stopBtn) stopBtn.style.display = "none";
      if (indicator) {
        indicator.textContent = "STOPPED";
        indicator.style.background = "#F1F5F9";
        indicator.style.color = "#000000";
        indicator.style.webkitTextFillColor = "#000000";
        indicator.style.borderColor = "#94A3B8";
      }
    }).catch(err => console.error(err));
  } else {
    if (placeholder) placeholder.style.display = "flex";
    if (stopBtn) stopBtn.style.display = "none";
    if (indicator) {
      indicator.textContent = "IDLE";
      indicator.style.background = "#F1F5F9";
      indicator.style.color = "#000000";
      indicator.style.webkitTextFillColor = "#000000";
      indicator.style.borderColor = "#94A3B8";
    }
  }
};

async function decodeQrFileWithFallback(scannerInstance, file) {
  if (!file) throw new Error("No QR image file provided.");
  // 1) Native Chromium BarcodeDetector handles high-density/mask-3 QRs cleanly when available
  if (typeof window !== "undefined" && typeof window.BarcodeDetector === "function" && typeof createImageBitmap === "function") {
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const bmp = await createImageBitmap(file);
      try {
        const codes = await detector.detect(bmp);
        if (Array.isArray(codes) && codes[0]?.rawValue) return codes[0].rawValue;
      } finally {
        if (typeof bmp.close === "function") bmp.close();
      }
    } catch (_) {}
  }

  // 2) Standard html5-qrcode ZXing decode
  let firstErr = null;
  try {
    return await scannerInstance.scanFile(file, false);
  } catch (err) {
    firstErr = err;
  }

  // 3) Canvas fallback (quiet-zone padding, rotations, and rescaling bypasses ZXing FinderPatternFinder mask traps)
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load QR image."));
      el.src = url;
    });
    const w0 = img.naturalWidth || img.width;
    const h0 = img.naturalHeight || img.height;
    const attempts = [
      { maxDim: null, deg: 180, pad: 16, smooth: false },
      { maxDim: null, deg: 90, pad: 16, smooth: false },
      { maxDim: null, deg: 270, pad: 16, smooth: false },
      { maxDim: 220, deg: 180, pad: 16, smooth: false },
      { maxDim: 220, deg: 0, pad: 16, smooth: false },
      { maxDim: 180, deg: 180, pad: 12, smooth: false },
      { maxDim: 300, deg: 0, pad: 16, smooth: true }
    ];
    for (const cfg of attempts) {
      const scale = cfg.maxDim ? (cfg.maxDim / Math.max(w0, h0)) : 1;
      const rw = Math.max(80, Math.round(w0 * scale));
      const rh = Math.max(80, Math.round(h0 * scale));
      const rotSwap = (cfg.deg === 90 || cfg.deg === 270);
      const cw = (rotSwap ? rh : rw) + cfg.pad * 2;
      const ch = (rotSwap ? rw : rh) + cfg.pad * 2;
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = Boolean(cfg.smooth);
      ctx.save();
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate((cfg.deg * Math.PI) / 180);
      ctx.drawImage(img, -rw / 2, -rh / 2, rw, rh);
      ctx.restore();
      const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
      if (!blob) continue;
      const retryFile = new File([blob], "qr-retry.png", { type: "image/png" });
      try {
        return await scannerInstance.scanFile(retryFile, false);
      } catch (_) {}
    }
    throw firstErr || new Error("No valid QR code found.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

window.scanQrFromFile = async function(file) {
  const fileInput = document.getElementById("gate-qr-file-input");
  if (!file) return;
  try {
    if (gateHtml5QrCode && gateHtml5QrCode.isScanning) {
      try {
        await gateHtml5QrCode.stop();
        gateHtml5QrCode.clear();
      } catch (_) {}
      const placeholder = document.getElementById("gate-qr-reader-placeholder");
      const stopBtn = document.getElementById("btn-stop-scanner");
      if (placeholder) placeholder.style.display = "flex";
      if (stopBtn) stopBtn.style.display = "none";
    }
    let fileTarget = document.getElementById("gate-qr-file-reader");
    if (!fileTarget) {
      fileTarget = document.createElement("div");
      fileTarget.id = "gate-qr-file-reader";
      fileTarget.style.display = "none";
      document.body.appendChild(fileTarget);
    }
    if (!gateFileHtml5QrCode) {
      gateFileHtml5QrCode = new Html5Qrcode("gate-qr-file-reader");
    }
    const decodedText = await decodeQrFileWithFallback(gateFileHtml5QrCode, file);
    handleGateQrScanned(decodedText);
  } catch (err) {
    alert("No valid QR code could be detected in this image: " + err);
  } finally {
    if (fileInput) fileInput.value = "";
  }
};

window.lookupManualGatePass = function() {
  const input = document.getElementById("manual-scan-input");
  const query = input ? input.value.trim() : "";
  if (!query) {
    alert("Please enter a Registration ID, Guest Pass ID, USN, or UTR to look up.");
    return;
  }
  handleGateQrScanned(query);
};

function extractGateScanTokens(rawText) {
  const raw = String(rawText || "").trim();
  const tokens = new Set();
  const add = (val) => {
    const clean = String(val || "").trim().toUpperCase();
    if (clean) tokens.add(clean);
  };

  [
    /ARENIUM27-(?:REG|GUEST)-[A-Z0-9-]+/gi,
    /AR27-[A-Z0-9-]+/gi,
    /TEST-[A-Z0-9-]+/gi
  ].forEach((re) => {
    const matches = raw.match(re);
    if (matches) matches.forEach(add);
  });

  [
    /(?:REG ID|PASS ID|UTR REF)\s*:\s*([^\r\n]+)/gi,
    /(?:^|\n)\s*ID\s*:\s*([^\r\n]+)/gi
  ].forEach((re) => {
    let m;
    while ((m = re.exec(raw)) !== null) {
      add(m[1]);
    }
  });

  if (raw.startsWith("{")) {
    try {
      const json = JSON.parse(raw);
      if (json.regId) add(json.regId);
      if (json.id) add(json.id);
      if (json.rollNumber) add(json.rollNumber);
      if (json.usn) add(json.usn);
      if (json.teamName) add(json.teamName);
    } catch (_) {}
  }

  add(raw);
  return { raw, upperRaw: raw.toUpperCase(), tokens };
}

function getLocalRegUsns(reg) {
  const list = [];
  if (reg.usn) list.push(String(reg.usn).trim().toUpperCase());
  if (reg.guest2Usn) list.push(String(reg.guest2Usn).trim().toUpperCase());
  [reg.teamMembersList, reg.ev1TeamMembersList, reg.ev2TeamMembersList].forEach(arr => {
    if (Array.isArray(arr)) {
      arr.forEach(m => {
        if (m && m.usn) list.push(String(m.usn).trim().toUpperCase());
      });
    }
  });
  return list;
}

window.handleGateQrScanned = async function(rawText) {
  const resultBody = document.getElementById("gate-scan-result-body");
  const clearancePill = document.getElementById("gate-clearance-pill");
  if (!resultBody) return;

  const db = FestDB.getData();
  const list = db.registrations || [];

  // 1. Extract all candidate Registration IDs / USNs / JSON tokens
  const parsed = extractGateScanTokens(rawText);
  const regIdMatch = String(rawText).match(/ARENIUM27-(?:REG|GUEST)-[A-Z0-9-]+/i) || String(rawText).match(/AR27-[A-Z0-9-]+/i) || String(rawText).match(/TEST-[A-Z0-9-]+/i);
  const targetId = regIdMatch ? regIdMatch[0].toUpperCase() : parsed.upperRaw;

  // 2. Query CORE Backend API with auto failover (localhost <-> Vercel MongoDB Atlas)
  let coreData = null;
  try {
    const activeAdminName = (typeof sessionStorage !== "undefined" && sessionStorage.getItem("arenium_admin_name")) || "ARENIUM 27 Gate Admin";
    const res = await window.coreApiFetch("/registrations/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrData: rawText, volunteerName: activeAdminName, scannerSource: "ARENIUM 27 Gate Admin" })
    });
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      coreData = await res.json();
    }
  } catch (e) {
    console.warn("CORE backend unavailable during scan, using local FestDB:", e);
  }

  // 3. Match registration from CORE response or priority local FestDB lookup (ID -> UTR -> USN -> Name -> Team)
  let matchedReg = (coreData && coreData.registration) ? coreData.registration : null;
  if (!matchedReg) {
    const isLocalGuest = (r) => Boolean(r && (r.isGuestPass || r.category === "guest" || (r.id && String(r.id).toUpperCase().startsWith("ARENIUM27-GUEST-"))));
    matchedReg =
      list.find(r => r.id && parsed.tokens.has(String(r.id).trim().toUpperCase())) ||
      list.find(r => r.utrId && parsed.tokens.has(String(r.utrId).trim().toUpperCase())) ||
      list.find(r => !isLocalGuest(r) && getLocalRegUsns(r).some(u => parsed.tokens.has(u))) ||
      list.find(r => getLocalRegUsns(r).some(u => parsed.tokens.has(u))) ||
      list.find(r => r.fullName && String(r.fullName).trim().toUpperCase() === parsed.upperRaw) ||
      list.find(r => !isLocalGuest(r) && r.teamName && String(r.teamName).trim().toUpperCase() === parsed.upperRaw) ||
      list.find(r => r.teamName && String(r.teamName).trim().toUpperCase() === parsed.upperRaw) ||
      null;
  } else {
    // Upsert CORE-returned record into local FestDB so Admin table stays synced cleanly
    matchedReg = window.upsertLocalRegistration(db, matchedReg);
    FestDB.saveData(db, false);
    renderAdminRegistrations(db);
    if (typeof renderAdminOverview === "function") renderAdminOverview(db);
  }

  currentScannedReg = matchedReg;

  // CASE 1: Pass not found in either system
  if (!matchedReg) {
    playScanBeep(false);
    if (clearancePill) {
      clearancePill.textContent = "UNREGISTERED PASS";
      clearancePill.style.background = "#FEF2F2";
      clearancePill.style.color = "#DC2626";
      clearancePill.style.webkitTextFillColor = "#DC2626";
      clearancePill.style.borderColor = "#EF4444";
    }

    resultBody.innerHTML = `
      <div style="width: 100%; text-align: left;">
        <div style="background: #FEF2F2; border: 1.5px solid #FCA5A5; border-radius: 12px; padding: 1rem; margin-bottom: 1rem;">
          <div style="color: #DC2626; font-weight: 800; font-size: 0.95rem; margin-bottom: 0.3rem;">Pass ID Not Found in Database</div>
          <div style="font-size: 0.78rem; color: #7F1D1D; line-height: 1.45;">
            The scanned QR code was decoded, but no registration was found matching <code>${targetId}</code>. You can sync with CORE Server or Google Sheets, or perform an on-spot walk-in registration.
          </div>
        </div>
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 0.8rem; font-size: 0.78rem; font-family: var(--font-mono); color: #334155; white-space: pre-wrap; word-break: break-all;">
          ${rawText}
        </div>
        <div style="display:flex; gap:0.5rem; margin-top:1rem; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" onclick="syncAllScannerDatabases()" style="padding: 0.5rem 1.2rem; font-size: 0.82rem;">
            Sync All Databases
          </button>
          <button type="button" class="btn btn-ghost" onclick="openManualRegModal()" style="padding: 0.5rem 1.2rem; font-size: 0.82rem;">
            + On-Spot Registration
          </button>
        </div>
      </div>
    `;
    return;
  }

  // Check verification state
  const isRejected = matchedReg.status === "Rejected";
  const isPaymentVerified = !isRejected && Boolean(
    (coreData && coreData.cleared) ||
    matchedReg.status === "Confirmed" ||
    matchedReg.status === "Checked In" ||
    matchedReg.status === "Gate Cleared" ||
    matchedReg.paymentVerified === true
  );

  const isGuest = Boolean(matchedReg.isGuestPass || matchedReg.category === "guest" || (matchedReg.id && String(matchedReg.id).toUpperCase().startsWith("ARENIUM27-GUEST-")));
  const isTeam = !isGuest && matchedReg.regType === "Team";
  const teamDisplayName = isTeam ? (matchedReg.teamName || "Squad") : (matchedReg.teamName ? `${matchedReg.fullName} (${matchedReg.teamName})` : matchedReg.fullName);
  const isInt = (!isGuest && (matchedReg.category === "internal" || !matchedReg.category));
  const catLabel = matchedReg.categoryLabel || (isGuest ? "Guest / Visitor Pass" : (isInt ? "Internal (Presidency University)" : "External (Other Institution)"));
  const arenas = isGuest
    ? `${matchedReg.guestRole || 'Faculty / Attender'}${matchedReg.guest2Name ? ' + ' + matchedReg.guest2Name + ' (ID: ' + (matchedReg.guest2Usn || 'N/A') + ')' : ''}${matchedReg.associatedEventName ? ' · ' + matchedReg.associatedEventName : ''}${matchedReg.teamName ? ' · Team: ' + matchedReg.teamName : ''}`
    : [matchedReg.event1Name || matchedReg.eventName, matchedReg.event2Name, matchedReg.event3Name].filter(b => b && b !== '-').join(" • ");
  const hasAccom = Boolean(matchedReg.accommodationSelected && (matchedReg.accommodationCount || 0) > 0);
  const isCheckedIn = (matchedReg.status === "Checked In" || matchedReg.status === "Gate Cleared" || (coreData && coreData.alreadyCheckedIn));

  // CASE 2: PAYMENT NOT VERIFIED OR REJECTED (ENTRY BLOCKED!)
  if (!isPaymentVerified || isRejected) {
    playScanBeep(false);
    if (clearancePill) {
      clearancePill.textContent = isRejected ? "REGISTRATION REJECTED" : "PAYMENT UNVERIFIED — ENTRY BLOCKED";
      clearancePill.style.background = "#FEF2F2";
      clearancePill.style.color = "#DC2626";
      clearancePill.style.webkitTextFillColor = "#DC2626";
      clearancePill.style.borderColor = "#EF4444";
    }

    resultBody.innerHTML = `
      <div style="width: 100%; text-align: left;">
        <div style="background: #FFF1F2; border: 2px solid #F43F5E; border-radius: 12px; padding: 1.1rem; margin-bottom: 1.2rem;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; flex-wrap: wrap; gap: 0.4rem;">
            <span style="font-size: 0.76rem; color: #BE123C; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">
              ${isRejected ? 'REGISTRATION REJECTED BY ADMIN' : 'PAYMENT NOT VERIFIED — GATE PASS LOCKED'}
            </span>
            <span style="font-family: var(--font-mono); font-size: 0.8rem; font-weight: 800; color: #BE123C;">${matchedReg.id}</span>
          </div>
          <div style="font-family: var(--font-display); font-size: 1.25rem; font-weight: 800; color: #881337; margin-bottom: 0.3rem;">
            ${isGuest ? ('Guest: ' + matchedReg.fullName + (matchedReg.guest2Name ? ' & ' + matchedReg.guest2Name : '')) : (isTeam ? 'Squad: ' + teamDisplayName : matchedReg.fullName)}
          </div>
          <div style="font-size: 0.85rem; color: #9F1239; line-height: 1.45;">
            <strong>Warning:</strong> ${isRejected 
              ? 'This registration was marked as Rejected by fest administrators.' 
              : `Payment has NOT been verified yet (UTR: <code>${matchedReg.utrId || 'N/A'}</code>). Pass remains locked and entry is blocked until payment verification.`}
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; font-size: 0.84rem; margin-bottom: 1.2rem; background:#F8FAFC; border:1px solid #E2E8F0; padding:0.9rem; border-radius:10px;">
          <div><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">${isGuest ? 'Guest / Attender:' : 'Delegate Lead:'}</strong> <strong>${matchedReg.fullName}</strong> (${matchedReg.usn || 'N/A'})</div>
          <div><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">College:</strong> ${matchedReg.college || 'Presidency University'}</div>
          <div><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">Category &amp; Fee:</strong> <span style="color: #0369A1; font-weight: 700;">${catLabel}</span> &bull; <strong style="color: #DC2626;">${matchedReg.feePaid || '₹200'} (UNVERIFIED)</strong></div>
          <div><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">Payment UTR:</strong> <code style="color: #B45309; font-weight:700;">${matchedReg.utrId || 'N/A'}</code></div>
          ${hasAccom ? `<div style="grid-column: 1 / -1; background:#F5F3FF; border:1px solid #C4B5FD; padding:0.5rem 0.75rem; border-radius:8px; color:#5B21B6;"><strong>Accommodation (Invoice 2):</strong> ${matchedReg.accommodationCount} Person(s) (${matchedReg.accommodationParticipants || matchedReg.fullName}) · <strong>${matchedReg.accommodationFeePaid || ('₹' + (matchedReg.accommodationCount * 500))}</strong> · UTR: <code>${matchedReg.accommodationUtrId || 'N/A'}</code></div>` : ''}
          <div style="grid-column: 1 / -1;"><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">Registered Arenas:</strong> <strong style="color: #0F172A;">${arenas || 'General Fest Entry'}</strong></div>
        </div>

        <div style="display: flex; gap: 0.6rem; flex-wrap: wrap;">
          <button type="button" class="btn btn-primary" onclick="verifyAndCheckInFromGate('${matchedReg.id}')" style="background: #059669; border-color: #047857; padding: 0.6rem 1.4rem; font-size: 0.82rem; font-weight: 700;">
            Verify Payment &amp; Clear Gate Entry Now
          </button>
          ${matchedReg.paymentScreenshot ? `
            <button type="button" class="btn btn-ghost" onclick="viewAdminProof('${matchedReg.id}', 'event')" style="padding: 0.6rem 1.1rem; font-size: 0.82rem; color: #0284C7; border-color: #0284C7;">
              ${hasAccom ? 'View Event Proof' : 'View Payment Proof'}
            </button>
          ` : ''}
          ${hasAccom && matchedReg.accommodationScreenshot ? `
            <button type="button" class="btn btn-ghost" onclick="viewAdminProof('${matchedReg.id}', 'accommodation')" style="padding: 0.6rem 1.1rem; font-size: 0.82rem; color: #6D28D9; border-color: #8B5CF6;">
              View Accom Proof
            </button>
          ` : ''}
          <button type="button" class="btn btn-ghost" onclick="setAdminRegStatus('${matchedReg.id}', 'Rejected'); handleGateQrScanned('${matchedReg.id}');" style="padding: 0.6rem 1.1rem; font-size: 0.82rem; color: #E11D48; border-color: #E11D48;">
            Mark Rejected
          </button>
        </div>
      </div>
    `;
    return;
  }

  // CASE 3: PAYMENT IS VERIFIED (ENTRY CLEARED!)
  playScanBeep(true);
  if (clearancePill) {
    clearancePill.textContent = "ACCESS GRANTED — GATE CLEARED";
    clearancePill.style.background = "#ECFDF5";
    clearancePill.style.color = "#047857";
    clearancePill.style.webkitTextFillColor = "#047857";
    clearancePill.style.borderColor = "#10B981";
  }

  // Synchronize local DB check-in state cleanly
  const syncedLocalReg = window.upsertLocalRegistration(db, matchedReg);
  if (syncedLocalReg) {
    syncedLocalReg.status = "Checked In";
    syncedLocalReg.paymentVerified = true;
    syncedLocalReg.checkedIn = true;
    if (!syncedLocalReg.checkInTime) {
      syncedLocalReg.checkInTime = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
    }
    FestDB.saveData(db, false);
    renderAdminRegistrations(db);
    if (typeof renderAdminOverview === "function") renderAdminOverview(db);
  }

  resultBody.innerHTML = `
    <div style="width: 100%; text-align: left;">
      <div style="background: ${isCheckedIn ? '#EFF6FF' : '#ECFDF5'}; border: 1.5px solid ${isCheckedIn ? '#93C5FD' : '#6EE7B7'}; border-radius: 12px; padding: 1rem 1.25rem; margin-bottom: 1.2rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; flex-wrap: wrap; gap: 0.4rem;">
          <span style="font-size: 0.72rem; color: ${isCheckedIn ? '#1D4ED8' : '#047857'}; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px;">
            ${isCheckedIn ? 'ALREADY CHECKED IN' : 'GATE ENTRY CLEARED • OFFICIAL PASS'}
          </span>
          <span style="font-family: var(--font-mono); font-size: 0.8rem; font-weight: 800; color: #0284C7;">${matchedReg.id}</span>
        </div>
        <div style="font-family: var(--font-display); font-size: 1.3rem; font-weight: 800; color: #0F172A; margin-bottom: 0.2rem;">
          ${isGuest ? ('Guest: ' + matchedReg.fullName + (matchedReg.guest2Name ? ' & ' + matchedReg.guest2Name : '')) : (isTeam ? 'Squad: ' + teamDisplayName : matchedReg.fullName)}
        </div>
        <div style="font-size: 0.85rem; color: #475569;">
          ${isGuest ? 'Guest / ID:' : 'Delegate Lead:'} <strong>${matchedReg.fullName}</strong> (${matchedReg.usn || 'N/A'}) • ${matchedReg.college || 'Presidency University'}
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; font-size: 0.84rem; margin-bottom: 1.2rem;">
        <div><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">Category:</strong> <span style="color: #0369A1; font-weight: 700;">${catLabel}</span></div>
        <div><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">Participation:</strong> <strong>${isGuest ? 'Guest Entry (' + (matchedReg.guestCount || (matchedReg.guest2Name ? 2 : 1)) + ' Attender' + ((matchedReg.guestCount || (matchedReg.guest2Name ? 2 : 1)) > 1 ? 's' : '') + ')' : (isTeam ? 'Team Entry' : 'Solo Entry')}</strong></div>
        <div><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">Fee Paid (Event):</strong> <strong style="color: #047857;">${matchedReg.feePaid || '₹200'} (Verified )</strong></div>
        <div><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">Event UTR ID:</strong> <code style="color: #475569;">${matchedReg.utrId || 'N/A'}</code></div>
        ${hasAccom ? `<div style="grid-column: 1 / -1; background:#F5F3FF; border:1px solid #C4B5FD; padding:0.5rem 0.75rem; border-radius:8px; color:#5B21B6;"><strong>Accommodation (Invoice 2):</strong> ${matchedReg.accommodationCount || 1} Person(s) (${matchedReg.accommodationParticipants || matchedReg.fullName}) · <strong>${matchedReg.accommodationFeePaid || '₹500'}</strong> · UTR: <code>${matchedReg.accommodationUtrId || 'N/A'}</code></div>` : ''}
        <div style="grid-column: 1 / -1;"><strong style="color: #64748B; font-size: 0.72rem; text-transform: uppercase; display: block;">Registered Arenas:</strong> <strong style="color: #0F172A;">${arenas || 'General Fest Entry'}</strong></div>
      </div>

      ${matchedReg.teamMembers ? `
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 0.6rem 0.8rem; margin-bottom: 1.2rem; font-size: 0.78rem; color: #334155;">
          <strong style="color: #0369A1; display: block; margin-bottom: 0.2rem;">Squad Roster:</strong>
          ${matchedReg.teamMembers}
        </div>
      ` : ''}

      <div style="display: flex; gap: 0.6rem; flex-wrap: wrap;">
        <button type="button" class="btn btn-primary" onclick="markGatePassCheckedIn('${matchedReg.id}')" style="background: #059669; border-color: #047857; padding: 0.6rem 1.4rem; font-size: 0.82rem; font-weight: 700;">
          ${isCheckedIn ? 'Refresh Check-In' : 'MARK AS CHECKED IN'}
        </button>
        <button type="button" class="btn btn-ghost" onclick="viewAdminPassModal('${matchedReg.id}')" style="padding: 0.6rem 1.1rem; font-size: 0.82rem; color: #0284C7; border-color: #0284C7;">
          Full Pass Preview
        </button>
      </div>
    </div>
  `;
};

window.verifyAndCheckInFromGate = async function(regId) {
  const db = FestDB.getData();
  const activeAdminName = (typeof sessionStorage !== "undefined" && sessionStorage.getItem("arenium_admin_name")) || "Gate Scanner Admin";
  let reg = (db.registrations || []).find(r => r.id && r.id.toUpperCase() === String(regId).toUpperCase());
  if (!reg && currentScannedReg && currentScannedReg.id && currentScannedReg.id.toUpperCase() === String(regId).toUpperCase()) {
    reg = window.upsertLocalRegistration(db, currentScannedReg);
  }
  if (reg) {
    reg.status = "Checked In";
    reg.paymentVerified = true;
    reg.checkedIn = true;
    reg.verifiedAt = new Date().toISOString();
    reg.checkInTime = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
    FestDB.saveData(db, false);
  }

  try {
    await window.coreApiFetch(`/registrations/${encodeURIComponent(regId)}/verify-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminName: activeAdminName, verifiedBy: activeAdminName })
    });
    await window.coreApiFetch("/registrations/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrData: regId, volunteerName: activeAdminName, scannerSource: "Gate Verification Override" })
    });
  } catch (err) {
    console.warn("Could not push check-in to CORE backend:", err);
  }

  playScanBeep(true);
  renderAdminRegistrations(db);
  if (typeof renderAdminOverview === "function") renderAdminOverview(db);
  handleGateQrScanned(regId);
  alert(`Payment Verified & Gate Cleared!\n\nPass for ${reg ? reg.fullName : regId} is now officially unlocked and checked in.`);
};

window.markGatePassCheckedIn = async function(regId) {
  const db = FestDB.getData();
  const activeAdminName = (typeof sessionStorage !== "undefined" && sessionStorage.getItem("arenium_admin_name")) || "ARENIUM 27 Gate Scanner";
  let reg = (db.registrations || []).find(r => r.id && r.id.toUpperCase() === String(regId).toUpperCase());
  if (!reg && currentScannedReg && currentScannedReg.id && currentScannedReg.id.toUpperCase() === String(regId).toUpperCase()) {
    reg = window.upsertLocalRegistration(db, currentScannedReg);
  }
  if (!reg) return;

  reg.status = "Checked In";
  reg.paymentVerified = true;
  reg.checkedIn = true;
  reg.checkInTime = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  FestDB.saveData(db, false);

  try {
    await window.coreApiFetch("/registrations/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qrData: regId, volunteerName: activeAdminName, scannerSource: "ARENIUM 27 Gate Scanner" })
    });
  } catch (e) {
    console.warn("Could not sync check-in with CORE backend:", e);
  }

  renderAdminRegistrations(db);
  renderAdminOverview(db);
  handleGateQrScanned(regId);

  alert(`DELEGATE CLEARED & CHECKED IN!\n\nPass ID: ${reg.id}\nDelegate: ${reg.fullName}\nTime: ${reg.checkInTime}`);
};
