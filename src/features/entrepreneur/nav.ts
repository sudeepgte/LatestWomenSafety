import type { NavGroup } from "@/components/layout/dashboard-shell";

export const entrepreneurApprovedNavGroups: NavGroup[] = [
  {
    label: "MAIN",
    items: [
      { href: "/entrepreneur/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/entrepreneur/proposal/create", label: "Create Proposal", icon: "createEvent" },
      { href: "/entrepreneur/proposals", label: "My Proposals", icon: "appointments" },
      { href: "/entrepreneur/interests", label: "Investor Interests", icon: "patients" },
      { href: "/entrepreneur/funding", label: "Funding Progress", icon: "earnings" },
      { href: "/entrepreneur/transactions", label: "Transactions", icon: "transactions" },
      { href: "/entrepreneur/notifications", label: "Notifications", icon: "notifications" },
      { href: "/entrepreneur/profile", label: "Profile", icon: "profile" },
    ],
  },
];

export const entrepreneurOnboardingNavGroups: NavGroup[] = [
  {
    label: "ONBOARDING",
    items: [
      { href: "/entrepreneur/profile-completion", label: "Profile Completion", icon: "profile" },
      { href: "/entrepreneur/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/entrepreneur/proposal/create", label: "Create Proposal", icon: "createEvent" },
      { href: "/entrepreneur/proposals", label: "My Proposals", icon: "appointments" },
      { href: "/entrepreneur/interests", label: "Investor Interests", icon: "patients" },
      { href: "/entrepreneur/funding", label: "Funding Progress", icon: "earnings" },
      { href: "/entrepreneur/transactions", label: "Transactions", icon: "transactions" },
      { href: "/entrepreneur/notifications", label: "Notifications", icon: "notifications" },
    ],
  },
];

export const ENTREPRENEUR_LOCKED_WHEN_NOT_APPROVED = [
  "/entrepreneur/dashboard",
  "/entrepreneur/proposal/create",
  "/entrepreneur/proposals",
  "/entrepreneur/interests",
  "/entrepreneur/funding",
  "/entrepreneur/transactions",
  "/entrepreneur/notifications",
  "/entrepreneur/explore-investors",
  "/entrepreneur/profile",
];
