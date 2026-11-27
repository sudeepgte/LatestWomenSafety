# Responsive test report

The layouts use these breakpoints:

- Public content width up to 1440px with 16px mobile padding and 32px desktop padding.
- Partner cards: one column, two columns from 768px, four columns from 1280px.
- Dashboard: stacked until 1024px, then a 260px sidebar and a fluid content column.
- Auth: one column until 1024px, then a branding panel and a 460px form.

A full pass at 360, 768, 1280, and 1440 pixels was not completed in the browser during this change. `npx tsc --noEmit` passed after the layout updates. Visual browser checks should be repeated with `npm run db:up` and `npm run dev` from the project root.
