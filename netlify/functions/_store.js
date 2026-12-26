"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const TMP_PATH = path.join("/tmp", "tikload-netlify-store.json");
const START_TIME = Date.now();

const TIER_MAP = {
  member: { key: "member", label: "Free", badge: "MEMBER", maxMB: 100, dailyLimit: 3, maxRes: "1080p", maxFps: "60 FPS" },
  booster: { key: "booster", label: "Booster", badge: "BOOSTER", maxMB: 200, dailyLimit: 5, maxRes: "1440p", maxFps: "60 FPS" },
  donor: { key: "donor", label: "Premium", badge: "PREMIUM", maxMB: 0, dailyLimit: null, maxRes: "4K", maxFps: "120 FPS" }
};

function getSigningSecret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_SECRET || "tikload-default-signing-secret-change-in-netlify";
}

function getAdminSecret() {
  return process.env.ADMIN_SECRET || "tikload-admin";
}

function defaultState() {
  return {
    users: [
      { id: "usr_101", name: "rafi_edits", email: "rafi@example.com", provider: "discord", tier: "donor", patches_used: 4, total_patches: 38, joined_at: "2026-11-12" },
      { id: "usr_102", name: "nadia_vfx", email: "nadia@example.com", provider: "telegram", tier: "booster", patches_used: 2, total_patches: 19, joined_at: "2026-11-28" },
      { id: "usr_103", name: "samiul_4k", email: "samiul@example.com", provider: "google", tier: "member", patches_used: 1, total_patches: 7, joined_at: "2026-12-09" },
      { id: "usr_104", name: "arafat_clips", email: "arafat@example.com", provider: "email", tier: "member", patches_used: 3, total_patches: 12, joined_at: "2026-12-18" }
    ],
    stats: {
      total_patches: 1428,
      patches_today: 46,
      last_patch_at: Date.now() - 180000
    },
    tiktokJobs: {}
  };
}

function hasUpstash() {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

async function upstashCmd(args) {
  const url = process.env.UPSTASH_REDIS_REST_URL.replace(/\/+$/, "");
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.UPSTASH_REDIS_REST_TOKEN,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(args)
  });
  if (!res.ok) throw new Error("Upstash error " + res.status);
  return res.json();
}

async function loadState() {
  if (hasUpstash()) {
    try {
      const r = await upstashCmd(["GET", "tikload:state:v1"]);
      if (r && r.result) {
        const parsed = JSON.parse(r.result);
        if (parsed && Array.isArray(parsed.users)) return parsed;
      }
    } catch (e) {
      // Fall back to /tmp if Upstash is temporarily unavailable
    }
  }
  try {
    if (fs.existsSync(TMP_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_PATH, "utf8"));
      if (parsed && Array.isArray(parsed.users)) return parsed;
    }
  } catch (e) {}
  const fresh = defaultState();
  await saveState(fresh);
  return fresh;
}

async function saveState(state) {
  const json = JSON.stringify(state);
  try { fs.writeFileSync(TMP_PATH, json, "utf8"); } catch (e) {}
  if (hasUpstash()) {
    try { await upstashCmd(["SET", "tikload:state:v1", json]); } catch (e) {}
  }
}

/* ── Signed Cookie Helpers ── */
function signToken(payloadObj) {
  const data = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSigningSecret()).update(data).digest("base64url");
  return data + "." + sig;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const expected = crypto.createHmac("sha256", getSigningSecret()).update(parts[0]).digest("base64url");
  const a = Buffer.from(parts[1]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const obj = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (obj.exp && Date.now() > obj.exp) return null;
    return obj;
  } catch (e) {
    return null;
  }
}

function parseCookies(headerStr) {
  const out = {};
  if (!headerStr) return out;
  headerStr.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx < 0) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch (e) { out[k] = v; }
  });
  return out;
}

function buildCookie(name, value, maxAgeSec, isSecure) {
  const parts = [
    name + "=" + encodeURIComponent(value),
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=" + String(maxAgeSec)
  ];
  if (isSecure) parts.push("Secure");
  return parts.join("; ");
}

function getUptimeSeconds() {
  return Math.max(1, Math.floor((Date.now() - START_TIME) / 1000));
}

function formatMe(user) {
  if (!user) return { logged_in: false };
  const t = TIER_MAP[user.tier] || TIER_MAP.member;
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

module.exports = {
  TIER_MAP,
  getAdminSecret,
  hasUpstash,
  loadState,
  saveState,
  signToken,
  verifyToken,
  parseCookies,
  buildCookie,
  getUptimeSeconds,
  formatMe
};
