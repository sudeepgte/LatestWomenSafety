# Design system updates

No second theme was added. Tokens remain in `src/app/globals.css`.

- Primary actions stay on `#E11D48` so white text meets contrast. The brand accent remains `#F43F5E`.
- Inter is still loaded in `src/app/layout.tsx` as `--font-inter`.
- Shared classes added: `.btn-secondary`, `.page-title`, `.data-table`.
- `DashboardShell` accepts optional groups and icon keys. Doctor navigation lives in `src/features/doctors/nav.ts`. Other modules keep a flat link list and pick up the same sidebar, header, and account area.
- Status pills for bookings use the existing success, warning, error, info, and changes palettes in `src/components/doctors/ui.tsx`.
- Reduced-motion handling already in `globals.css` was left in place.
