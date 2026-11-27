# Women Doctors test report

Commands run from `C:\Users\user\Desktop\WomenSafety` on 26 Nov 2026.

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | Passed after fixing a possibly undefined rejection reason |
| `npx eslint` on the doctor, admin, form, and seed files touched here | Passed |
| `npx vitest run` | Passed, 1 file, 6 tests in `tests/unit/domain.test.ts` |
| `npx next build` | Passed on Next.js 15.5.29 |

No Playwright spec was added or executed for the doctor journey. The six unit tests cover shared money, slot, capacity, transition, role, and HMAC behavior. They do not by themselves prove the new pages against a live database.

`npm run db:seed` completed successfully after the extra demo doctors were added. The development password printed by the seed remains `[redacted]` for `*@demo.fightdfear.test` accounts.

Browser check on http://localhost:3001: `/doctors` listed 10 verified demo doctors and hid pending, rejected, and changes-requested accounts. `?specialization=Gynecology` returned only Dr. Demo Meera Rao. Her profile showed the saved fee, review, and the next open slots from the server. Signed-in booking, payment, prescription, and admin approval were not clicked through again in this pass.
