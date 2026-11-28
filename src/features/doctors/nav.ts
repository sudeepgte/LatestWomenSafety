export type DoctorNavItem = { href: string; label: string; icon: string };
export type DoctorNavGroup = { label: string; items: DoctorNavItem[] };

export const doctorNavGroups: DoctorNavGroup[] = [
  {
    label: "Profile & Overview",
    items: [
      { href: "/doctors/profile-completion", label: "My Profile", icon: "profile" },
      { href: "/doctors/dashboard", label: "Dashboard", icon: "overview" },
    ],
  },
  {
    label: "Practice",
    items: [
      { href: "/doctors/dashboard/appointments", label: "Appointments", icon: "appointments" },
      { href: "/doctors/dashboard/patients", label: "Patients", icon: "patients" },
      { href: "/doctors/dashboard/availability", label: "Availability", icon: "availability" },
      { href: "/doctors/dashboard/calendar", label: "Calendar", icon: "calendar" },
    ],
  },
  {
    label: "Clinical",
    items: [
      { href: "/doctors/dashboard/consultations", label: "Consultations", icon: "consultations" },
      { href: "/doctors/dashboard/prescriptions", label: "Prescriptions", icon: "prescriptions" },
      { href: "/doctors/dashboard/messages", label: "Messages", icon: "messages" },
    ],
  },
  {
    label: "Finance",
    items: [
      { href: "/doctors/dashboard/earnings", label: "Earnings", icon: "earnings" },
      { href: "/doctors/dashboard/transactions", label: "Transactions", icon: "transactions" },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/doctors/verification-status", label: "Verification", icon: "verification" },
      { href: "/doctors/dashboard/reviews", label: "Reviews", icon: "reviews" },
      { href: "/notifications", label: "Notifications", icon: "notifications" },
      { href: "/support", label: "Help and support", icon: "support" },
    ],
  },
];

export const doctorNav = doctorNavGroups.flatMap((group) => group.items.map(({ href, label }) => ({ href, label })));

export const DOCTOR_LOCKED_WHEN_NOT_APPROVED = [
  "/doctors/dashboard",
  "/doctors/dashboard/appointments",
  "/doctors/dashboard/patients",
  "/doctors/dashboard/availability",
  "/doctors/dashboard/calendar",
  "/doctors/dashboard/consultations",
  "/doctors/dashboard/prescriptions",
  "/doctors/dashboard/messages",
  "/doctors/dashboard/earnings",
  "/doctors/dashboard/transactions",
  "/doctors/dashboard/reviews",
];
