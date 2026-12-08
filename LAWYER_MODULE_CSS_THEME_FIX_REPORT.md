# Lawyer Module CSS, Theme & Styling Fix Report

**Date:** 2026-12-07  
**Application:** Fight D Fear (WomenSafety) — Next.js 15.5.29 / Tailwind CSS 4  
**Status:** **PASS**

---

## 1. Actual Root Cause
1. **Stale/Corrupted `.next` Static CSS Assets & Local Network Dev Origins:**
   - When `.next` chunks became stale during dev/build transitions or when accessed via the LAN IP (`192.168.0.9:3000`), `/_next/static/css/app/layout.css` could return `404` (`text/plain`) causing browsers to reject the stylesheet with strict MIME checking, rendering unstyled HTML.
   - `next.config.ts` lacked `allowedDevOrigins` for `localhost`, `127.0.0.1`, and the LAN IP (`192.168.0.9`), which Next.js 15.5 requires for cross-origin `/_next/*` dev assets.
   - Additionally, accessing port `3001` (`http://192.168.0.9:3001/lawyer/login`) hits the realtime Socket.IO server (`Internal Server Error`) rather than the Next.js server on port `3000`.
2. **Duplicate Forgot Password Links & Auth Layout Drift:**
   - `src/components/forms/lawyer-login-form.tsx` rendered **two** Forgot Password links: one at line 149 pointing to `/forgot-password?redirect=/lawyer/login` and a duplicate at line 178 pointing to `/lawyer/forgot-password`.
   - `src/app/(lawyer-auth)/layout.tsx` used `max-w-[510px]` and `px-3.5 py-6 sm:px-6 sm:py-10` instead of the Doctor reference (`max-w-[540px]`, `px-4 py-8 sm:px-6 sm:py-12`).
   - `src/components/layout/lawyer-auth-header.tsx` hid the `Home` link on `/lawyer/register`, whereas `doctor-auth-header.tsx` always displays `Home`.
   - `src/app/(lawyer-auth)/lawyer/login/page.tsx` lacked the `signedOut` and `registered` status banners present in `doctors/login/page.tsx`.

---

## 2. Files Modified
| File | Change |
| --- | --- |
| `next.config.ts` | Added `allowedDevOrigins` for `localhost`, `127.0.0.1`, `192.168.0.9`, and `APP_ORIGIN` host |
| `src/components/forms/lawyer-login-form.tsx` | Pointed primary `Forgot Password?` link to `/lawyer/forgot-password` and removed duplicate link |
| `src/app/(lawyer-auth)/layout.tsx` | Matched Doctor Auth layout (`max-w-[540px]`, `px-4 py-8 sm:px-6 sm:py-12`) |
| `src/app/(lawyer-auth)/lawyer/login/page.tsx` | Added `signedOut=1` and `registered=1` status banners matching Doctor Login |
| `src/components/layout/lawyer-auth-header.tsx` | Always render `Home` navigation button on auth pages matching Doctor Auth Header |

---

## 3. Browser, Network & Responsive Verification Results
Verified against a clean production build (`npm run build` + `npm run start:next`) on port `3000`:

| Test | Status | Observed Result |
| --- | --- | --- |
| Doctor Sign In Reference (`/doctors/login`) | **PASSED** | `2` stylesheets (`200 text/css`), `bodyBg: rgb(248, 250, 252)`, `h1Color: rgb(15, 23, 42)` |
| Lawyer Sign In (`http://localhost:3000/lawyer/login`) | **PASSED** | `2` stylesheets (`200 text/css`), `forgotCount: 1`, `btnBg: rgb(244, 63, 94)` (`#F43F5E`), `0` errors |
| Lawyer Sign In (`http://127.0.0.1:3000/lawyer/login`) | **PASSED** | `2` stylesheets (`200 text/css`), `forgotCount: 1`, `btnBg: rgb(244, 63, 94)` |
| Lawyer Sign In (`http://192.168.0.9:3000/lawyer/login`) | **PASSED** | `2` stylesheets (`200 text/css`), `forgotCount: 1`, `btnBg: rgb(244, 63, 94)` |
| Lawyer Register, Forgot Password, Reset Password | **PASSED** | All stylesheets loaded (`200 text/css`), zero overflow |
| Lawyer Dashboard (`/lawyer/dashboard`, `appointments`, `transactions`, `messages`) | **PASSED** | Full Fight D Fear theme, zero failed `/_next/static/*` assets, zero console CSS errors |
| Responsive `375×667`, `390×844`, `768×1024`, `1024×768`, `1280×800`, `1440×900`, `1920×1080` | **PASSED** | `scrollWidth === innerWidth` across all 7 viewports |
| `npm run typecheck`, `npm run lint`, `npm run build` | **PASSED** | `0` TypeScript errors, `0` ESLint errors, production build succeeded |

---

## 4. Screenshots
- Doctor Sign In (Reference): `doctor-login-reference.png`
- Lawyer Sign In (Desktop): `lawyer-login-after-fix.png`
- Lawyer Sign In (LAN IP `192.168.0.9:3000`): `lawyer-login-lan-ip.png`
- Lawyer Sign In (Mobile `375×667`): `lawyer-login-mobile.png`
- Lawyer Registration: `lawyer-register-after-fix.png`
