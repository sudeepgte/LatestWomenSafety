# Frontend component inventory

| Piece | Path | Role |
| --- | --- | --- |
| Tokens and form/button defaults | `src/app/globals.css` | Shared visual rules |
| Module list | `src/config/modules.ts` | Eight module routes |
| Partner card copy | `src/config/partners.ts` | Register and login labels |
| Status copy | `src/config/status.ts` | Human-readable verification labels |
| Module icon | `src/components/common/module-icon.tsx` | Lucide icon per module |
| Status badge and banner | `src/components/common/status-badge.tsx` | Verification presentation |
| Public navbar | `src/components/navigation/public-navbar.tsx` | Marketing and guest partner navigation |
| Public chrome | `src/components/layout/public-chrome.tsx` | Navbar, main, footer |
| Dashboard shell | `src/components/layout/dashboard-shell.tsx` | Sidebar, top bar, mobile menu |
| Notification bell | `src/components/navigation/notification-bell.tsx` | Unread count and preview |
| Auth form | `src/components/forms/auth-form.tsx` | Existing login and registration, restyled |
| Partner frame | `src/components/layout/partner-frame.tsx` | Wider onboarding pages |

Existing page files still own their data loading. The redesign wraps them instead of replacing the APIs.
