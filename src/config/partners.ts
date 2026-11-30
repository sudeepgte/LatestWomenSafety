import type { ModuleKey } from "@/config/modules";

type PartnerCopy = {
  description: string;
  registerLabel: string;
  loginLabel: string;
};

export const PARTNER_COPY: Record<string, PartnerCopy> = {
  DOCTORS: {
    description: "Connect with patients, offer consultations and manage your professional practice.",
    registerLabel: "Register as Doctor",
    loginLabel: "Doctor Login",
  },
  LAWYERS: {
    description: "Provide trusted legal guidance and connect with clients seeking professional assistance.",
    registerLabel: "Register as Lawyer",
    loginLabel: "Lawyer Login",
  },
  FITNESS: {
    description: "Offer professional training, fitness coaching and wellness services.",
    registerLabel: "Register as Fitness Trainer",
    loginLabel: "Trainer Login",
  },
  GLOW_SPACE: {
    description: "Grow your salon, beauty or wellness business and manage customer appointments.",
    registerLabel: "Register as Provider",
    loginLabel: "Provider Login",
  },
  MARTIAL_ARTS: {
    description: "Empower women through martial arts, confidence-building and self-defense programs.",
    registerLabel: "Register Centre",
    loginLabel: "Centre Login",
  },
  EVENTS: {
    description: "Create meaningful events, workshops and community experiences.",
    registerLabel: "Register as Host",
    loginLabel: "Host Login",
  },
  ENTREPRENEURS: {
    description: "Present your business ideas and connect with potential investors.",
    registerLabel: "Register as Entrepreneur",
    loginLabel: "Entrepreneur Login",
  },
  INVESTORS: {
    description: "Discover promising business proposals and connect with women entrepreneurs.",
    registerLabel: "Register as Investor",
    loginLabel: "Investor Login",
  },
};

export type PartnerModuleKey = ModuleKey;
