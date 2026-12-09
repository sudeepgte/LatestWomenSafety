import type { ModuleKey } from "@/config/modules";

type PartnerCopy = {
  description: string;
  registerLabel: string;
  loginLabel: string;
};

export const PARTNER_COPY: Record<string, PartnerCopy> = {
  DOCTORS: {
    description: "Connect with patients and manage your medical consultations through Fight D Fear.",
    registerLabel: "Register as Doctor",
    loginLabel: "Doctor Login",
  },
  LAWYERS: {
    description: "Make your legal expertise accessible to women seeking professional guidance.",
    registerLabel: "Register as Lawyer",
    loginLabel: "Lawyer Login",
  },
  FITNESS: {
    description: "Inspire healthier lifestyles through fitness coaching and wellness programs.",
    registerLabel: "Register as Fitness Trainer",
    loginLabel: "Trainer Login",
  },
  GLOW_SPACE: {
    description: "Grow your beauty and personal care business while managing appointments.",
    registerLabel: "Register as Provider",
    loginLabel: "Provider Login",
  },
  MARTIAL_ARTS: {
    description: "Help women develop strength, confidence and self-defense skills.",
    registerLabel: "Register Centre",
    loginLabel: "Centre Login",
  },
  EVENTS: {
    description: "Create meaningful events, workshops and learning experiences for women.",
    registerLabel: "Register as Host",
    loginLabel: "Host Login",
  },
  ENTREPRENEURS: {
    description: "Present your business ideas and explore administrator-reviewed business opportunities.",
    registerLabel: "Register as Entrepreneur",
    loginLabel: "Entrepreneur Login",
  },
  INVESTORS: {
    description: "Apply to join the private investor program and explore eligible business proposals following approval.",
    registerLabel: "Register as Investor",
    loginLabel: "Investor Login",
  },
};

export type PartnerModuleKey = ModuleKey;
