import type { AppRole } from "@/lib/rbac";

export type ModuleDefinition = {
  key:
    | "DOCTORS"
    | "LAWYERS"
    | "FITNESS"
    | "GLOW_SPACE"
    | "MARTIAL_ARTS"
    | "EVENTS"
    | "ENTREPRENEURS"
    | "INVESTORS";
  title: string;
  short: string;
  href: string;
  description: string;
  partnerRole: AppRole;
  registerHref: string;
  loginHref: string;
  dashboardHref: string;
};

export const MODULES: ModuleDefinition[] = [
  {
    key: "DOCTORS",
    title: "Women Doctors",
    short: "Doctors",
    href: "/doctors",
    description: "Find verified women doctors and book online or in-person consultations.",
    partnerRole: "DOCTOR",
    registerHref: "/doctors/register",
    loginHref: "/doctors/login",
    dashboardHref: "/doctors/dashboard",
  },
  {
    key: "LAWYERS",
    title: "Women Lawyers",
    short: "Lawyers",
    href: "/lawyers",
    description: "Request consultations with verified women lawyers across practice areas.",
    partnerRole: "LAWYER",
    registerHref: "/lawyer/register",
    loginHref: "/lawyer/login",
    dashboardHref: "/lawyer/dashboard",
  },
  {
    key: "FITNESS",
    title: "Fitness & Wellness",
    short: "Fitness & Wellness",
    href: "/fitness",
    description: "Offer professional training, fitness coaching and wellness services.",
    partnerRole: "FITNESS_TRAINER",
    registerHref: "/fitness/trainer/register",
    loginHref: "/fitness/trainer/login",
    dashboardHref: "/fitness/trainer/dashboard",
  },
  {
    key: "GLOW_SPACE",
    title: "Glow Space",
    short: "Glow Space",
    href: "/user/salons",
    description: "Browse salons, stylists, and beauty services, then reserve a time slot.",
    partnerRole: "SALON_OWNER",
    registerHref: "/salons/register",
    loginHref: "/salons/login",
    dashboardHref: "/salons/dashboard",
  },
  {
    key: "MARTIAL_ARTS",
    title: "Martial Arts",
    short: "Martial Arts",
    href: "/centres/allcentres",
    description: "Discover self-defense centres, compare programs, and enroll in a batch.",
    partnerRole: "MARTIAL_ARTS_CENTRE",
    registerHref: "/centres/registerCentre",
    loginHref: "/centres/login",
    dashboardHref: "/centres/dashboard",
  },
  {
    key: "EVENTS",
    title: "Women Events",
    short: "Events",
    href: "/women-events",
    description: "Register for empowerment, health, legal, and community events.",
    partnerRole: "EVENT_HOST",
    registerHref: "/women-events/host/register",
    loginHref: "/women-events/host/login",
    dashboardHref: "/women-events/organizer/dashboard",
  },
  {
    key: "ENTREPRENEURS",
    title: "Women Entrepreneurs",
    short: "Entrepreneurs",
    href: "/entrepreneur",
    description: "Publish a verified business proposal and respond to investor interest.",
    partnerRole: "ENTREPRENEUR",
    registerHref: "/entrepreneur/register",
    loginHref: "/entrepreneur/login",
    dashboardHref: "/entrepreneur/dashboard",
  },
  {
    key: "INVESTORS",
    title: "Women Investors",
    short: "Investors",
    href: "/investor",
    description: "Review approved proposals, ask questions, and record a sandbox pledge.",
    partnerRole: "INVESTOR",
    registerHref: "/investor/register",
    loginHref: "/investor/login",
    dashboardHref: "/investor/dashboard",
  },
];

export function moduleByKey(key: string) {
  return MODULES.find((module) => module.key === key);
}

export type ModuleKey = ModuleDefinition["key"];
