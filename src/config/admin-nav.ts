import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Stethoscope,
  Scale,
  Dumbbell,
  Sparkles,
  Shield,
  CalendarDays,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Users,
  Wallet,
  Settings,
  ShieldAlert,
  Sparkle,
} from "lucide-react";

export interface AdminChildNavItem {
  id: string;
  label: string;
  href: string;
  badgeKey?: string;
  exact?: boolean;
}

export interface AdminModuleItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badgeKey?: string;
  href?: string; // Optional direct href if not accordion (e.g. Dashboard)
  children?: AdminChildNavItem[];
}

export interface AdminNavSection {
  id: string;
  label: string;
  items: AdminModuleItem[];
}

export const ADMIN_NAVIGATION: AdminNavSection[] = [
  {
    id: "workspace",
    label: "WORKSPACE",
    items: [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        href: "/admin/dashboard",
      },
    ],
  },
  {
    id: "business-modules",
    label: "BUSINESS MODULES",
    items: [
      {
        id: "doctors",
        label: "Women Doctors",
        icon: Stethoscope,
        badgeKey: "pendingDoctors",
        children: [
          { id: "doctor-overview", label: "Overview", href: "/admin/doctor-overview" },
          { id: "pending-doctors", label: "Pending Applications", href: "/admin/pending-doctors", badgeKey: "pendingDoctors" },
          { id: "verified-doctors", label: "Verified Doctors", href: "/admin/verified-doctors" },
          { id: "changes-requested-doctors", label: "Changes Requested", href: "/admin/changes-requested-doctors" },
          { id: "rejected-doctors", label: "Rejected Applications", href: "/admin/rejected-doctors" },
          { id: "suspended-doctors", label: "Suspended Doctors", href: "/admin/suspended-doctors" },
          { id: "doctor-appointments", label: "Appointments", href: "/admin/doctor-appointments" },
          { id: "doctor-commissions", label: "Commissions", href: "/admin/doctor-commissions" },
          { id: "doctor-reviews", label: "Reviews", href: "/admin/doctor-reviews" },
        ],
      },
      {
        id: "lawyers",
        label: "Women Lawyers",
        icon: Scale,
        badgeKey: "pendingLawyers",
        children: [
          { id: "lawyer-overview", label: "Overview", href: "/admin/lawyer-overview" },
          { id: "pending-lawyers", label: "Pending Applications", href: "/admin/pending-lawyers", badgeKey: "pendingLawyers" },
          { id: "verified-lawyers", label: "Verified Lawyers", href: "/admin/verified-lawyers" },
          { id: "changes-requested-lawyers", label: "Changes Requested", href: "/admin/changes-requested-lawyers" },
          { id: "rejected-lawyers", label: "Rejected Applications", href: "/admin/rejected-lawyers" },
          { id: "suspended-lawyers", label: "Suspended Lawyers", href: "/admin/suspended-lawyers" },
          { id: "lawyer-consultations", label: "Consultations", href: "/admin/lawyer-consultations" },
          { id: "lawyer-matters", label: "Legal Matters", href: "/admin/lawyer-matters" },
          { id: "lawyer-commissions", label: "Commissions", href: "/admin/lawyer-commissions" },
          { id: "lawyer-reviews", label: "Reviews", href: "/admin/lawyer-reviews" },
        ],
      },
      {
        id: "fitness",
        label: "Fitness & Wellness",
        icon: Dumbbell,
        badgeKey: "pendingTrainers",
        children: [
          { id: "fitness-overview", label: "Fitness Overview", href: "/admin/fitness-overview" },
          { id: "pending-trainers", label: "Pending Trainers", href: "/admin/pending-trainers", badgeKey: "pendingTrainers" },
          { id: "verified-trainers", label: "Verified Trainers", href: "/admin/verified-trainers" },
          { id: "changes-requested-trainers", label: "Changes Requested", href: "/admin/changes-requested-trainers" },
          { id: "rejected-trainers", label: "Rejected Trainers", href: "/admin/rejected-trainers" },
          { id: "suspended-trainers", label: "Suspended Trainers", href: "/admin/suspended-trainers" },
          { id: "fitness-bookings", label: "Booking Sessions", href: "/admin/fitness-bookings" },
          { id: "fitness-sessions", label: "Coaching Sessions", href: "/admin/fitness-sessions" },
          { id: "fitness-classes", label: "Group Classes", href: "/admin/fitness-classes" },
          { id: "fitness-packages", label: "Packages & Plans", href: "/admin/fitness-packages" },
          { id: "fitness-attendance", label: "Attendance Oversight", href: "/admin/fitness-attendance" },
          { id: "fitness-transactions", label: "Transactions", href: "/admin/fitness-transactions" },
          { id: "fitness-feedback", label: "Feedback & Complaints", href: "/admin/fitness-feedback" },
        ],
      },
      {
        id: "glow-space",
        label: "Glow Space",
        icon: Sparkles,
        badgeKey: "pendingSalons",
        children: [
          { id: "glow-overview", label: "Overview", href: "/admin/glow-overview" },
          { id: "pending-providers", label: "Pending Applications", href: "/admin/pending-providers", badgeKey: "pendingSalons" },
          { id: "verified-salons", label: "Verified Providers", href: "/admin/verified-salons" },
          { id: "changes-requested-salons", label: "Changes Requested", href: "/admin/changes-requested-salons" },
          { id: "rejected-salons", label: "Rejected Applications", href: "/admin/rejected-salons" },
          { id: "suspended-salons", label: "Suspended Providers", href: "/admin/suspended-salons" },
          { id: "glow-services", label: "Services", href: "/admin/glow-services" },
          { id: "glow-packages", label: "Packages & Offers", href: "/admin/glow-packages" },
          { id: "glow-appointments", label: "Appointments", href: "/admin/glow-appointments" },
          { id: "glow-transactions", label: "Transactions", href: "/admin/transactions?module=GLOW_SPACE" },
          { id: "glow-commissions", label: "Commissions", href: "/admin/commission-management" },
          { id: "glow-reviews", label: "Reviews", href: "/admin/glow-reviews" },
        ],
      },
      {
        id: "martial-arts",
        label: "Martial Arts",
        icon: Shield,
        badgeKey: "pendingCentres",
        children: [
          { id: "martial-overview", label: "Overview", href: "/admin/martial-overview" },
          { id: "martial-pending", label: "Pending Centres", href: "/admin/martial-pending", badgeKey: "pendingCentres" },
          { id: "martial-verified", label: "Verified Centres", href: "/admin/martial-verified" },
          { id: "martial-changes", label: "Changes Requested", href: "/admin/martial-changes" },
          { id: "martial-rejected", label: "Rejected Centres", href: "/admin/martial-rejected" },
          { id: "martial-suspended", label: "Suspended Centres", href: "/admin/martial-suspended" },
          { id: "martial-enrollments", label: "Student Enrollments", href: "/admin/martial-enrollments" },
          { id: "martial-batches", label: "Programs & Batches", href: "/admin/martial-batches" },
          { id: "martial-attendance", label: "Attendance Oversight", href: "/admin/martial-attendance" },
          { id: "martial-grading", label: "Belt Grading & Certificates", href: "/admin/martial-grading" },
          { id: "martial-complaints", label: "Safety & Complaints", href: "/admin/martial-complaints" },
          { id: "martialManagement", label: "Centre Directory", href: "/admin/martialManagement" },
        ],
      },
      {
        id: "women-events",
        label: "Women Events",
        icon: CalendarDays,
        badgeKey: "pendingEvents",
        children: [
          { id: "event-hosts", label: "Event Host Verification", href: "/admin/event-hosts", badgeKey: "pendingEventHosts" },
          { id: "pending-event-hosts", label: "Pending Hosts", href: "/admin/pending-event-hosts", badgeKey: "pendingEventHosts" },
          { id: "events", label: "Event Approvals", href: "/admin/events", badgeKey: "pendingEvents" },
          { id: "published-events", label: "Published Events", href: "/admin/published-events" },
        ],
      },
      {
        id: "women-entrepreneurs",
        label: "Women Entrepreneurs",
        icon: BriefcaseBusiness,
        badgeKey: "pendingEntrepreneurs",
        children: [
          { id: "entrepreneur-overview", label: "Overview", href: "/admin/entrepreneur-overview" },
          { id: "pending-entrepreneurs", label: "Pending Applications", href: "/admin/pending-entrepreneurs", badgeKey: "pendingEntrepreneurs" },
          { id: "verified-entrepreneurs", label: "Verified Entrepreneurs", href: "/admin/verified-entrepreneurs" },
          { id: "changes-requested-entrepreneurs", label: "Changes Requested", href: "/admin/changes-requested-entrepreneurs" },
          { id: "rejected-entrepreneurs", label: "Rejected Applications", href: "/admin/rejected-entrepreneurs" },
          { id: "suspended-entrepreneurs", label: "Suspended Entrepreneurs", href: "/admin/suspended-entrepreneurs" },
          { id: "pending-proposals", label: "Proposal Management", href: "/admin/pending-proposals", badgeKey: "pendingProposals" },
          { id: "entrepreneur-interests", label: "Investor Interests", href: "/admin/investor-interests" },
          { id: "entrepreneur-funding", label: "Funding Progress", href: "/admin/funding-coordination" },
          { id: "entrepreneur-transactions", label: "Transactions", href: "/admin/transactions?module=ENTREPRENEURS" },
          { id: "entrepreneur-reports", label: "Reports & Analytics", href: "/admin/funding-reports" },
        ],
      },
      {
        id: "women-investors",
        label: "Investor & Funding",
        icon: ChartNoAxesCombined,
        badgeKey: "pendingInvestors",
        children: [
          { id: "investor-overview", label: "Overview", href: "/admin/investor-overview" },
          { id: "pending-investors", label: "Pending Applications", href: "/admin/pending-investors", badgeKey: "pendingInvestors" },
          { id: "verified-investors", label: "Verified Investors", href: "/admin/verified-investors" },
          { id: "changes-requested-investors", label: "Changes Requested", href: "/admin/changes-requested-investors" },
          { id: "rejected-investors", label: "Rejected Applications", href: "/admin/rejected-investors" },
          { id: "suspended-investors", label: "Suspended Investors", href: "/admin/suspended-investors" },
          { id: "investor-interests", label: "Interests & Introductions", href: "/admin/investor-interests" },
          { id: "funding-agreements", label: "Agreements", href: "/admin/funding-agreements" },
          { id: "funding-coordination", label: "Funding & Settlements", href: "/admin/funding-coordination" },
          { id: "refunds-disputes", label: "Refunds & Disputes", href: "/admin/refunds-disputes" },
          { id: "funding-reports", label: "Funding Reports & Logs", href: "/admin/funding-reports" },
        ],
      },
      {
        id: "creator-hub",
        label: "Creator Hub",
        icon: Sparkle,
        badgeKey: "openCreatorReports",
        children: [
          { id: "creator-hub-overview", label: "Overview", href: "/admin/creator-hub-overview" },
          { id: "creator-hub-reports", label: "Moderation Queue", href: "/admin/creator-hub-reports", badgeKey: "openCreatorReports" },
          { id: "creator-hub-content", label: "Posts & Reels", href: "/admin/creator-hub-content" },
          { id: "creator-hub-groups", label: "Community Groups", href: "/admin/creator-hub-groups" },
          { id: "creator-hub-restricted", label: "Restricted Accounts", href: "/admin/creator-hub-restricted" },
          { id: "creator-hub-history", label: "Moderation History", href: "/admin/creator-hub-history" },
        ],
      },
    ],
  },
  {
    id: "platform-operations",
    label: "PLATFORM OPERATIONS",
    items: [
      {
        id: "user-management",
        label: "User Management",
        icon: Users,
        children: [
          { id: "members", label: "Members", href: "/admin/members" },
        ],
      },
      {
        id: "finance",
        label: "Finance",
        icon: Wallet,
        children: [
          { id: "transactions", label: "Transactions", href: "/admin/transactions" },
          { id: "commission-management", label: "Commission Management", href: "/admin/commission-management" },
        ],
      },
      {
        id: "safety-sos",
        label: "Safety & SOS",
        icon: ShieldAlert,
        href: "/admin/sos",
      },
      {
        id: "system-management",
        label: "System Management",
        icon: Settings,
        children: [
          { id: "audit", label: "Audit Log", href: "/admin/audit" },
        ],
      },
    ],
  },
];
