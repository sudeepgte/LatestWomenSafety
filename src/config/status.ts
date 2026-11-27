export const VERIFICATION_LABELS: Record<string, { label: string; detail: string; tone: "success" | "warning" | "error" | "info" | "changes" | "neutral" }> = {
  APPROVED: {
    label: "Profile verified",
    detail: "Your profile is approved for this module. Approval does not extend to any other module.",
    tone: "success",
  },
  PENDING_REVIEW: {
    label: "Verification under review",
    detail: "Your professional profile is awaiting administrator verification. You will receive a notification when your application status changes.",
    tone: "warning",
  },
  CHANGES_REQUESTED: {
    label: "Profile changes required",
    detail: "An administrator asked for updates before this profile can be approved.",
    tone: "changes",
  },
  REJECTED: {
    label: "Application not approved",
    detail: "This application was not approved. Review the note and submit an updated profile if you want it considered again.",
    tone: "error",
  },
  INCOMPLETE: {
    label: "Complete your professional profile",
    detail: "Required profile details are still missing.",
    tone: "error",
  },
  DRAFT: {
    label: "Application in progress",
    detail: "Your application is saved as a draft and is not visible to the public.",
    tone: "neutral",
  },
  SUSPENDED: {
    label: "Account restricted",
    detail: "This profile is suspended and is hidden from public listings.",
    tone: "error",
  },
};

export function verificationCopy(status?: string | null) {
  if (!status) {
    return {
      label: "Profile not started",
      detail: "Create your professional profile and submit it for review before it can appear publicly.",
      tone: "neutral" as const,
    };
  }
  return VERIFICATION_LABELS[status] ?? { label: status, detail: "", tone: "neutral" as const };
}

export const ROLE_LABELS: Record<string, string> = {
  MEMBER: "Member",
  DOCTOR: "Doctor",
  LAWYER: "Lawyer",
  FITNESS_TRAINER: "Fitness trainer",
  SALON_OWNER: "Glow Space provider",
  STYLIST: "Stylist",
  MARTIAL_ARTS_CENTRE: "Martial arts centre",
  EVENT_HOST: "Event host",
  ENTREPRENEUR: "Entrepreneur",
  INVESTOR: "Investor",
  ADMIN: "Administrator",
  SUPER_ADMIN: "Super administrator",
};
