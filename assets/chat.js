/* TikLoad — Floating AI Chat Assistant Widget */
(function () {
  "use strict";
  if (window.__tikloadChatLoaded) return;
  window.__tikloadChatLoaded = true;

  var STORE_KEY = "tikload_chat_hist_v1";
  var MAX_STORE = 30;
  var SEND_HIST = 10;
  var hist = [];
  try { hist = JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); } catch (e) { hist = []; }

  var style = document.createElement("style");
  style.textContent =
    "#rtxchat-wrap{position:fixed;right:18px;bottom:18px;z-index:9999;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}" +
    "#rtxchat-btn{display:flex;align-items:center;gap:9px;background:#16a34a;color:#fff;border:0;border-radius:999px;padding:15px 24px;cursor:pointer;box-shadow:0 8px 28px rgba(22,163,74,.5);font-size:15px;font-weight:600;transition:transform .15s}" +
    "#rtxchat-btn:hover{transform:translateY(-2px)}" +
    "#rtxchat-btn svg{width:22px;height:22px;fill:#fff}" +
    "#rtxchat-panel{display:none;position:fixed;right:18px;bottom:84px;width:380px;max-width:calc(100vw - 36px);height:540px;max-height:calc(100vh - 120px);background:#0d1117;border:1px solid #21262d;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.55);flex-direction:column;overflow:hidden}" +
    "#rtxchat-panel.open{display:flex}" +
    "#rtxchat-head{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#161b22;border-bottom:1px solid #21262d}" +
    "#rtxchat-head .dot{width:8px;height:8px;border-radius:50%;background:#3fb950;box-shadow:0 0 8px #3fb950}" +
    "#rtxchat-head .t{flex:1}" +
    "#rtxchat-head .t b{display:block;color:#e6edf3;font-size:14px}" +
    "#rtxchat-head .t span{color:#8b949e;font-size:11px}" +
    "#rtxchat-clear{background:0;border:0;color:#8b949e;font-size:11px;cursor:pointer;padding:4px 6px;border-radius:6px}" +
    "#rtxchat-clear:hover{color:#e6edf3;background:#21262d}" +
    "#rtxchat-close{background:0;border:0;color:#8b949e;font-size:18px;cursor:pointer;padding:2px 8px;border-radius:6px;line-height:1}" +
    "#rtxchat-close:hover{color:#e6edf3;background:#21262d}" +
    "#rtxchat-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}" +
    ".rtxchat-m{max-width:85%;padding:9px 12px;border-radius:12px;font-size:13.5px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word;color:#e6edf3}" +
    ".rtxchat-m.user{align-self:flex-end;background:#1f6feb;border-bottom-right-radius:4px}" +
    ".rtxchat-m.ai{align-self:flex-start;background:#161b22;border:1px solid #21262d;border-bottom-left-radius:4px}" +
    ".rtxchat-m.err{align-self:flex-start;background:#3d1d1d;border:1px solid #5c2a2a;color:#ffb3b3}" +
    ".rtxchat-faqs,.rtxchat-suggest{display:flex;flex-direction:column;gap:7px;align-self:flex-start;width:100%;margin-top:2px}" +
    ".rtxchat-chip{background:#161b22;color:#58a6ff;border:1px solid #30363d;border-radius:10px;padding:9px 12px;font-size:12.5px;text-align:left;cursor:pointer;font-family:inherit;transition:border-color .12s, background .12s}" +
    ".rtxchat-chip:hover{background:#21262d;border-color:#58a6ff}" +
    ".rtxchat-typing{display:inline-flex;gap:4px;padding:12px}" +
    ".rtxchat-typing i{width:7px;height:7px;border-radius:50%;background:#8b949e;animation:rtxblink 1.2s infinite}" +
    ".rtxchat-typing i:nth-child(2){animation-delay:.2s}.rtxchat-typing i:nth-child(3){animation-delay:.4s}" +
    "@keyframes rtxblink{0%,80%,100%{opacity:.25}40%{opacity:1}}" +
    "#rtxchat-inputrow{display:flex;gap:8px;padding:10px 12px;background:#161b22;border-top:1px solid #21262d}" +
    "#rtxchat-in{flex:1;resize:none;background:#0d1117;color:#e6edf3;border:1px solid #30363d;border-radius:8px;padding:8px 10px;font-size:15px;font-family:inherit;max-height:96px;outline:0}" +
    "#rtxchat-in:focus{border-color:#3fb950}" +
    "#rtxchat-send{background:#238636;color:#fff;border:0;border-radius:8px;padding:0 16px;font-size:13.5px;font-weight:600;cursor:pointer}" +
    "#rtxchat-send:disabled{opacity:.5;cursor:default}" +
    "@media(max-width:700px){#rtxchat-wrap{right:12px;bottom:calc(72px + env(safe-area-inset-bottom, 0px) + 12px)}#rtxchat-btn{padding:12px 20px}#rtxchat-panel{right:12px;left:12px;width:auto;bottom:calc(72px + env(safe-area-inset-bottom, 0px) + 76px);height:min(500px, calc(100vh - 170px))}}";
  document.head.appendChild(style);

  var host = document.createElement("div");
  host.id = "rtxchat-wrap";
  host.innerHTML =
    '<div id="rtxchat-panel" role="dialog" aria-label="TikLoad assistant">' +
    '  <div id="rtxchat-head"><span class="dot"></span><div class="t"><b>TikLoad Assistant</b><span>AI support · answers instantly</span></div>' +
    '    <button id="rtxchat-clear" title="Clear conversation">Clear</button>' +
    '    <button id="rtxchat-close" title="Close">&#10005;</button></div>' +
    '  <div id="rtxchat-msgs"></div>' +
    '  <div id="rtxchat-inputrow"><textarea id="rtxchat-in" rows="1" placeholder="Ask about the optimizer, tiers, API…"></textarea>' +
    '    <button id="rtxchat-send">Send</button></div>' +
    '</div>' +
    '<button id="rtxchat-btn" aria-label="Open chat"><svg viewBox="0 0 24 24"><path d="M12 3C6.48 3 2 6.94 2 11.8c0 2.6 1.3 4.94 3.4 6.5L5 22l4.2-2.2c.9.2 1.85.34 2.8.34 5.52 0 10-3.94 10-8.8S17.52 3 12 3z"/></svg><span class="rtxchat-label">Chat</span></button>';
  document.body.appendChild(host);

  var panel = document.getElementById("rtxchat-panel");
  var msgs = document.getElementById("rtxchat-msgs");
  var input = document.getElementById("rtxchat-in");
  var sendBtn = document.getElementById("rtxchat-send");
  var btn = document.getElementById("rtxchat-btn");
  var busy = false;

  var FAQ_ANSWERS = {
    "What does TikLoad Optimizer actually do?": "TikLoad optimizes MP4/MOV container atoms and metadata so TikTok applies minimal recompression while keeping your source frames and resolution intact.",
    "What formats work best?": "Use MP4 or MOV encoded in H.264 or H.265 (HEVC) with AAC audio. Export at 1080p or 4K, constant 60 FPS (or 120 FPS on Premium).",
    "What's the recommended bitrate?": "We recommend 10-30 Mbps (up to 40 Mbps for 4K 120fps) so your video stays crisp without hitting TikTok's aggressive re-encode threshold.",
    "How do I connect my own backend API?": "Open site-config.js and set API.BASE_URL to your server URL, or test live endpoints directly from the Admin Dashboard."
  };
  var FAQS = Object.keys(FAQ_ANSWERS);

  function bubble(role, text) {
    var m = document.createElement("div");
    m.className = "rtxchat-m " + (role === "user" ? "user" : role === "err" ? "err" : "ai");
    m.textContent = String(text);
    msgs.appendChild(m);
    msgs.scrollTop = msgs.scrollHeight;
    return m;
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(hist.slice(-MAX_STORE))); } catch (e) {}
  }

  function renderChips(id) {
    var old = document.getElementById("rtxchat-faqs");
    if (old) old.remove();
    var wrap = document.createElement("div");
    wrap.className = "rtxchat-faqs";
    wrap.id = id || "rtxchat-faqs";
    FAQS.forEach(function (q) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "rtxchat-chip";
      b.textContent = q;
      b.addEventListener("click", function () {
        input.value = q;
        send();
      });
      wrap.appendChild(b);
    });
    msgs.appendChild(wrap);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function welcome() {
    if (!hist.length && !msgs.children.length) {
      bubble("ai", "Hey! I'm the TikLoad assistant. Ask me anything, or tap a quick question below:");
    } else if (!msgs.children.length) {
      hist.forEach(function (m) { bubble(m.role === "user" ? "user" : "ai", m.content); });
    }
    renderChips("rtxchat-faqs");
  }

  btn.addEventListener("click", function () {
    var open = panel.classList.toggle("open");
    btn.style.display = open ? "none" : "flex";
    if (open) { welcome(); input.focus(); }
  });
  document.getElementById("rtxchat-close").addEventListener("click", function () {
    panel.classList.remove("open");
    btn.style.display = "flex";
  });
  document.getElementById("rtxchat-clear").addEventListener("click", function () {
    hist = [];
    save();
    msgs.innerHTML = "";
    welcome();
  });

  function localFallbackReply(text) {
    if (FAQ_ANSWERS[text]) return FAQ_ANSWERS[text];
    var lower = text.toLowerCase();
    if (lower.indexOf("api") >= 0 || lower.indexOf("backend") >= 0) return FAQ_ANSWERS["How do I connect my own backend API?"];
    if (lower.indexOf("bitrate") >= 0) return FAQ_ANSWERS["What's the recommended bitrate?"];
    if (lower.indexOf("format") >= 0 || lower.indexOf("mp4") >= 0 || lower.indexOf("mov") >= 0) return FAQ_ANSWERS["What formats work best?"];
    if (lower.indexOf("admin") >= 0) return "Open the Admin view (#admin) and sign in with the admin secret (default demo secret: tikload-admin in site-config.js).";
    return "TikLoad is running in standalone mode. Connect API.BASE_URL in site-config.js to enable live AI chat responses, or tap one of the quick FAQ topics below.";
  }

  function send() {
    var text = input.value.trim();
    if (!text || busy) return;
    busy = true;
    sendBtn.disabled = true;
    hist.push({ role: "user", content: text });
    bubble("user", text);
    var faqBox = document.getElementById("rtxchat-faqs");
    if (faqBox) faqBox.remove();
    input.value = "";
    input.style.height = "auto";

    var typing = document.createElement("div");
    typing.className = "rtxchat-typing";
    typing.innerHTML = "<i></i><i></i><i></i>";
    msgs.appendChild(typing);
    msgs.scrollTop = msgs.scrollHeight;

    var api = window.TikLoadAPI;
    var live = api && api.isLiveMode();
    if (!live) {
      setTimeout(function () {
        typing.remove();
        var reply = localFallbackReply(text);
        hist.push({ role: "assistant", content: reply });
        bubble("ai", reply);
        save();
        busy = false;
        sendBtn.disabled = false;
        input.focus();
      }, 320);
      return;
    }

    fetch(api.endpoint("chat"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history: hist.slice(-SEND_HIST) })
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        typing.remove();
        if (res.ok && res.j && res.j.reply) {
          hist.push({ role: "assistant", content: res.j.reply });
          bubble("ai", res.j.reply);
        } else {
          bubble("err", (res.j && res.j.error) || "Chat service error.");
        }
        save();
      })
      .catch(function () {
        typing.remove();
        bubble("err", "Network error — could not reach the chat API.");
      })
      .finally(function () {
        busy = false;
        sendBtn.disabled = false;
        input.focus();
      });
  }

  sendBtn.addEventListener("click", send);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  });
  input.addEventListener("input", function () {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 96) + "px";
  });
})();
