export type ClientCaseUpdate = {
  id: string;
  title: string;
  description: string;
  nextSteps?: string | null;
  documentIds?: string[];
  publishedAt: string;
  publishedBy: string;
};

export type MatterClosureInfo = {
  reason: string;
  finalSummary: string;
  memberMessage: string;
  nextSteps?: string | null;
  closedAt: string;
  closedBy: string;
};

export type MatterActivityItem = {
  id: string;
  type:
    | "MATTER_OPENED"
    | "STATUS_UPDATED"
    | "UPDATE_PUBLISHED"
    | "DOCUMENT_UPLOADED"
    | "DOCUMENT_SHARED"
    | "CLIENT_DOCUMENT_SUBMITTED"
    | "CONFLICT_SCREENED"
    | "MATTER_CLOSED";
  title: string;
  description?: string | null;
  actorName: string;
  actorRole: "LAWYER" | "MEMBER";
  clientVisible: boolean;
  createdAt: string;
};

export type MatterSharedPayload = {
  updates: ClientCaseUpdate[];
  closure?: MatterClosureInfo | null;
  activityLog: MatterActivityItem[];
};

export const CLOSURE_REASONS = [
  "Consultation completed — no further assistance required",
  "Legal guidance provided",
  "Matter resolved",
  "Client requested closure",
  "Referred for further legal assistance",
  "Unable to continue representation",
  "Other reason",
] as const;

export const MATTER_PROGRESS_STAGES = [
  { key: "OPENED", label: "Case Opened" },
  { key: "REVIEW", label: "Under Review" },
  { key: "ACTIVE", label: "In Progress" },
  { key: "AWAITING", label: "Awaiting Information" },
  { key: "RESOLVED", label: "Resolved" },
  { key: "CLOSED", label: "Closed" },
] as const;

export function isMatterClosedStatus(status: string): boolean {
  return status === "CLOSED" || status === "WITHDRAWN";
}

export function isPrivateLawyerDocCategory(category: string): boolean {
  return category === "LAWYER_INTERNAL" || category === "CONFIDENTIAL_WORK_PRODUCT";
}

export function parseMatterSharedPayload(raw: string | null | undefined): MatterSharedPayload {
  if (!raw || !raw.trim()) {
    return { updates: [], closure: null, activityLog: [] };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<MatterSharedPayload>;
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.updates)) {
      return {
        updates: parsed.updates,
        closure: parsed.closure ?? null,
        activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : [],
      };
    }
  } catch {
    // Legacy plain-text sharedUpdates string: convert cleanly into a single update entry
  }
  return {
    updates: [
      {
        id: "legacy-update",
        title: "Case Update",
        description: raw.trim(),
        nextSteps: null,
        publishedAt: new Date(0).toISOString(),
        publishedBy: "Assigned Advocate",
      },
    ],
    closure: null,
    activityLog: [],
  };
}

export function serializeMatterSharedPayload(payload: MatterSharedPayload): string {
  return JSON.stringify(payload);
}

export function humanMatterStatus(status: string): {
  label: string;
  badgeClass: string;
  stageIndex: number;
} {
  switch (status) {
    case "INTAKE":
      return {
        label: "Case Opened",
        badgeClass: "border-slate-200 bg-slate-100 text-[#0F172A]",
        stageIndex: 0,
      };
    case "CONFLICT_REVIEW":
      return {
        label: "Under Review",
        badgeClass: "border-amber-200 bg-amber-50 text-[#D97706]",
        stageIndex: 1,
      };
    case "ACTIVE":
      return {
        label: "In Progress",
        badgeClass: "border-blue-200 bg-blue-50 text-[#2563EB]",
        stageIndex: 2,
      };
    case "AWAITING_CLIENT":
      return {
        label: "Awaiting Information",
        badgeClass: "border-amber-200 bg-amber-50 text-[#D97706]",
        stageIndex: 3,
      };
    case "ON_HOLD":
      return {
        label: "On Hold",
        badgeClass: "border-slate-200 bg-slate-100 text-[#64748B]",
        stageIndex: 2,
      };
    case "COMPLETED":
      return {
        label: "Resolved",
        badgeClass: "border-emerald-200 bg-[#ECFDF5] text-[#059669]",
        stageIndex: 4,
      };
    case "CLOSED":
      return {
        label: "Closed",
        badgeClass: "border-emerald-200 bg-[#ECFDF5] text-[#059669]",
        stageIndex: 5,
      };
    case "WITHDRAWN":
      return {
        label: "Closed (Withdrawn)",
        badgeClass: "border-rose-200 bg-[#FFF1F2] text-[#DC2626]",
        stageIndex: 5,
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        badgeClass: "border-slate-200 bg-slate-100 text-[#0F172A]",
        stageIndex: 0,
      };
  }
}

export function humanConflictStatus(status: string): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case "CLEARED":
      return {
        label: "Conflict Cleared",
        badgeClass: "border-emerald-200 bg-[#ECFDF5] text-[#059669]",
      };
    case "POTENTIAL_CONFLICT":
      return {
        label: "Review Required",
        badgeClass: "border-amber-200 bg-amber-50 text-[#D97706]",
      };
    case "FLAGGED":
      return {
        label: "Conflict Identified",
        badgeClass: "border-rose-200 bg-[#FFF1F2] text-[#DC2626]",
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        badgeClass: "border-slate-200 bg-slate-100 text-[#0F172A]",
      };
  }
}
