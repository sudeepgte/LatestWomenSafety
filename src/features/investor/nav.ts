import type { NavGroup } from "@/components/layout/dashboard-shell";

export const investorApprovedNavGroups: NavGroup[] = [
  {
    label: "WORKSPACE",
    items: [
      { href: "/investor/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/investor/profile", label: "My Profile", icon: "profile" },
      { href: "/investor/complete-profile", label: "Verification Status", icon: "shield" },
    ],
  },
  {
    label: "INVESTMENT OPPORTUNITIES",
    items: [
      { href: "/investor/marketplace", label: "Explore Opportunities", icon: "patients" },
      { href: "/investor/shortlisted", label: "Shortlisted Proposals", icon: "reviews" },
      { href: "/investor/interests", label: "My Interests", icon: "appointments" },
    ],
  },
  {
    label: "PORTFOLIO & FINANCE",
    items: [
      { href: "/investor/investments", label: "My Investments", icon: "earnings" },
      { href: "/investor/transactions", label: "Transactions", icon: "transactions" },
    ],
  },
  {
    label: "ACCOUNT & SUPPORT",
    items: [
      { href: "/investor/notifications", label: "Notifications", icon: "notifications" },
      { href: "/support", label: "Help & Support", icon: "support" },
    ],
  },
];

export const investorOnboardingNavGroups: NavGroup[] = [
  {
    label: "ONBOARDING",
    items: [
      { href: "/investor/complete-profile", label: "Profile Completion", icon: "shield" },
    ],
  },
  {
    label: "INVESTMENT OPPORTUNITIES",
    items: [
      { href: "/investor/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/investor/marketplace", label: "Explore Opportunities", icon: "patients" },
      { href: "/investor/shortlisted", label: "Shortlisted Proposals", icon: "reviews" },
      { href: "/investor/interests", label: "My Interests", icon: "appointments" },
    ],
  },
  {
    label: "PORTFOLIO & FINANCE",
    items: [
      { href: "/investor/investments", label: "My Investments", icon: "earnings" },
      { href: "/investor/transactions", label: "Transactions", icon: "transactions" },
    ],
  },
  {
    label: "ACCOUNT & SUPPORT",
    items: [
      { href: "/investor/notifications", label: "Notifications", icon: "notifications" },
      { href: "/support", label: "Help & Support", icon: "support" },
    ],
  },
];

export const INVESTOR_LOCKED_WHEN_NOT_APPROVED = [
  "/investor/dashboard",
  "/investor/profile",
  "/investor/marketplace",
  "/investor/shortlisted",
  "/investor/interests",
  "/investor/investments",
  "/investor/transactions",
];
