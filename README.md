# Fight D Fear

Fight D Fear is a Next.js application for eight women-focused services: doctors, lawyers, fitness, Glow Space salons, martial arts, events, entrepreneurs, and investors. One member account can use every module. Partner approval is separate for each module.

## Technology

- Next.js 15.5.29, React 19, TypeScript
- Prisma 6.19.3
- Tailwind CSS 4 and Inter
- Vitest and Playwright 1.55
- Local development database: embedded PGlite on `127.0.0.1:5433`
- Payments: sandbox unless Razorpay keys are configured

Do not upgrade these dependencies as part of documentation work.

## Local development

```bash
npm install
copy .env.example .env
npm run db:up
npm run db:apply
npm run db:seed
npm run dev
```

The app runs at http://localhost:3000. `npm run db:up` starts PGlite. Prisma's migration engine cannot use that server's prepared statements, so local schema changes use `npm run db:apply`. A real PostgreSQL database should use `npm run db:migrate`.

Demo account addresses look like `member@demo.fightdfear.test`. The seed script prints the development password. The seed does not overwrite a non-demo user that already exists.

## Documentation

- [Documentation index](docs/README.md)
- [Architecture](docs/architecture/PROJECT_ARCHITECTURE.md)
- [Deployment](docs/deployment/DEPLOYMENT_GUIDE.md)
- [Design system](docs/design-system/FRONTEND_DESIGN_SYSTEM.md)
- [Women Doctors](docs/modules/doctors/README.md)
- [Archive](docs/archive/README.md)

## Module status

| Module | Status |
| --- | --- |
| Women Doctors | Local baseline. Ready for the next module. Not approved for live production, live payments, or clinical video. |
| Women Lawyers | Not started |
| Fitness, Glow Space, martial arts, events, entrepreneurs, investors | Shared discovery and partner shells exist. Not the current implementation focus |

## Testing

```bash
npm run typecheck
npm run lint
npm run test
npx playwright test tests/e2e/doctors/doctors-full-suite.spec.ts
npm run build
```

Playwright uses the installed Google Chrome channel. The doctor suite expects the app on port 3000 and the local database on port 5433. Latest doctor results are in [docs/modules/doctors/TESTING.md](docs/modules/doctors/TESTING.md).

## Intentional limits

- Payments run in sandbox mode unless Razorpay keys are present. A successful payment requires a server-checked HMAC.
- Investment records are non-binding sandbox pledges.
- Email is logged when SMTP is not configured. Background jobs use Postgres when Redis is not configured.
- SOS, commerce, jobs, creator content, and financial literacy are not part of this application.

# LatestWomenSafety
