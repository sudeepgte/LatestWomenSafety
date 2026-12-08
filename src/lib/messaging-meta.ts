export const MESSAGING_MODULE_ORDER = [
  "DOCTORS",
  "LAWYERS",
  "FITNESS",
  "GLOW_SPACE",
  "MARTIAL_ARTS",
  "EVENTS",
  "ENTREPRENEURS",
  "INVESTORS",
] as const;

export type MessagingModuleKey = (typeof MESSAGING_MODULE_ORDER)[number];

export const MODULE_DISPLAY_NAME: Record<string, string> = {
  DOCTORS: "Women Doctors",
  LAWYERS: "Women Lawyers",
  FITNESS: "Fitness & Wellness",
  GLOW_SPACE: "Glow Space",
  MARTIAL_ARTS: "Martial Arts",
  EVENTS: "Women Events",
  ENTREPRENEURS: "Women Entrepreneurs",
  INVESTORS: "Investor & Funding",
};

export function moduleDisplayName(module: string): string {
  return MODULE_DISPLAY_NAME[module] || module.replaceAll("_", " ");
}

export function moduleBookingHref(module: string, viewerRole: string): string {
  if (module === "DOCTORS") {
    return viewerRole === "DOCTOR" ? "/doctors/dashboard/appointments" : "/doctors/myAppointments";
  }
  if (module === "LAWYERS") {
    return viewerRole === "LAWYER" ? "/lawyer/dashboard/appointments" : "/lawyers/consultations";
  }
  if (module === "FITNESS") {
    return viewerRole === "FITNESS_TRAINER" ? "/fitness/trainer/bookings" : "/fitness/my-bookings";
  }
  if (module === "GLOW_SPACE") {
    return viewerRole === "SALON_OWNER" || viewerRole === "STYLIST"
      ? "/salons/appointments"
      : "/user/bookings";
  }
  if (module === "MARTIAL_ARTS") {
    return viewerRole === "MARTIAL_ARTS_CENTRE" ? "/centres/students" : "/centres/my-enrollments";
  }
  if (module === "EVENTS") {
    return viewerRole === "EVENT_HOST"
      ? "/women-events/organizer/registrations"
      : "/women-events/my-registrations";
  }
  if (module === "ENTREPRENEURS") {
    return viewerRole === "ENTREPRENEUR" ? "/entrepreneur/dashboard" : "/investor/dashboard";
  }
  if (module === "INVESTORS") {
    return viewerRole === "INVESTOR" ? "/investor/dashboard" : "/entrepreneur/dashboard";
  }
  return "/dashboard";
}

export function clientSideCounterpartyDesignation(module: string, peerRole: string): string {
  switch (module) {
    case "DOCTORS":
      return "Patient";
    case "LAWYERS":
      return "Client";
    case "FITNESS":
      return "Trainee";
    case "GLOW_SPACE":
      return "Customer";
    case "MARTIAL_ARTS":
      return "Student";
    case "EVENTS":
      return "Participant";
    case "ENTREPRENEURS":
      return peerRole === "INVESTOR" ? "Investor" : "Member";
    case "INVESTORS":
      return peerRole === "ENTREPRENEUR" ? "Entrepreneur" : "Member";
    default:
      return "Member";
  }
}

export type PeerProfileSnapshot = {
  role: string;
  doctorProfile?: {
    specialization?: string | null;
    clinicName?: string | null;
    professionalData?: unknown;
  } | null;
  lawyerProfile?: {
    practiceAreas?: string | null;
    professionalData?: unknown;
  } | null;
  trainerProfile?: {
    specializations?: string | null;
    professionalData?: unknown;
  } | null;
  ownedSalon?: {
    name?: string | null;
    providerType?: string | null;
    designation?: string | null;
    photoFileId?: string | null;
    logoFileId?: string | null;
    primarySpecialization?: string | null;
  } | null;
  centreProfile?: {
    name?: string | null;
    designation?: string | null;
    logoFileId?: string | null;
  } | null;
  eventHostProfile?: {
    organization?: string | null;
    professionalData?: unknown;
  } | null;
  entrepreneurProfile?: {
    businessName?: string | null;
    professionalData?: unknown;
  } | null;
  investorProfile?: {
    industries?: string | null;
    professionalData?: unknown;
  } | null;
  memberProfile?: {
    avatarKey?: string | null;
  } | null;
};

function readPersonalAvatar(pd: unknown): string | null {
  if (!pd || typeof pd !== "object" || Array.isArray(pd)) return null;
  const obj = pd as {
    personal?: { avatarFileId?: string | null };
    photoFileId?: string | null;
    avatarFileId?: string | null;
  };
  return obj.personal?.avatarFileId || obj.photoFileId || obj.avatarFileId || null;
}

function readCustomDesignation(pd: unknown): string | null {
  if (!pd || typeof pd !== "object" || Array.isArray(pd)) return null;
  const obj = pd as {
    personal?: { designation?: string | null };
    experience?: { currentDesignation?: string | null };
  };
  const d = obj.personal?.designation || obj.experience?.currentDesignation;
  return typeof d === "string" && d.trim() ? d.trim() : null;
}

export function resolvePeerMessagingMeta(
  peer: PeerProfileSnapshot,
  module: string,
): {
  designation: string;
  moduleLabel: string;
  subtitle: string;
  avatarFileId: string | null;
  businessName: string | null;
} {
  const moduleLabel = moduleDisplayName(module);

  if (peer.role === "MEMBER") {
    const designation = clientSideCounterpartyDesignation(module, peer.role);
    return {
      designation,
      moduleLabel,
      subtitle: `${designation} · ${moduleLabel}`,
      avatarFileId: peer.memberProfile?.avatarKey || null,
      businessName: null,
    };
  }

  let designation = "";
  let avatarFileId: string | null = null;
  let businessName: string | null = null;

  if (module === "DOCTORS" || peer.role === "DOCTOR") {
    designation = peer.doctorProfile?.specialization?.trim() || "Doctor";
    avatarFileId = readPersonalAvatar(peer.doctorProfile?.professionalData);
    businessName = peer.doctorProfile?.clinicName?.trim() || null;
  } else if (module === "LAWYERS" || peer.role === "LAWYER") {
    designation =
      readCustomDesignation(peer.lawyerProfile?.professionalData) || "Advocate";
    avatarFileId = readPersonalAvatar(peer.lawyerProfile?.professionalData);
  } else if (module === "FITNESS" || peer.role === "FITNESS_TRAINER") {
    designation =
      readCustomDesignation(peer.trainerProfile?.professionalData) ||
      "Fitness Trainer";
    avatarFileId = readPersonalAvatar(peer.trainerProfile?.professionalData);
  } else if (module === "GLOW_SPACE" || peer.role === "SALON_OWNER" || peer.role === "STYLIST") {
    const salon = peer.ownedSalon;
    designation =
      salon?.designation?.trim() ||
      (salon?.providerType === "INDEPENDENT" || peer.role === "STYLIST"
        ? "Independent Stylist"
        : "Salon Owner");
    avatarFileId = salon?.photoFileId || salon?.logoFileId || null;
    businessName = salon?.name?.trim() || null;
  } else if (module === "MARTIAL_ARTS" || peer.role === "MARTIAL_ARTS_CENTRE") {
    designation =
      peer.centreProfile?.designation?.trim() || "Centre Owner / Head Coach";
    avatarFileId = peer.centreProfile?.logoFileId || null;
    businessName = peer.centreProfile?.name?.trim() || null;
  } else if (module === "EVENTS" || peer.role === "EVENT_HOST") {
    designation = "Event Organizer";
    avatarFileId = readPersonalAvatar(peer.eventHostProfile?.professionalData);
    businessName = peer.eventHostProfile?.organization?.trim() || null;
  } else if (module === "ENTREPRENEURS" || peer.role === "ENTREPRENEUR") {
    designation = "Entrepreneur";
    avatarFileId = readPersonalAvatar(peer.entrepreneurProfile?.professionalData);
    businessName = peer.entrepreneurProfile?.businessName?.trim() || null;
  } else if (module === "INVESTORS" || peer.role === "INVESTOR") {
    designation = "Investor";
    avatarFileId = readPersonalAvatar(peer.investorProfile?.professionalData);
  }

  if (!designation) {
    designation = clientSideCounterpartyDesignation(module, peer.role);
  }
  if (!avatarFileId) {
    avatarFileId = peer.memberProfile?.avatarKey || null;
  }

  return {
    designation,
    moduleLabel,
    subtitle: `${designation} · ${moduleLabel}`,
    avatarFileId,
    businessName,
  };
}
