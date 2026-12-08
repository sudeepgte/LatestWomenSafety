export type LawyerNavItem = { href: string; label: string; icon: string };
export type LawyerNavGroup = { label: string; items: LawyerNavItem[] };

export const lawyerNavGroups: LawyerNavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/lawyer/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/lawyer/dashboard/appointments", label: "Appointments", icon: "appointments" },
      { href: "/lawyer/dashboard/consultations", label: "Consultations", icon: "consultations" },
      { href: "/lawyer/dashboard/calendar", label: "Calendar", icon: "calendar" },
      { href: "/lawyer/dashboard/availability", label: "Availability", icon: "availability" },
    ],
  },
  {
    label: "Legal Practice",
    items: [
      { href: "/lawyer/dashboard/clients", label: "My Clients", icon: "patients" },
      { href: "/lawyer/dashboard/legal-matters", label: "Legal Matters", icon: "matters" },
      { href: "/lawyer/dashboard/documents", label: "Documents", icon: "prescriptions" },
      { href: "/lawyer/dashboard/messages", label: "Messages", icon: "messages" },
    ],
  },
  {
    label: "Financials",
    items: [
      { href: "/lawyer/dashboard/earnings", label: "Earnings", icon: "earnings" },
      { href: "/lawyer/dashboard/transactions", label: "Transactions", icon: "transactions" },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/lawyer/profile-completion", label: "My Profile", icon: "profile" },
      { href: "/lawyer/verification-status", label: "Verification", icon: "verification" },
      { href: "/lawyer/dashboard/reviews", label: "Reviews", icon: "reviews" },
      { href: "/lawyer/dashboard/notifications", label: "Notifications", icon: "notifications" },
      { href: "/support", label: "Help and Support", icon: "support" },
    ],
  },
];

export const lawyerNav = lawyerNavGroups.flatMap((group) => group.items.map(({ href, label }) => ({ href, label })));

export const LAWYER_LOCKED_WHEN_NOT_APPROVED = [
  "/lawyer/dashboard/appointments",
  "/lawyer/dashboard/consultations",
  "/lawyer/dashboard/calendar",
  "/lawyer/dashboard/availability",
  "/lawyer/dashboard/clients",
  "/lawyer/dashboard/legal-matters",
  "/lawyer/dashboard/documents",
  "/lawyer/dashboard/messages",
  "/lawyer/dashboard/earnings",
  "/lawyer/dashboard/transactions",
  "/lawyer/dashboard/reviews",
];
