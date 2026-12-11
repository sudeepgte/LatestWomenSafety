import type { NavGroup } from "@/components/layout/dashboard-shell";

export const eventHostNavGroups: NavGroup[] = [
  {
    label: "MAIN",
    items: [
      { href: "/women-events/organizer/dashboard", label: "Dashboard", icon: "overview" },
      { href: "/women-events/organizer/events", label: "My Events", icon: "calendar" },
      { href: "/women-events/host/create-event", label: "Create Event", icon: "createEvent" },
      { href: "/women-events/organizer/drafts", label: "Draft Events", icon: "drafts" },
    ],
  },
  {
    label: "EVENT MANAGEMENT",
    items: [
      { href: "/women-events/organizer/registrations", label: "Attendees", icon: "patients" },
      { href: "/women-events/organizer/scanner", label: "QR Scanner", icon: "verification" },
      { href: "/women-events/organizer/notifications", label: "Notifications", icon: "notifications" },
    ],
  },
  {
    label: "ACCOUNT",
    items: [
      { href: "/women-events/organizer/profile-completion", label: "Profile Completion", icon: "profile" },
    ],
  },
];

export const EVENT_HOST_LOCKED_WHEN_NOT_APPROVED = [
  "/women-events/organizer/events",
  "/women-events/host/create-event",
  "/women-events/organizer/drafts",
  "/women-events/organizer/registrations",
  "/women-events/organizer/scanner",
];
