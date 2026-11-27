# Frontend design system

Fight D Fear uses a rose brand, not purple.

Primary rose is `#F43F5E`. Buttons that show white text use `#E11D48`, because white on `#F43F5E` is about 3.7:1 and misses WCAG AA for normal text. White on `#E11D48` is about 4.7:1. Hover is `#BE123C`. Purple remains only for the Changes Requested status.

Tokens live in `src/app/globals.css` and are mapped into Tailwind as `brand`, `brand-dark` (navy), `accent`, `canvas`, `ink`, `muted`, and `line`. Existing `bg-brand` buttons pick up the accessible rose automatically.

Inter is loaded through `next/font` as `--font-inter`.

Shared pieces:

- `PublicNavbar` and `PublicChrome` for public pages and the guest partner page.
- `DashboardShell` for member, partner, and admin workspaces.
- `StatusBadge` and `VerificationBanner` for human-readable verification states.
- `ModuleIcon` using Lucide, one icon per module.
- `NotificationBell` with an unread count and a short list from `/api/notifications`.

There is no separate shadcn theme file. The project did not have a shadcn installation, so the tokens are applied through global CSS and Tailwind theme variables.
