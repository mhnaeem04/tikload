/* ═══════════════════════════════════════════════════════════════
   TikLoad — Central Site & API Configuration
   Edit this single file to connect your backend API, OAuth providers,
   admin secret fallback, and social links.
   ═══════════════════════════════════════════════════════════════ */
(function (global) {
  "use strict";

  global.TIKLOAD = {
    BRAND: {
      name: "TikLoad",
      methodName: "TikLoad Method",
      version: "v2.0",
      tagline: "Full quality TikTok uploads",
      subtitle: "TikTok Optimizer",
      supportEmail: "support@example.com",
      promo: {
        enabled: true,
        title: "TikLoad AI Enhancer",
        badge: "New",
        subtitle: "Enhance & Upscale videos, Frame Generation, SDR to HDR Convert, Apply AI Upscale.",
        cta: "Get TikLoad Enhancer",
        url: "#tiers"
      }
    },

    /* -----------------------------------------------------------------
       Configurable Backend API
       - MODE: "auto" checks /api/health on the same origin (works
         automatically on Netlify Functions & `npm run dev`), and falls
         back to localStorage Demo Mode on static-only hosts.
       - Set BASE_URL (e.g. "https://your-site.netlify.app") if hosting
         the frontend separately on GitHub Pages.
       ----------------------------------------------------------------- */
    API: {
      MODE: "auto",
      BASE_URL: "",
      PATCH_API_URL: "",
      ENCODER_URL: "",
      ENCODER_STAGE_URL: "",
      TIMEOUT_MS: 20000,
      ENDPOINTS: {
        health: "/api/health",
        stats: "/api/stats",
        me: "/api/me",
        loginDiscord: "/api/discord",
        loginTelegramStart: "/api/tg/start",
        loginGoogle: "/api/auth/google/start",
        loginEmail: "/api/auth/email",
        logout: "/api/logout",
        authorizePatch: "/api/authorize",
        patchVideo: "/api/patch-rtx",
        analyzeVideo: "/api/checker/analyze",
        bestUploadTimes: "/api/checker/best-times",
        chat: "/api/chat",
        adminLogin: "/api/admin/login",
        adminUsers: "/api/admin/users",
        adminUpdateTier: "/api/admin/tier",
        adminResetUsage: "/api/admin/reset-usage",
        adminDeleteUser: "/api/admin/delete-user",
        adminLogout: "/api/admin/logout",
        tiktokPrepare: "/api/tiktok/prepare",
        tiktokPublish: "/api/tiktok/publish",
        tiktokStatus: "/api/tiktok/status",
        tiktokAccount: "/api/tiktok/account"
      }
    },

    /* OAuth Client IDs (optional — used when backend API is connected) */
    AUTH: {
      DISCORD_CLIENT_ID: "",
      DISCORD_REDIRECT_URI: "",
      TELEGRAM_BOT_USERNAME: "TikLoadBot",
      ENABLE_DEMO_LOGIN: true
    },

    /* Standalone Admin Secret (only used when API.BASE_URL is empty) */
    ADMIN: {
      DEMO_SECRET: "tikload-admin"
    },

    /* Default view when opening the site without a hash ("patcher" or "dashboard") */
    DEFAULT_VIEW: "patcher",

    /* Compare slider preview videos (optional — leave empty to use built-in visual preview) */
    COMPARE_MEDIA: {
      VIDEO_HQ: "",
      VIDEO_LQ: ""
    },

    /* Dummy Social & Support Links — replace with your real links later */
    SOCIALS: {
      supportTicket: "#support-ticket",
      discord: "#social-discord",
      discordPremium: "#social-discord-premium",
      tiktok: "#social-tiktok",
      youtube: "#social-youtube",
      telegram: "#social-telegram",
      instagram: "#social-instagram",
      whatsapp: "#social-whatsapp",
      linktree: "#social-linktree",
      guideBypass: "#howto",
      guide4k120: "#howto"
    }
  };
})(window);
