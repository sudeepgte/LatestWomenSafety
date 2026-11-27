import fs from "node:fs";
import path from "node:path";

const pages = [
  ["src/app/(auth)/doctors/register/page.tsx", "Doctor registration", "DOCTOR"],
  ["src/app/(auth)/doctors/login/page.tsx", "Doctor login", "DOCTOR", "login"],
  ["src/app/(auth)/lawyer/register/page.tsx", "Lawyer registration", "LAWYER"],
  ["src/app/(auth)/lawyer/login/page.tsx", "Lawyer login", "LAWYER", "login"],
  ["src/app/(auth)/fitness/trainer/register/page.tsx", "Trainer registration", "FITNESS_TRAINER"],
  ["src/app/(auth)/fitness/trainer/login/page.tsx", "Trainer login", "FITNESS_TRAINER", "login"],
  ["src/app/(auth)/salons/register/page.tsx", "Salon registration", "SALON_OWNER"],
  ["src/app/(auth)/salons/login/page.tsx", "Salon login", "SALON_OWNER", "login"],
  ["src/app/(auth)/centres/registerCentre/page.tsx", "Centre registration", "MARTIAL_ARTS_CENTRE"],
  ["src/app/(auth)/centres/login/page.tsx", "Centre login", "MARTIAL_ARTS_CENTRE", "login"],
  ["src/app/(auth)/women-events/host/register/page.tsx", "Host registration", "EVENT_HOST"],
  ["src/app/(auth)/women-events/host/login/page.tsx", "Host login", "EVENT_HOST", "login"],
  ["src/app/(auth)/entrepreneur/register/page.tsx", "Entrepreneur registration", "ENTREPRENEUR"],
  ["src/app/(auth)/entrepreneur/login/page.tsx", "Entrepreneur login", "ENTREPRENEUR", "login"],
  ["src/app/(auth)/investor/register/page.tsx", "Investor registration", "INVESTOR"],
  ["src/app/(auth)/investor/login/page.tsx", "Investor login", "INVESTOR", "login"],
  ["src/app/(auth)/admin/login/page.tsx", "Admin login", "ADMIN", "login"],
];

for (const [file, title, role, mode] of pages) {
  const isLogin = mode === "login";
  const next = role === "ADMIN" ? "/admin/dashboard" : "/partner";
  const body = isLogin
    ? `import { AuthForm } from "@/components/forms/auth-form";\nexport default function Page() {\n  return (<><h1 className="text-2xl font-semibold">${title}</h1><div className="mt-4"><AuthForm mode="login" next="${next}" /></div></>);\n}\n`
    : `import { AuthForm } from "@/components/forms/auth-form";\nexport default function Page() {\n  return (<><h1 className="text-2xl font-semibold">${title}</h1><div className="mt-4"><AuthForm mode="register" role="${role}" /></div></>);\n}\n`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
}

console.log(`wrote ${pages.length}`);
