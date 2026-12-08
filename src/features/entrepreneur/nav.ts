import type { NavGroup } from "@/components/layout/dashboard-shell";

export const entrepreneurApprovedNavGroups: NavGroup[] = [
  {
    label: "WORKSPACE",
    items: [
      { href: "/entrepreneur/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/entrepreneur/profile", label: "My Profile", icon: "profile" },
      { href: "/entrepreneur/profile-completion", label: "Verification Status", icon: "shield" },
    ],
  },
  {
    label: "BUSINESS & PROPOSALS",
    items: [
      { href: "/entrepreneur/proposal/create", label: "Create Proposal", icon: "createEvent" },
      { href: "/entrepreneur/proposals", label: "My Proposals", icon: "appointments" },
      { href: "/entrepreneur/interests", label: "Investor Interests", icon: "patients" },
      { href: "/entrepreneur/funding", label: "Funding Progress", icon: "earnings" },
    ],
  },
  {
    label: "FINANCE",
    items: [
      { href: "/entrepreneur/transactions", label: "Transactions", icon: "transactions" },
    ],
  },
  {
    label: "ACCOUNT & SUPPORT",
    items: [
      { href: "/entrepreneur/notifications", label: "Notifications", icon: "notifications" },
      { href: "/support", label: "Help & Support", icon: "support" },
    ],
  },
];

export const entrepreneurOnboardingNavGroups: NavGroup[] = entrepreneurApprovedNavGroups;

export const ENTREPRENEUR_LOCKED_WHEN_NOT_APPROVED = [
  "/entrepreneur/dashboard",
  "/entrepreneur/profile",
  "/entrepreneur/proposal/create",
  "/entrepreneur/proposals",
  "/entrepreneur/interests",
  "/entrepreneur/funding",
  "/entrepreneur/transactions",
  "/entrepreneur/explore-investors",
];
