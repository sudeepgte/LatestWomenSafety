import type { NavGroup } from "@/components/layout/dashboard-shell";

export const investorApprovedNavGroups: NavGroup[] = [
  {
    label: "INVESTOR PORTAL",
    items: [
      { href: "/investor/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/investor/marketplace", label: "Explore Opportunities", icon: "patients" },
      { href: "/investor/shortlisted", label: "Shortlisted Proposals", icon: "reviews" },
      { href: "/investor/interests", label: "My Interests", icon: "appointments" },
      { href: "/investor/investments", label: "My Investments", icon: "earnings" },
      { href: "/investor/transactions", label: "Transactions", icon: "transactions" },
      { href: "/investor/notifications", label: "Notifications", icon: "notifications" },
      { href: "/investor/profile", label: "Profile", icon: "profile" },
    ],
  },
];

export const investorOnboardingNavGroups: NavGroup[] = [
  {
    label: "ONBOARDING",
    items: [
      { href: "/investor/complete-profile", label: "Profile Completion", icon: "profile" },
      { href: "/investor/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/investor/marketplace", label: "Explore Opportunities", icon: "patients" },
      { href: "/investor/shortlisted", label: "Shortlisted Proposals", icon: "reviews" },
      { href: "/investor/interests", label: "My Interests", icon: "appointments" },
      { href: "/investor/investments", label: "My Investments", icon: "earnings" },
      { href: "/investor/transactions", label: "Transactions", icon: "transactions" },
      { href: "/investor/notifications", label: "Notifications", icon: "notifications" },
    ],
  },
];

export const INVESTOR_LOCKED_WHEN_NOT_APPROVED = [
  "/investor/dashboard",
  "/investor/marketplace",
  "/investor/shortlisted",
  "/investor/interests",
  "/investor/investments",
  "/investor/transactions",
  "/investor/notifications",
  "/investor/profile",
];
