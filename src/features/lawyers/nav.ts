export type LawyerNavItem = { href: string; label: string; icon: string };
export type LawyerNavGroup = { label: string; items: LawyerNavItem[] };

export const lawyerNavGroups: LawyerNavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/lawyer/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/lawyer/dashboard/consultations", label: "Consultations", icon: "consultations" },
      { href: "/lawyer/dashboard/calendar", label: "Calendar", icon: "calendar" },
      { href: "/lawyer/dashboard/availability", label: "Availability", icon: "availability" },
    ],
  },
  {
    label: "Legal Practice",
    items: [
      { href: "/lawyer/dashboard/clients", label: "Clients", icon: "patients" },
      { href: "/lawyer/dashboard/legal-matters", label: "Legal Matters", icon: "matters" },
      { href: "/lawyer/dashboard/documents", label: "Documents", icon: "prescriptions" },
      { href: "/messages", label: "Messages", icon: "messages" },
    ],
  },
  {
    label: "Financials",
    items: [
      { href: "/lawyer/dashboard/earnings", label: "Earnings", icon: "earnings" },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/lawyer/profile-completion", label: "My Profile", icon: "profile" },
      { href: "/lawyer/verification-status", label: "Verification", icon: "verification" },
      { href: "/notifications", label: "Notifications", icon: "notifications" },
      { href: "/support", label: "Help and Support", icon: "support" },
    ],
  },
];

export const lawyerNav = lawyerNavGroups.flatMap((group) => group.items.map(({ href, label }) => ({ href, label })));
