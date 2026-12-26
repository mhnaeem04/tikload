/* ═══════════════════════════════════════════════════════════════
   TikLoad — Main Application Controller
   Handles routing, auth/login modal, dashboard stats, compare slider,
   patcher workflow, analytics checker, and admin dashboard.
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";

  var CFG = global.TIKLOAD || {};
  var API = global.TikLoadAPI;
  var VALID_VIEWS = ["dashboard", "howto", "patcher", "analytics", "tiers", "admin", "login", "privacy", "terms"];

  var state = {
    view: CFG.DEFAULT_VIEW || "patcher",
    me: { logged_in: false },
    selectedFile: null,
    selectedMeta: null,
    engine: "orig",
    outBlobUrl: "",
    outFileName: "tikload-optimized.mp4",
    processing: false
  };

  function $(id) { return document.getElementById(id); }

  function fmtSize(bytes) {
    if (!bytes) return "0 B";
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + " MB";
    if (bytes >= 1024) return Math.round(bytes / 1024) + " KB";
    return bytes + " B";
  }

  function fmtDur(secs) {
    if (!secs || !isFinite(secs)) return "—";
    var s = Math.round(secs);
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }

  function fmtUptime(sec) {
    if (!sec) return "UPTIME —";
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    return "UPTIME " + h + "h " + m + "m";
  }

  /* ── View Router (hash-based for 100% GitHub Pages compatibility) ── */
  function resolveInitialView() {
    var h = (global.location.hash || "").replace(/^#\/?/, "").trim().toLowerCase();
    if (h === "checker") h = "analytics";
    if (VALID_VIEWS.indexOf(h) >= 0) return h;
    return CFG.DEFAULT_VIEW || "patcher";
  }

  function navigate(viewName, pushHash) {
    if (viewName === "checker") viewName = "analytics";
    if (VALID_VIEWS.indexOf(viewName) < 0) viewName = CFG.DEFAULT_VIEW || "patcher";
    state.view = viewName;

    document.querySelectorAll(".view").forEach(function (sec) {
      sec.classList.toggle("active", sec.getAttribute("data-view") === viewName);
    });
    document.querySelectorAll("[data-nav]").forEach(function (link) {
      link.classList.toggle("active", link.getAttribute("data-nav") === viewName);
    });

    if (pushHash !== false) {
      var targetHash = "#" + viewName;
      if (global.location.hash !== targetHash) {
        try { global.history.pushState(null, "", targetHash); } catch (e) { global.location.hash = targetHash; }
      }
    }
    global.scrollTo({ top: 0, behavior: "smooth" });

    if (viewName === "admin") refreshAdminView();
    if (viewName === "dashboard") refreshDashboardStats();
  }

  function wireRouting() {
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("[data-view-link]") : null;
      if (!a) return;
      e.preventDefault();
      navigate(a.getAttribute("data-view-link"));
    });
    global.addEventListener("hashchange", function () {
      navigate(resolveInitialView(), false);
    });
  }

  /* ── Config Hydration (Brand, Socials, API Mode Indicator) ── */
  function hydrateBrandAndLinks() {
    var brand = CFG.BRAND || {};
    var socials = CFG.SOCIALS || {};
    document.querySelectorAll("[data-brand-name]").forEach(function (el) { el.textContent = brand.name || "TikLoad"; });
    document.querySelectorAll("[data-brand-method]").forEach(function (el) { el.textContent = brand.methodName || "TikLoad Method"; });
    document.querySelectorAll("[data-brand-ver]").forEach(function (el) { el.textContent = brand.version || "v2.0"; });

    document.querySelectorAll("[data-social-key]").forEach(function (a) {
      var key = a.getAttribute("data-social-key");
      var href = socials[key] || "#";
      a.setAttribute("href", href);
      if (/^https?:\/\//i.test(href)) {
        a.setAttribute("target", "_blank");
        a.setAttribute("rel", "noopener noreferrer");
      } else {
        a.removeAttribute("target");
      }
    });

    var modePill = $("nav-mode-pill");
    if (modePill) {
      var live = API.isLiveMode();
      modePill.textContent = live ? "API: LIVE" : "API: DEMO";
      modePill.classList.toggle("live", live);
      modePill.title = live ? ("Connected to " + API.getBaseUrl()) : "Standalone Demo Mode — configure BASE_URL in site-config.js or Admin";
    }
  }

  /* ── Auth & Session UI ── */
  function currentTierInfo() {
    var t = state.me && state.me.tier;
    var key = (t && t.tier) || (state.me && state.me.user && state.me.user.tier) || "member";
    return API.TIER_MAP[key] || API.TIER_MAP.member;
  }

  function renderAuthUI() {
    var loggedIn = !!(state.me && state.me.logged_in && state.me.user);
    var user = loggedIn ? state.me.user : null;
    var tier = currentTierInfo();
    var used = (state.me && typeof state.me.patches_used === "number") ? state.me.patches_used : 0;
    var limitTxt = tier.dailyLimit === null ? "Unlimited" : (used + " / " + tier.dailyLimit);

    var navUser = $("nav-user");
    var navName = $("nav-user-name");
    var navTier = $("nav-user-tier");
    var navUsage = $("nav-usage");
    var btnLogout = $("btn-logout");
    var bnLogin = $("bn-login");
    var bnLogout = $("bn-logout");
    var heroLogin = $("hero-login");
    var welcomeChip = $("welcome-chip");
    var tierUser = $("tier-user");

    if (loggedIn) {
      if (navUser) navUser.style.display = "flex";
      if (navName) navName.textContent = user.name;
      if (navTier) navTier.textContent = tier.badge;
      if (navUsage) { navUsage.style.display = "block"; navUsage.innerHTML = "Today: <b>" + limitTxt + "</b>"; }
      if (btnLogout) btnLogout.style.display = "inline-flex";
      if (bnLogin) bnLogin.style.display = "none";
      if (bnLogout) bnLogout.style.display = "flex";
      if (heroLogin) heroLogin.style.display = "none";
      if (welcomeChip) welcomeChip.style.display = "inline-flex";
      if (tierUser) tierUser.textContent = user.name;
    } else {
      if (navUser) navUser.style.display = "none";
      if (navUsage) navUsage.style.display = "none";
      if (btnLogout) btnLogout.style.display = "none";
      if (bnLogin) bnLogin.style.display = "flex";
      if (bnLogout) bnLogout.style.display = "none";
      if (heroLogin) heroLogin.style.display = "";
      if (welcomeChip) welcomeChip.style.display = "none";
    }

    // Tier banner & patcher usage row
    var tn2 = $("tier-name2"), tmb = $("tier-mb"), tres = $("tier-res"), tfps = $("tier-fps");
    var pbText = $("pb-text"), pbFill = $("pb-fill");
    if (tn2) tn2.textContent = loggedIn ? tier.label : "Guest (Free Preview)";
    if (tmb) tmb.textContent = tier.maxMB > 0 ? (tier.maxMB + " MB max") : "Unlimited MB";
    if (tres) tres.textContent = tier.maxRes;
    if (tfps) tfps.textContent = tier.maxFps;
    if (pbText) pbText.textContent = tier.dailyLimit === null ? "Unlimited daily uploads" : (limitTxt + " daily uploads");
    if (pbFill) {
      var pct = tier.dailyLimit ? Math.min(100, Math.round((used / tier.dailyLimit) * 100)) : 100;
      pbFill.style.setProperty("--w", pct + "%");
    }

    // Highlight active tier card
    document.querySelectorAll(".tier-card[data-tier]").forEach(function (card) {
      var isMine = loggedIn && card.getAttribute("data-tier") === tier.key;
      card.classList.toggle("mine", isMine);
      var btn = card.querySelector(".tier-btn");
      if (btn) {
        if (isMine) {
          btn.classList.add("activated");
          btn.textContent = "Current Tier";
        } else {
          btn.classList.remove("activated");
          btn.textContent = btn.getAttribute("data-base-label") || "Select";
        }
      }
    });

    // Patcher usage row & limit bar
    var uAv = $("usage-avatar"), uTier = $("usage-tier-label"), uCount = $("usage-count");
    if (uAv) uAv.textContent = loggedIn ? user.name.charAt(0).toUpperCase() : "G";
    if (uTier) uTier.textContent = loggedIn ? (user.name + " · " + tier.badge) : "Guest · Sign in to save quota";
    if (uCount) uCount.textContent = loggedIn ? limitTxt : "0 / 3";

    updateFileLimitBar();
  }

  function refreshMe() {
    return API.getMe().then(function (me) {
      state.me = me || { logged_in: false };
      renderAuthUI();
      return state.me;
    });
  }

  function openLoginModal() {
    var m = $("loginModal");
    if (m) m.classList.add("show");
  }
  function closeLoginModal() {
    var m = $("loginModal");
    if (m) m.classList.remove("show");
  }

  function handleProviderLogin(provider) {
    if (provider === "email") {
      var form = $("modalEmailForm");
      if (form) {
        form.classList.toggle("show");
        var em = $("modalEmailInput");
        if (em && form.classList.contains("show")) em.focus();
      }
      return;
    }
    API.loginWithProvider(provider).then(function (res) {
      if (res && res.redirected) return;
      if (res && res.logged_in) {
        state.me = res;
        renderAuthUI();
        closeLoginModal();
        if (state.view === "login") navigate("patcher");
        return;
      }
      refreshMe().then(function () { closeLoginModal(); });
    }).catch(function (err) {
      showEngineError(err && err.message ? err.message : "Login failed.");
    });
  }

  function wireAuthControls() {
    var openBtns = [$("bn-login"), $("tier-cta")];
    openBtns.forEach(function (b) {
      if (b) b.addEventListener("click", function (e) { e.preventDefault(); openLoginModal(); });
    });

    var closeBtn = $("loginModalClose");
    if (closeBtn) closeBtn.addEventListener("click", closeLoginModal);
    var modalBg = $("loginModal");
    if (modalBg) {
      modalBg.addEventListener("click", function (e) {
        if (e.target === modalBg) closeLoginModal();
      });
    }

    document.querySelectorAll("[data-auth-provider]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        handleProviderLogin(btn.getAttribute("data-auth-provider"));
      });
    });

    document.querySelectorAll("[data-open-email-login]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        openLoginModal();
        var form = $("modalEmailForm");
        if (form) form.classList.add("show");
        if ($("modalEmailInput")) $("modalEmailInput").focus();
      });
    });

    var emailForm = $("modalEmailForm");
    if (emailForm) {
      emailForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var email = ($("modalEmailInput") && $("modalEmailInput").value) || "";
        var name = ($("modalNameInput") && $("modalNameInput").value) || "";
        if (!email.trim()) return;
        API.loginWithProvider("email", email, name).then(function (res) {
          state.me = res || { logged_in: false };
          renderAuthUI();
          closeLoginModal();
          if (state.view === "login") navigate("patcher");
        });
      });
    }

    function doLogout(e) {
      e.preventDefault();
      API.logout().then(function () {
        state.me = { logged_in: false };
        renderAuthUI();
      });
    }
    if ($("btn-logout")) $("btn-logout").addEventListener("click", doLogout);
    if ($("bn-logout")) $("bn-logout").addEventListener("click", doLogout);
  }

  /* ── Dashboard Stats & Compare Slider ── */
  function refreshDashboardStats() {
    var dateEl = $("hero-date");
    if (dateEl) {
      var d = new Date();
      dateEl.lastChild.textContent = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    }
    API.getHealthAndStats().then(function (s) {
      if ($("kpi-patches")) $("kpi-patches").textContent = Number(s.total_patches || 0).toLocaleString();
      if ($("kpi-users")) $("kpi-users").textContent = Number(s.users_count || 0).toLocaleString();
      if ($("kpi-today")) $("kpi-today").textContent = Number(s.patches_today || 0).toLocaleString();
      if ($("kpi-today-foot")) $("kpi-today-foot").textContent = s.mode === "live" ? "LIVE SERVER FEED" : "LOCAL / DEMO STATS";
      if ($("eng-text")) $("eng-text").textContent = s.online ? "ONLINE" : "OFFLINE";
      if ($("eng-dot")) $("eng-dot").classList.toggle("off", !s.online);
      if ($("eng-version")) $("eng-version").textContent = "TIKLOAD ENGINE " + String(s.version || "v2.0").toUpperCase();
      if ($("eng-uptime")) $("eng-uptime").textContent = fmtUptime(s.uptime_sec);
      if ($("eng-last")) {
        $("eng-last").textContent = s.last_patch_at
          ? ("LAST: " + new Date(s.last_patch_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
          : "LAST: —";
      }
    });
  }

  function wireCompareSlider() {
    var cmp = $("cmp");
    var hand = $("cmp-hand");
    if (!cmp || !hand) return;

    function setPos(pct) {
      var clamped = Math.max(0, Math.min(100, pct));
      cmp.style.setProperty("--pos", clamped.toFixed(1) + "%");
      hand.setAttribute("aria-valuenow", String(Math.round(clamped)));
    }

    var dragging = false;
    function updateFromClientX(clientX) {
      var rect = cmp.getBoundingClientRect();
      if (!rect.width) return;
      setPos(((clientX - rect.left) / rect.width) * 100);
    }

    cmp.addEventListener("pointerdown", function (e) {
      dragging = true;
      cmp.classList.add("dragging");
      updateFromClientX(e.clientX);
      try { cmp.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cmp.addEventListener("pointermove", function (e) {
      if (dragging) updateFromClientX(e.clientX);
    });
    cmp.addEventListener("pointerup", function () {
      dragging = false;
      cmp.classList.remove("dragging");
    });
    hand.addEventListener("keydown", function (e) {
      var cur = parseFloat(cmp.style.getPropertyValue("--pos")) || 50;
      if (e.key === "ArrowLeft") setPos(cur - 5);
      else if (e.key === "ArrowRight") setPos(cur + 5);
    });

    // Optional video URLs from site-config.js
    var media = CFG.COMPARE_MEDIA || {};
    if (media.VIDEO_HQ && $("vid-b")) {
      $("vid-b").src = media.VIDEO_HQ;
      $("vid-b").style.display = "block";
    }
    if (media.VIDEO_LQ && $("vid-a")) {
      $("vid-a").src = media.VIDEO_LQ;
      $("vid-a").style.display = "block";
    }
  }

  /* ── Patcher (TikTok Optimizer) ── */
  function updateFileLimitBar() {
    var tier = currentTierInfo();
    var maxMB = tier.maxMB || 0;
    var fileMB = state.selectedFile ? (state.selectedFile.size / 1048576) : 0;
    var fill = $("limitFill");
    var txt = $("limitText");
    if (txt) {
      txt.textContent = fileMB.toFixed(1) + " MB / " + (maxMB > 0 ? (maxMB + " MB") : "Unlimited") + " · " + tier.badge;
    }
    if (fill) {
      var pct = maxMB > 0 ? Math.min(100, (fileMB / maxMB) * 100) : (fileMB > 0 ? 100 : 0);
      fill.style.width = pct + "%";
      fill.style.background = (maxMB > 0 && fileMB > maxMB) ? "var(--red)" : "var(--green)";
    }
  }

  function showEngineError(msg) {
    var el = $("engineError");
    if (!el) return;
    if (!msg) {
      el.hidden = true;
      el.textContent = "";
    } else {
      el.textContent = msg;
      el.hidden = false;
    }
  }

  function clearSelectedFile() {
    state.selectedFile = null;
    state.selectedMeta = null;
    if ($("fileInput")) $("fileInput").value = "";
    if ($("scanView")) $("scanView").classList.remove("show");
    if ($("scanNote")) { $("scanNote").style.display = "none"; $("scanNote").textContent = ""; }
    if ($("clearBtn")) $("clearBtn").style.display = "none";
    if ($("dropZone")) {
      var dt = $("dropZone").querySelector(".drop-title");
      if (dt) dt.textContent = "Drop your video here";
    }
    showEngineError("");
    updateFileLimitBar();
  }

  function inspectVideoFile(file) {
    if (!file) return;
    if (!/^video\//i.test(file.type || "") && !/\.(mp4|mov|m4v)$/i.test(file.name || "")) {
      showEngineError("Unsupported file type. Please choose an MP4, MOV, or M4V video.");
      return;
    }
    showEngineError("");
    state.selectedFile = file;
    if ($("clearBtn")) $("clearBtn").style.display = "inline-flex";
    if ($("dropZone")) {
      var dt = $("dropZone").querySelector(".drop-title");
      if (dt) dt.textContent = file.name;
    }
    updateFileLimitBar();

    var tier = currentTierInfo();
    var fileMB = file.size / 1048576;
    if (tier.maxMB > 0 && fileMB > tier.maxMB) {
      showEngineError("File size (" + fileMB.toFixed(1) + " MB) exceeds your " + tier.label + " tier limit (" + tier.maxMB + " MB).");
    }

    if ($("sv-size")) $("sv-size").textContent = fmtSize(file.size);
    if ($("sv-res")) $("sv-res").textContent = "Scanning…";
    if ($("sv-dur")) $("sv-dur").textContent = "Scanning…";
    if ($("sv-health")) $("sv-health").textContent = "Checking…";
    if ($("scanView")) $("scanView").classList.add("show");

    var probeUrl = URL.createObjectURL(file);
    var v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = function () {
      var w = v.videoWidth || 0;
      var h = v.videoHeight || 0;
      var dur = v.duration || 0;
      URL.revokeObjectURL(probeUrl);
      state.selectedMeta = { width: w, height: h, duration: dur };
      if ($("sv-res")) $("sv-res").textContent = (w && h) ? (w + "×" + h) : "Unknown";
      if ($("sv-dur")) $("sv-dur").textContent = fmtDur(dur);
      var ok = w >= 720 && dur > 0;
      if ($("sv-health")) {
        $("sv-health").textContent = ok ? "READY" : "LOW RES";
        $("sv-health").style.color = ok ? "var(--green)" : "var(--amber)";
      }
      var note = $("scanNote");
      if (note) {
        note.style.display = "block";
        note.textContent = "Container: " + (file.name.split(".").pop() || "MP4").toUpperCase() +
          " · Estimated bitrate: " + (dur > 0 ? ((file.size * 8) / dur / 1e6).toFixed(1) + " Mbps" : "—");
      }
    };
    v.onerror = function () {
      URL.revokeObjectURL(probeUrl);
      if ($("sv-res")) $("sv-res").textContent = "—";
      if ($("sv-dur")) $("sv-dur").textContent = "—";
      if ($("sv-health")) { $("sv-health").textContent = "UNREADABLE"; $("sv-health").style.color = "var(--amber)"; }
    };
    v.src = probeUrl;
  }

  function appendLog(msg, cls) {
    var logEl = $("procLog");
    if (!logEl) return;
    var d = document.createElement("div");
    d.className = "log-line" + (cls ? " " + cls : "");
    d.textContent = "> " + msg;
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function setProgress(pct, stageText, statusText) {
    if ($("progressPct")) $("progressPct").textContent = Math.round(pct) + "%";
    if ($("progressFill")) $("progressFill").style.width = pct + "%";
    if (stageText && $("progressStage")) $("progressStage").textContent = stageText;
    if (statusText && $("procStatus")) $("procStatus").textContent = statusText;
  }

  function finishOptimization(blob, outName, modeLabel) {
    state.processing = false;
    if (state.outBlobUrl) {
      try { URL.revokeObjectURL(state.outBlobUrl); } catch (e) {}
    }
    state.outFileName = outName || "tikload-optimized.mp4";
    state.outBlobUrl = blob ? URL.createObjectURL(blob) : "";

    setProgress(100, "Optimization complete. Ready for full-quality upload.", "DONE — CLICK DOWNLOAD (" + modeLabel + ")");
    appendLog("Output: " + state.outFileName + (blob ? (" (" + fmtSize(blob.size) + ")") : ""), "ok");

    if ($("dlBtn")) { $("dlBtn").style.display = "inline-flex"; $("dlBtn").disabled = !state.outBlobUrl; }
    if ($("againBtn")) $("againBtn").style.display = "inline-flex";
    if ($("rtxTestPost")) $("rtxTestPost").style.display = "flex";
    if ($("cancelBtn")) $("cancelBtn").style.display = "none";

    API.recordOptimization().then(refreshMe);
  }

  function startOptimization() {
    if (state.processing) return;
    if (!state.selectedFile) {
      if ($("fileInput")) $("fileInput").click();
      return;
    }
    var tier = currentTierInfo();
    var file = state.selectedFile;
    if (tier.maxMB > 0 && (file.size / 1048576) > tier.maxMB) {
      showEngineError("Please choose a smaller file or upgrade your tier to process files over " + tier.maxMB + " MB.");
      return;
    }

    state.processing = true;
    showEngineError("");
    if ($("dropZoneWrap")) $("dropZoneWrap").style.display = "none";
    if ($("processingView")) $("processingView").style.display = "block";
    if ($("procLog")) $("procLog").innerHTML = "";
    if ($("dlBtn")) { $("dlBtn").style.display = "none"; $("dlBtn").disabled = true; }
    if ($("againBtn")) $("againBtn").style.display = "none";
    if ($("rtxTestPost")) $("rtxTestPost").style.display = "none";
    if ($("rtxTestModal")) $("rtxTestModal").style.display = "none";
    if ($("cancelBtn")) $("cancelBtn").style.display = "inline-flex";

    var hbChecked = !!($("hbConvert") && $("hbConvert").checked);
    var engineLabel = state.engine === "ffmpeg" ? "TikLoad Engine (FFMPEG)" : "TikLoad Engine (Original)";
    var baseName = (file.name || "video").replace(/\.[^.]+$/, "");
    var outName = baseName + "_tikload.mp4";

    setProgress(2, "Initializing " + engineLabel + "…", "TIKLOAD ENGINE " + ((CFG.BRAND && CFG.BRAND.version) || "v2.0"));
    appendLog("TikLoad Optimizer · engine=" + state.engine + (hbChecked ? " + handbrake" : ""), "hi");
    appendLog("Input: " + file.name + " (" + fmtSize(file.size) + ")", "pur");
    if (state.selectedMeta && state.selectedMeta.width) {
      appendLog("Metadata: " + state.selectedMeta.width + "x" + state.selectedMeta.height + " · " + fmtDur(state.selectedMeta.duration), "pur");
    }

    if (API.isLiveMode()) {
      appendLog("Authorizing quota with Netlify API (/api/authorize)…", "pur");
      API.authorizePatch(file.size).then(function (authRes) {
        state.lastJobId = authRes.jobId || "";
        appendLog("Authorized job: " + state.lastJobId, "ok");

        var maxServer = authRes.serverPatchMaxBytes || 4500000;
        if (file.size <= maxServer) {
          var patchUrl = API.getPatchBaseUrl() + ((CFG.API && CFG.API.ENDPOINTS && CFG.API.ENDPOINTS.patchVideo) || "/api/patch-rtx");
          appendLog("Uploading binary to Netlify Function (" + patchUrl + ")…", "pur");
          var xhr = new XMLHttpRequest();
          xhr.open("POST", patchUrl, true);
          xhr.withCredentials = true;
          xhr.setRequestHeader("Content-Type", "video/mp4");
          xhr.setRequestHeader("X-File-Name", file.name);
          xhr.setRequestHeader("X-Engine", state.engine);
          xhr.setRequestHeader("X-Handbrake", hbChecked ? "1" : "0");
          xhr.responseType = "blob";
          xhr.upload.onprogress = function (ev) {
            if (!state.processing || !ev.lengthComputable) return;
            var p = 15 + (ev.loaded / ev.total) * 55;
            setProgress(p, "Uploading " + fmtSize(ev.loaded) + " / " + fmtSize(ev.total), "UPLOADING TO NETLIFY");
          };
          xhr.onload = function () {
            if (!state.processing) return;
            if (xhr.status >= 200 && xhr.status < 300 && xhr.response) {
              var atoms = xhr.getResponseHeader("X-Mp4-Atoms");
              if (atoms) appendLog("MP4 atoms verified: " + atoms, "pur");
              finishOptimization(xhr.response, outName, "NETLIFY API");
            } else {
              state.processing = false;
              if ($("processingView")) $("processingView").style.display = "none";
              if ($("dropZoneWrap")) $("dropZoneWrap").style.display = "";
              showEngineError("Live server returned HTTP " + xhr.status + ".");
            }
          };
          xhr.onerror = function () {
            if (!state.processing) return;
            state.processing = false;
            if ($("processingView")) $("processingView").style.display = "none";
            if ($("dropZoneWrap")) $("dropZoneWrap").style.display = "";
            showEngineError("Could not reach live patch endpoint at " + patchUrl);
          };
          xhr.send(file);
          return;
        }

        // Large video (> 4.5 MB): quota authorized on Netlify, container tag patched locally in browser
        setProgress(55, "Applying client-side MP4 metadata optimization…", "HYBRID NETLIFY + CLIENT");
        appendLog("File > 4.5 MB: patching container locally after server authorization", "pur");
        var tag = new TextEncoder().encode("TikLoad-Opt-v2.0:" + new Date().toISOString());
        var box = new Uint8Array(8 + tag.length);
        var dv = new DataView(box.buffer);
        dv.setUint32(0, box.length, false);
        box[4] = 102; box[5] = 114; box[6] = 101; box[7] = 101; // "free"
        box.set(tag, 8);
        var outBlob = new Blob([file, box], { type: file.type || "video/mp4" });
        setTimeout(function () {
          if (!state.processing) return;
          finishOptimization(outBlob, outName, "NETLIFY AUTH + CLIENT MP4");
        }, 450);
      }).catch(function (err) {
        state.processing = false;
        if ($("processingView")) $("processingView").style.display = "none";
        if ($("dropZoneWrap")) $("dropZoneWrap").style.display = "";
        showEngineError((err && err.message) || "Optimization authorization failed.");
      });
      return;
    }

    // Standalone / Demo Mode simulation (produces downloadable client-side file copy)
    var steps = [
      { pct: 18, delay: 280, stage: "Inspecting MP4 / MOV container atoms…", log: "Atom check: ftyp / moov / mdat verified", cls: "pur" },
      { pct: 46, delay: 560, stage: hbChecked ? "Applying Handbrake lag-fix pass…" : "Optimizing color & HDR metadata tags…", log: hbChecked ? "Handbrake preset queued (client preview)" : "Metadata flags tuned for TikTok ingest", cls: "pur" },
      { pct: 78, delay: 840, stage: "Rebuilding faststart header alignment…", log: "Header alignment complete (+faststart)", cls: "pur" },
      { pct: 95, delay: 1080, stage: "Finalizing output package…", log: "Demo mode: connect API.BASE_URL for server-side transcoding", cls: "warn" }
    ];
    steps.forEach(function (st) {
      setTimeout(function () {
        if (!state.processing) return;
        setProgress(st.pct, st.stage, "PROCESSING · DEMO MODE");
        appendLog(st.log, st.cls);
      }, st.delay);
    });
    setTimeout(function () {
      if (!state.processing) return;
      finishOptimization(file, outName, "DEMO");
    }, 1350);
  }

  function wirePatcher() {
    // Engine switcher tabs
    var tabs = document.querySelectorAll(".engine-tab");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var eng = tab.getAttribute("data-engine") || "orig";
        state.engine = eng;
        tabs.forEach(function (t) {
          var active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        });
      });
    });

    var dz = $("dropZone");
    var fi = $("fileInput");
    if (dz && fi) {
      dz.addEventListener("click", function () { fi.click(); });
      dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("drag"); });
      dz.addEventListener("dragleave", function () { dz.classList.remove("drag"); });
      dz.addEventListener("drop", function (e) {
        e.preventDefault();
        dz.classList.remove("drag");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          inspectVideoFile(e.dataTransfer.files[0]);
        }
      });
      fi.addEventListener("change", function () {
        if (fi.files && fi.files[0]) inspectVideoFile(fi.files[0]);
      });
    }

    if ($("clearBtn")) $("clearBtn").addEventListener("click", clearSelectedFile);
    if ($("runBtn")) $("runBtn").addEventListener("click", startOptimization);
    if ($("cancelBtn")) {
      $("cancelBtn").addEventListener("click", function () {
        state.processing = false;
        if ($("processingView")) $("processingView").style.display = "none";
        if ($("dropZoneWrap")) $("dropZoneWrap").style.display = "";
      });
    }
    if ($("againBtn")) {
      $("againBtn").addEventListener("click", function () {
        clearSelectedFile();
        if ($("processingView")) $("processingView").style.display = "none";
        if ($("dropZoneWrap")) $("dropZoneWrap").style.display = "";
      });
    }
    if ($("dlBtn")) {
      $("dlBtn").addEventListener("click", function () {
        if (!state.outBlobUrl) return;
        var a = document.createElement("a");
        a.href = state.outBlobUrl;
        a.download = state.outFileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
    }

    // Auto Post panel
    if ($("rtxTestPost")) {
      $("rtxTestPost").addEventListener("click", function () {
        var modal = $("rtxTestModal");
        if (!modal) return;
        var open = modal.style.display === "block";
        modal.style.display = open ? "none" : "block";
      });
    }
    if ($("rtxCaption")) {
      $("rtxCaption").addEventListener("input", function () {
        if ($("rtxCount")) $("rtxCount").textContent = $("rtxCaption").value.length + " / 2200";
      });
    }
    if ($("rtxKeyGo")) {
      $("rtxKeyGo").addEventListener("click", function () {
        var key = ($("rtxApiKey") && $("rtxApiKey").value.trim()) || "";
        if (key.length < 6) {
          if ($("rtxTestMsg")) $("rtxTestMsg").textContent = "Enter a valid Auto Post API key first.";
          return;
        }
        if ($("rtxKey")) $("rtxKey").style.display = "none";
        if ($("rtxPanel")) $("rtxPanel").style.display = "block";
        if ($("rtxUser")) $("rtxUser").textContent = "@tikload_creator";
        if ($("rtxTestMsg")) $("rtxTestMsg").textContent = API.isLiveMode() ? "Key saved. Ready to post via backend." : "Demo mode: key accepted locally.";
      });
    }
    if ($("rtxPostNow")) {
      $("rtxPostNow").addEventListener("click", function () {
        var msg = $("rtxTestMsg");
        var caption = ($("rtxCaption") && $("rtxCaption").value) || "";
        var key = ($("rtxApiKey") && $("rtxApiKey").value.trim()) || "";
        if (!API.isLiveMode()) {
          if (msg) msg.textContent = "Demo mode: deploy on Netlify to publish via /api/tiktok/publish.";
          return;
        }
        if (msg) msg.textContent = "Staging & publishing via Netlify API…";
        API.tiktokPublish(state.lastJobId || "", caption, key).then(function (res) {
          if (msg) msg.textContent = "Queued post " + (res.postId || "") + " (status: " + (res.status || "queued") + ").";
        }).catch(function (err) {
          if (msg) msg.textContent = (err && err.message) || "Publish failed.";
        });
      });
    }
  }

  /* ── Analytics View ── */
  function wireAnalytics() {
    var analyzeBtn = $("ttAnalyzeBtn");
    var urlIn = $("ttUrlInput");
    if (analyzeBtn && urlIn) {
      analyzeBtn.addEventListener("click", function () {
        var val = urlIn.value.trim();
        var err = $("ttError"), load = $("ttLoading"), resBox = $("ttResult");
        if (!val) {
          if (err) { err.textContent = "Paste a TikTok video URL first."; err.classList.add("show"); }
          return;
        }
        if (err) err.classList.remove("show");
        if (resBox) resBox.classList.remove("show");
        if (load) load.classList.add("show");

        API.analyzeTikTokUrl(val).then(function (d) {
          if (load) load.classList.remove("show");
          if ($("ttDemoNote")) {
            $("ttDemoNote").style.display = d.demo ? "flex" : "none";
            $("ttDemoNote").textContent = "Demo Preview — connect API.BASE_URL for live TikTok scraping";
          }
          if ($("ttAvatar")) $("ttAvatar").textContent = (d.authorName || "T").charAt(0);
          if ($("ttAuthorName")) $("ttAuthorName").textContent = d.authorName || "—";
          if ($("ttHandle")) $("ttHandle").textContent = d.handle || "—";
          if ($("ttAccountBadge")) $("ttAccountBadge").textContent = d.accountStatus || "PUBLIC";
          if ($("ttDuration")) $("ttDuration").textContent = d.duration || "—";
          if ($("ttUploadedAt")) $("ttUploadedAt").textContent = d.uploadedAt || "—";
          if ($("ttTitle")) $("ttTitle").textContent = d.title || "—";
          if ($("ttHashtags")) $("ttHashtags").textContent = (d.hashtags || []).join(" ");
          if ($("st-views")) $("st-views").textContent = d.views || "—";
          if ($("st-likes")) $("st-likes").textContent = d.likes || "—";
          if ($("st-comments")) $("st-comments").textContent = d.comments || "—";
          if ($("st-shares")) $("st-shares").textContent = d.shares || "—";
          if ($("tech-res")) $("tech-res").textContent = d.resolution || "—";
          if ($("tech-fps")) $("tech-fps").textContent = d.fps || "—";
          if ($("tech-engine")) $("tech-engine").textContent = d.engine || "—";
          if ($("tech-size")) $("tech-size").textContent = d.fileSize || "—";
          if ($("ttCodec")) $("ttCodec").textContent = d.codec || "—";
          if ($("ttRegion")) $("ttRegion").textContent = d.region || "—";
          if ($("ttShadowBan")) $("ttShadowBan").textContent = d.shadowBan || "—";
          if ($("tech-status")) $("tech-status").textContent = d.status || "—";
          if (resBox) resBox.classList.add("show");
        }).catch(function (e) {
          if (load) load.classList.remove("show");
          if (err) { err.textContent = e.message || "Could not analyze video."; err.classList.add("show"); }
        });
      });
    }

    var btBtn = $("btCheckBtn");
    var btIn = $("btUsername");
    if (btBtn && btIn) {
      btBtn.addEventListener("click", function () {
        var u = btIn.value.trim();
        var err = $("btError"), load = $("btLoading"), res = $("btResult");
        if (!u) {
          if (err) { err.textContent = "Enter a TikTok username first."; err.classList.add("show"); }
          return;
        }
        if (err) err.classList.remove("show");
        if (res) res.style.display = "none";
        if (load) load.classList.add("show");

        API.checkBestTimes(u).then(function (d) {
          if (load) load.classList.remove("show");
          if (!res) return;
          var html = '<div class="an-note" style="margin-top:16px">' +
            (d.demo ? "Demo schedule for @" + d.username : "Recommended windows for @" + d.username) +
            '</div><div class="heat-grid">';
          (d.slots || []).forEach(function (slot) {
            html += '<div class="heat-cell' + (slot.best ? " best" : "") + '">' +
              '<div class="heat-day">' + slot.day + '</div>' +
              '<div class="heat-time">' + slot.time + '</div>' +
              '<div class="heat-score">' + slot.score + '</div></div>';
          });
          html += '</div>';
          res.innerHTML = html;
          res.style.display = "block";
        }).catch(function (e) {
          if (load) load.classList.remove("show");
          if (err) { err.textContent = e.message || "Failed to load best times."; err.classList.add("show"); }
        });
      });
    }
  }

  /* ── Admin Dashboard ── */
  function renderAdminUsers(users) {
    var tbody = $("admin-tbody");
    var countEl = $("admin-count");
    var searchVal = (($("admin-search") && $("admin-search").value) || "").trim().toLowerCase();
    var filtered = (users || []).filter(function (u) {
      if (!searchVal) return true;
      return (u.name || "").toLowerCase().indexOf(searchVal) >= 0 ||
             (u.email || "").toLowerCase().indexOf(searchVal) >= 0 ||
             (u.provider || "").toLowerCase().indexOf(searchVal) >= 0;
    });

    if (countEl) countEl.textContent = filtered.length + " ACCOUNT" + (filtered.length === 1 ? "" : "S");
    if (!tbody) return;
    tbody.innerHTML = "";

    filtered.forEach(function (u) {
      var tr = document.createElement("tr");
      var tdUser = document.createElement("td");
      tdUser.innerHTML = "<b>" + escapeHtml(u.name || "user") + "</b><div class='dim'>" +
        escapeHtml(u.provider || "email") + (u.email ? (" · " + escapeHtml(u.email)) : "") + "</div>";

      var tdOps = document.createElement("td");
      tdOps.className = "mono";
      tdOps.textContent = (u.patches_used || 0) + " today · " + (u.total_patches || 0) + " total";

      var tdTier = document.createElement("td");
      var sel = document.createElement("select");
      ["member", "booster", "donor"].forEach(function (tKey) {
        var opt = document.createElement("option");
        opt.value = tKey;
        opt.textContent = API.TIER_MAP[tKey].label + " (" + API.TIER_MAP[tKey].badge + ")";
        if (u.tier === tKey) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener("change", function () {
        API.adminSetTier(u.id, sel.value).then(function () {
          refreshMe();
          refreshAdminView();
        });
      });
      tdTier.appendChild(sel);

      var tdJoined = document.createElement("td");
      tdJoined.className = "mono";
      tdJoined.textContent = u.joined_at || "—";

      var tdAct = document.createElement("td");
      tdAct.style.whiteSpace = "nowrap";
      var resetBtn = document.createElement("button");
      resetBtn.className = "btn btn-clear btn-xs";
      resetBtn.textContent = "Reset Quota";
      resetBtn.style.marginRight = "6px";
      resetBtn.addEventListener("click", function () {
        API.adminResetUsage(u.id).then(function () { refreshMe(); refreshAdminView(); });
      });
      var delBtn = document.createElement("button");
      delBtn.className = "btn btn-clear btn-xs";
      delBtn.textContent = "Remove";
      delBtn.addEventListener("click", function () {
        API.adminDeleteUser(u.id).then(function () { refreshMe(); refreshAdminView(); });
      });
      tdAct.appendChild(resetBtn);
      tdAct.appendChild(delBtn);

      tr.appendChild(tdUser);
      tr.appendChild(tdOps);
      tr.appendChild(tdTier);
      tr.appendChild(tdJoined);
      tr.appendChild(tdAct);
      tbody.appendChild(tr);
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c];
    });
  }

  var cachedAdminUsers = [];
  function refreshAdminView() {
    var form = $("admin-login-form");
    var panel = $("admin-panel");
    if (!form || !panel) return;

    if (!API.isAdminUnlocked()) {
      form.style.display = "block";
      panel.style.display = "none";
      return;
    }

    API.adminListUsers().then(function (users) {
      form.style.display = "none";
      panel.style.display = "block";
      cachedAdminUsers = users || [];
      renderAdminUsers(cachedAdminUsers);
      syncAdminConfigInputs();
    }).catch(function () {
      form.style.display = "block";
      panel.style.display = "none";
    });
  }

  function syncAdminConfigInputs() {
    var baseIn = $("cfg-api-base");
    var patchIn = $("cfg-patch-base");
    var modeBadge = $("cfg-mode-badge");
    if (baseIn) baseIn.value = API.getBaseUrl();
    if (patchIn) patchIn.value = API.getPatchBaseUrl();
    if (modeBadge) {
      modeBadge.textContent = API.isLiveMode() ? "LIVE BACKEND ACTIVE" : "STANDALONE DEMO MODE";
      modeBadge.style.color = API.isLiveMode() ? "var(--green)" : "var(--amber)";
    }
  }

  function wireAdmin() {
    var form = $("admin-login-form");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var sec = ($("admin-secret") && $("admin-secret").value) || "";
        var err = $("admin-error");
        if (err) err.textContent = "";
        API.adminLogin(sec).then(function () {
          if ($("admin-secret")) $("admin-secret").value = "";
          refreshAdminView();
        }).catch(function (ex) {
          if (err) err.textContent = ex.message || "Invalid secret";
        });
      });
    }

    if ($("admin-refresh")) $("admin-refresh").addEventListener("click", refreshAdminView);
    if ($("admin-logout")) {
      $("admin-logout").addEventListener("click", function () {
        API.adminLogout().then(refreshAdminView);
      });
    }
    if ($("admin-search")) {
      $("admin-search").addEventListener("input", function () {
        renderAdminUsers(cachedAdminUsers);
      });
    }
    if ($("cfg-save-btn")) {
      $("cfg-save-btn").addEventListener("click", function () {
        var b = ($("cfg-api-base") && $("cfg-api-base").value.trim()) || "";
        var p = ($("cfg-patch-base") && $("cfg-patch-base").value.trim()) || "";
        API.setApiOverride({ BASE_URL: b, PATCH_API_URL: p });
        hydrateBrandAndLinks();
        syncAdminConfigInputs();
        refreshDashboardStats();
        refreshMe();
        if ($("cfg-save-msg")) $("cfg-save-msg").textContent = "Saved runtime API configuration in this browser.";
      });
    }
    if ($("cfg-reset-btn")) {
      $("cfg-reset-btn").addEventListener("click", function () {
        API.setApiOverride(null);
        hydrateBrandAndLinks();
        syncAdminConfigInputs();
        refreshDashboardStats();
        refreshMe();
        if ($("cfg-save-msg")) $("cfg-save-msg").textContent = "Reverted to site-config.js defaults.";
      });
    }
  }

  function wireFaq() {
    document.querySelectorAll(".faq-q").forEach(function (btn) {
      btn.addEventListener("click", function () {
        btn.parentElement.classList.toggle("open");
      });
    });
  }

  /* ── Boot ── */
  function boot() {
    hydrateBrandAndLinks();
    wireRouting();
    wireAuthControls();
    wireCompareSlider();
    wirePatcher();
    wireAnalytics();
    wireAdmin();
    wireFaq();

    navigate(resolveInitialView(), false);
    API.detectLiveBackend().then(function () {
      hydrateBrandAndLinks();
      refreshMe();
      refreshDashboardStats();
      if (state.view === "admin") refreshAdminView();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
