/* ═══════════════════════════════════════════════════════════════
   TikLoad — Configurable API Client & Standalone Fallback Store
   Auto-detects Netlify Functions (/api/*) on the same origin, or
   uses explicit BASE_URL, or falls back cleanly to localStorage.
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";

  var STORE_USERS = "tikload_demo_users_v1";
  var STORE_SESSION = "tikload_demo_session_v1";
  var STORE_STATS = "tikload_demo_stats_v1";
  var STORE_ADMIN = "tikload_admin_session_v1";
  var STORE_API_OVERRIDE = "tikload_api_override_v1";

  var TIER_MAP = {
    member: { key: "member", label: "Free", badge: "MEMBER", maxMB: 100, dailyLimit: 3, maxRes: "1080p", maxFps: "60 FPS" },
    booster: { key: "booster", label: "Booster", badge: "BOOSTER", maxMB: 200, dailyLimit: 5, maxRes: "1440p", maxFps: "60 FPS" },
    donor: { key: "donor", label: "Premium", badge: "PREMIUM", maxMB: 0, dailyLimit: null, maxRes: "4K", maxFps: "120 FPS" }
  };

  var _detectedLive = false;

  function getCfg() {
    return global.TIKLOAD || {};
  }

  function getApiOverride() {
    try { return JSON.parse(localStorage.getItem(STORE_API_OVERRIDE) || "null"); } catch (e) { return null; }
  }

  function setApiOverride(obj) {
    try {
      if (!obj) localStorage.removeItem(STORE_API_OVERRIDE);
      else localStorage.setItem(STORE_API_OVERRIDE, JSON.stringify(obj));
    } catch (e) {}
  }

  function getBaseUrl() {
    var ov = getApiOverride();
    if (ov && typeof ov.BASE_URL === "string") return ov.BASE_URL.replace(/\/+$/, "");
    var api = getCfg().API || {};
    return String(api.BASE_URL || "").replace(/\/+$/, "");
  }

  function getPatchBaseUrl() {
    var ov = getApiOverride();
    if (ov && typeof ov.PATCH_API_URL === "string" && ov.PATCH_API_URL) return ov.PATCH_API_URL.replace(/\/+$/, "");
    var api = getCfg().API || {};
    return String(api.PATCH_API_URL || getBaseUrl()).replace(/\/+$/, "");
  }

  function isLiveMode() {
    return Boolean(getBaseUrl()) || _detectedLive;
  }

  function endpoint(key) {
    var api = getCfg().API || {};
    var eps = api.ENDPOINTS || {};
    return getBaseUrl() + (eps[key] || "");
  }

  function seedUsers() {
    return [
      { id: "usr_101", name: "rafi_edits", email: "rafi@example.com", provider: "discord", tier: "donor", patches_used: 4, total_patches: 38, joined_at: "2026-11-12" },
      { id: "usr_102", name: "nadia_vfx", email: "nadia@example.com", provider: "telegram", tier: "booster", patches_used: 2, total_patches: 19, joined_at: "2026-11-28" },
      { id: "usr_103", name: "samiul_4k", email: "samiul@example.com", provider: "google", tier: "member", patches_used: 1, total_patches: 7, joined_at: "2026-12-09" },
      { id: "usr_104", name: "arafat_clips", email: "arafat@example.com", provider: "email", tier: "member", patches_used: 3, total_patches: 12, joined_at: "2026-12-18" }
    ];
  }

  function readUsers() {
    try {
      var raw = localStorage.getItem(STORE_USERS);
      if (!raw) {
        var seeded = seedUsers();
        localStorage.setItem(STORE_USERS, JSON.stringify(seeded));
        return seeded;
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : seedUsers();
    } catch (e) { return seedUsers(); }
  }

  function writeUsers(list) {
    try { localStorage.setItem(STORE_USERS, JSON.stringify(list)); } catch (e) {}
  }

  function readStats() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE_STATS) || "null");
      if (raw && typeof raw.total_patches === "number") return raw;
    } catch (e) {}
    return { total_patches: 1428, patches_today: 46, uptime_sec: 86420, last_patch_at: Date.now() - 180000 };
  }

  function writeStats(s) {
    try { localStorage.setItem(STORE_STATS, JSON.stringify(s)); } catch (e) {}
  }

  function readSessionUser() {
    try {
      var id = localStorage.getItem(STORE_SESSION);
      if (!id) return null;
      var users = readUsers();
      for (var i = 0; i < users.length; i++) {
        if (users[i].id === id) return users[i];
      }
    } catch (e) {}
    return null;
  }

  function requestJson(url, opts) {
    var timeout = (getCfg().API && getCfg().API.TIMEOUT_MS) || 20000;
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeout) : null;
    opts = opts || {};
    opts.credentials = opts.credentials || "include";
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts)
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (body) {
          return { ok: r.ok, status: r.status, body: body };
        });
      })
      .finally(function () { if (timer) clearTimeout(timer); });
  }

  function formatUserResponse(user) {
    if (!user) return { logged_in: false };
    var t = TIER_MAP[user.tier] || TIER_MAP.member;
    return {
      logged_in: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email || "",
        provider: user.provider || "email",
        tier: t.key
      },
      tier: {
        tier: t.key,
        tierLabel: t.label,
        tierBadge: t.badge,
        tierMB: t.maxMB,
        maxRes: t.maxRes,
        maxFps: t.maxFps
      },
      patches_used: user.patches_used || 0,
      patches_limit: t.dailyLimit
    };
  }

  global.TikLoadAPI = {
    TIER_MAP: TIER_MAP,
    isLiveMode: isLiveMode,
    getBaseUrl: getBaseUrl,
    getPatchBaseUrl: getPatchBaseUrl,
    getApiOverride: getApiOverride,
    setApiOverride: setApiOverride,
    endpoint: endpoint,

    detectLiveBackend: function () {
      if (getBaseUrl()) {
        _detectedLive = true;
        return Promise.resolve(true);
      }
      var mode = (getCfg().API && getCfg().API.MODE) || "auto";
      if (mode === "demo") {
        _detectedLive = false;
        return Promise.resolve(false);
      }
      return requestJson(endpoint("health"))
        .then(function (res) {
          _detectedLive = Boolean(res.ok && res.body && res.body.ok);
          return _detectedLive;
        })
        .catch(function () {
          _detectedLive = false;
          return false;
        });
    },

    getHealthAndStats: function () {
      if (isLiveMode()) {
        return Promise.all([
          requestJson(endpoint("health")).catch(function () { return { ok: false, body: {} }; }),
          requestJson(endpoint("stats")).catch(function () { return { ok: false, body: {} }; })
        ]).then(function (res) {
          var h = res[0].body || {};
          var s = res[1].body || {};
          return {
            mode: "live",
            backend: h.backend || "netlify-functions",
            online: h.ok !== false,
            version: (h.engine && h.engine.version) || "v2.0",
            uptime_sec: (h.engine && h.engine.uptime) || 0,
            last_patch_at: (h.engine && h.engine.lastPatchAt) || null,
            total_patches: s.total_patches || 0,
            users_count: s.users_count || 0,
            patches_today: s.patches_today || 0
          };
        });
      }
      var st = readStats();
      var users = readUsers();
      return Promise.resolve({
        mode: "demo",
        online: true,
        version: (getCfg().BRAND && getCfg().BRAND.version) || "v2.0",
        uptime_sec: st.uptime_sec,
        last_patch_at: st.last_patch_at,
        total_patches: st.total_patches,
        users_count: users.length,
        patches_today: st.patches_today
      });
    },

    getMe: function () {
      if (isLiveMode()) {
        return requestJson(endpoint("me"), { headers: { Accept: "application/json" } })
          .then(function (r) { return r.body || { logged_in: false }; })
          .catch(function () { return { logged_in: false }; });
      }
      return Promise.resolve(formatUserResponse(readSessionUser()));
    },

    loginWithProvider: function (provider, emailInput, nameInput) {
      if (isLiveMode()) {
        if (provider === "discord") {
          global.location.href = endpoint("loginDiscord");
          return Promise.resolve({ redirected: true });
        }
        if (provider === "google") {
          global.location.href = endpoint("loginGoogle") + "?return=" + encodeURIComponent(global.location.pathname + global.location.hash);
          return Promise.resolve({ redirected: true });
        }
        if (provider === "telegram") {
          return requestJson(endpoint("loginTelegramStart")).then(function (r) {
            if (r.body && r.body.url) {
              global.open(r.body.url, "_blank", "noopener");
            }
            return r.body;
          });
        }
        if (provider === "email") {
          return requestJson(endpoint("loginEmail"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: emailInput, name: nameInput })
          }).then(function (r) {
            if (!r.ok) throw new Error((r.body && r.body.error) || "Email login failed");
            return r.body;
          });
        }
      }

      // Standalone Demo Login
      var users = readUsers();
      var cleanEmail = (emailInput || "").trim().toLowerCase();
      var cleanName = (nameInput || "").trim();
      var displayName = cleanName || (cleanEmail ? cleanEmail.split("@")[0] : (provider + "_user"));
      var found = null;
      for (var i = 0; i < users.length; i++) {
        if ((cleanEmail && users[i].email === cleanEmail) || (!cleanEmail && users[i].provider === provider && users[i].name === displayName)) {
          found = users[i];
          break;
        }
      }
      if (!found) {
        found = {
          id: "usr_" + Date.now().toString(36),
          name: displayName,
          email: cleanEmail || (displayName + "@example.com"),
          provider: provider,
          tier: "member",
          patches_used: 0,
          total_patches: 0,
          joined_at: new Date().toISOString().slice(0, 10)
        };
        users.unshift(found);
        writeUsers(users);
      }
      try { localStorage.setItem(STORE_SESSION, found.id); } catch (e) {}
      return Promise.resolve(formatUserResponse(found));
    },

    logout: function () {
      if (isLiveMode()) {
        return requestJson(endpoint("logout"), { method: "POST" }).catch(function () { return {}; });
      }
      try { localStorage.removeItem(STORE_SESSION); } catch (e) {}
      return Promise.resolve({ ok: true });
    },

    authorizePatch: function (sizeBytes) {
      if (isLiveMode()) {
        return requestJson(endpoint("authorizePatch"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sizeBytes: sizeBytes })
        }).then(function (r) {
          if (!r.ok || r.body.ok === false) {
            throw new Error((r.body && r.body.error) || ("Authorization failed (HTTP " + r.status + ")"));
          }
          return r.body;
        });
      }
      return Promise.resolve({
        ok: true,
        jobId: "demo_" + Date.now().toString(36),
        serverPatchMaxBytes: 0
      });
    },

    recordOptimization: function () {
      if (isLiveMode()) return Promise.resolve({ ok: true });
      var users = readUsers();
      var cur = readSessionUser();
      if (cur) {
        for (var i = 0; i < users.length; i++) {
          if (users[i].id === cur.id) {
            users[i].patches_used = (users[i].patches_used || 0) + 1;
            users[i].total_patches = (users[i].total_patches || 0) + 1;
            break;
          }
        }
        writeUsers(users);
      }
      var st = readStats();
      st.total_patches += 1;
      st.patches_today += 1;
      st.last_patch_at = Date.now();
      writeStats(st);
      return Promise.resolve({ ok: true });
    },

    analyzeTikTokUrl: function (url) {
      if (isLiveMode()) {
        return requestJson(endpoint("analyzeVideo") + "?url=" + encodeURIComponent(url))
          .then(function (r) {
            if (!r.ok) throw new Error((r.body && r.body.error) || "Analyzer error");
            return r.body;
          });
      }
      var m = /@([A-Za-z0-9_.]+)/.exec(url || "");
      var handle = m ? m[1] : "creator";
      return new Promise(function (resolve) {
        setTimeout(function () {
          resolve({
            demo: true,
            authorName: handle.replace(/_/g, " ").toUpperCase(),
            handle: "@" + handle,
            verified: false,
            accountStatus: "PUBLIC",
            duration: "00:24",
            uploadedAt: new Date().toISOString().slice(0, 10),
            title: "Demo preview (deploy on Netlify or run `npm run dev` for live /api/checker/analyze)",
            hashtags: ["#tikload", "#4k60fps", "#nocompression"],
            views: "128.4K",
            likes: "19.2K",
            comments: "640",
            shares: "1.1K",
            resolution: "2160x3840",
            fps: "60 FPS",
            engine: "TikLoad v2.0",
            fileSize: "24.8 MB",
            codec: "HEVC (H.265)",
            region: "GLOBAL",
            shadowBan: "Clean",
            status: "HD Ready"
          });
        }, 350);
      });
    },

    checkBestTimes: function (username) {
      if (isLiveMode()) {
        return requestJson(endpoint("bestUploadTimes") + "?username=" + encodeURIComponent(username))
          .then(function (r) {
            if (!r.ok) throw new Error((r.body && r.body.error) || "Failed to check times");
            return r.body;
          });
      }
      return new Promise(function (resolve) {
        setTimeout(function () {
          resolve({
            demo: true,
            username: username.replace(/^@/, ""),
            slots: [
              { day: "Mon", time: "18:30", score: "92%", best: false },
              { day: "Tue", time: "20:00", score: "95%", best: true },
              { day: "Wed", time: "19:15", score: "89%", best: false },
              { day: "Thu", time: "21:00", score: "97%", best: true },
              { day: "Fri", time: "17:45", score: "91%", best: false },
              { day: "Sat", time: "14:00", score: "94%", best: false },
              { day: "Sun", time: "19:30", score: "96%", best: true }
            ]
          });
        }, 300);
      });
    },

    tiktokPublish: function (jobId, caption, apiKey) {
      if (!isLiveMode()) {
        return Promise.resolve({ ok: false, error: "Demo mode: deploy on Netlify to call /api/tiktok/publish." });
      }
      return requestJson(endpoint("tiktokPrepare"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: jobId })
      }).then(function (prep) {
        if (!prep.ok || !prep.body.ok) throw new Error((prep.body && prep.body.error) || "Prepare failed");
        return requestJson(endpoint("tiktokPublish"), {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-User-Key": apiKey || "" },
          body: JSON.stringify({ stageId: prep.body.stageId, caption: caption })
        }).then(function (pub) {
          if (!pub.ok || !pub.body.ok) throw new Error((pub.body && pub.body.error) || "Publish failed");
          return pub.body;
        });
      });
    },

    isAdminUnlocked: function () {
      if (isLiveMode()) return true; // server verifies HttpOnly cookie on /api/admin/users
      try { return sessionStorage.getItem(STORE_ADMIN) === "1"; } catch (e) { return false; }
    },

    adminLogin: function (secret) {
      if (isLiveMode()) {
        return requestJson(endpoint("adminLogin"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ secret: secret })
        }).then(function (r) {
          if (!r.ok || r.body.ok === false) throw new Error((r.body && r.body.error) || "Invalid admin secret");
          return { ok: true };
        });
      }
      var expected = (getCfg().ADMIN && getCfg().ADMIN.DEMO_SECRET) || "tikload-admin";
      if (secret !== expected) {
        return Promise.reject(new Error("Invalid secret. (Demo secret: " + expected + ")"));
      }
      try { sessionStorage.setItem(STORE_ADMIN, "1"); } catch (e) {}
      return Promise.resolve({ ok: true });
    },

    adminLogout: function () {
      if (isLiveMode()) {
        return requestJson(endpoint("adminLogout"), { method: "POST" }).catch(function () { return {}; });
      }
      try { sessionStorage.removeItem(STORE_ADMIN); } catch (e) {}
      return Promise.resolve({ ok: true });
    },

    adminListUsers: function () {
      if (isLiveMode()) {
        return requestJson(endpoint("adminUsers")).then(function (r) {
          if (!r.ok) throw new Error((r.body && r.body.error) || "Unauthorized");
          return r.body.users || [];
        });
      }
      return Promise.resolve(readUsers());
    },

    adminSetTier: function (userId, tier) {
      if (isLiveMode()) {
        return requestJson(endpoint("adminUpdateTier"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: userId, tier: tier })
        }).then(function (r) {
          if (!r.ok) throw new Error((r.body && r.body.error) || "Update failed");
          return r.body;
        });
      }
      var users = readUsers();
      for (var i = 0; i < users.length; i++) {
        if (users[i].id === userId) {
          users[i].tier = tier;
          break;
        }
      }
      writeUsers(users);
      return Promise.resolve({ ok: true });
    },

    adminResetUsage: function (userId) {
      if (isLiveMode()) {
        return requestJson(endpoint("adminResetUsage"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: userId })
        }).then(function (r) {
          if (!r.ok) throw new Error((r.body && r.body.error) || "Reset failed");
          return r.body;
        });
      }
      var users = readUsers();
      for (var i = 0; i < users.length; i++) {
        if (users[i].id === userId) {
          users[i].patches_used = 0;
          break;
        }
      }
      writeUsers(users);
      return Promise.resolve({ ok: true });
    },

    adminDeleteUser: function (userId) {
      if (isLiveMode()) {
        return requestJson(endpoint("adminDeleteUser"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: userId })
        }).then(function (r) {
          if (!r.ok) throw new Error((r.body && r.body.error) || "Delete failed");
          return r.body;
        });
      }
      var users = readUsers().filter(function (u) { return u.id !== userId; });
      writeUsers(users);
      try {
        if (localStorage.getItem(STORE_SESSION) === userId) localStorage.removeItem(STORE_SESSION);
      } catch (e) {}
      return Promise.resolve({ ok: true });
    }
  };
})(window);
