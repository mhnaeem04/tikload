# TikLoad — TikTok Video Optimizer & Analytics

A dark-mode multi-view web application (`TikLoad`) with:
- **TikTok Optimizer (`#patcher`)**: Engine switcher (`Original` / `with FFMPEG`), drag-and-drop video metadata scanner (`Size`, `Resolution`, `Duration`, `Health`), optional Handbrake compression flag, tier limit enforcement, progress terminal log, download output, and optional TikTok Auto Post panel.
- **Dashboard (`#dashboard`)**: Live stats KPIs, user tier banner, interactive Before/After quality comparison slider, and FAQ accordion.
- **Analytics (`#analytics`)**: TikTok video URL analyzer and Best Upload Times checker.
- **Tiers (`#tiers`)** & **How to Use (`#howto`)**: Tier comparison cards/table and 3-step upload guide.
- **User Login (`#login` & modal)**: Discord, Telegram, Google, and Email sign-in (works in Standalone Demo Mode via `localStorage`, or routes to your backend API).
- **Admin Dashboard (`#admin`)**: Protected by admin secret (demo default: `tikload-admin`), account search, live tier override (`Free` / `Booster` / `Premium`), quota reset, and runtime API configuration editor.

## Configuration

Edit [`site-config.js`](./site-config.js) to customize:
- `BRAND`: Site name, version, and promo banner text.
- `API.BASE_URL` & `API.PATCH_API_URL`: Leave empty (`""`) for Standalone Demo Mode on GitHub Pages, or set your backend server URL.
- `ADMIN.DEMO_SECRET`: Default standalone admin secret.
- `SOCIALS`: Replace placeholder links (`#social-*`) with your real links.

## Deploying to GitHub Pages

1. Push the contents of this folder (`index.html`, `site-config.js`, `assets/`) to the root of your GitHub repository (`main` branch).
2. Open **Repository → Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, branch `main`, folder `/ (root)`, and click **Save**.
