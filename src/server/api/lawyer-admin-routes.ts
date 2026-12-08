import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { requireAdmin } from "@/server/auth/session";
import { readJson } from "@/server/validate";
import {
  exportLawyerCommissionsCsv,
  getLawyerApplicationDetail,
  getLawyerConsultationDetail,
  getLawyerMatterDetail,
  getLawyerOverview,
  queryLawyerCommissions,
  queryLawyerConsultations,
  queryLawyerMatters,
  queryLawyerReviews,
  queryLawyerVerificationQueue,
  reviewLawyerVerificationDecision,
  sendLawyerResubmissionReminder,
} from "@/server/services/lawyer-admin-service";
import {
  getAdminLawyerHeroBanner,
  saveAdminLawyerHeroBanner,
} from "@/server/services/lawyer-banner-service";

const lawyerBannerSchema = z.object({
  badge: z.string().trim().min(2).max(100),
  heading: z.string().trim().min(2).max(160),
  highlightedHeading: z.string().trim().min(2).max(160),
  description: z.string().trim().min(10).max(500),
  imageUrl: z.string().trim().max(300).optional(),
  imageFileId: z.string().trim().max(120).nullable().optional(),
  primaryButtonText: z.string().trim().min(2).max(60),
  secondaryButtonText: z.string().trim().min(2).max(60),
  published: z.boolean(),
});

const lawyerDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "CHANGES_REQUESTED", "REJECTED", "SUSPENDED", "REOPEN_REVIEW", "REACTIVATE"]),
  reason: z.string().trim().max(600).optional(),
  sections: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
});

function sp(request: Request) {
  return new URL(request.url).searchParams;
}

export async function handleLawyerAdminApi(request: Request, path: string[], method: string): Promise<unknown> {
  const [a, b, c, d, e] = path;
  if (a !== "admin" || b !== "lawyers") return undefined;

  if (c === "banner" && !d && method === "GET") {
    await requireAdmin();
    return getAdminLawyerHeroBanner();
  }

  if (c === "banner" && !d && method === "PUT") {
    await requireAdmin();
    const body = await readJson(request, lawyerBannerSchema);
    return saveAdminLawyerHeroBanner(body);
  }

  if (c === "overview" && !d && method === "GET") {
    await requireAdmin();
    const s = sp(request);
    return getLawyerOverview(s.get("range") || "all", s.get("startDate") || undefined, s.get("endDate") || undefined);
  }

  if (c === "queues" && !d && method === "GET") {
    await requireAdmin();
    return queryLawyerVerificationQueue(sp(request));
  }

  if (c === "applications" && d && !e && method === "GET") {
    await requireAdmin();
    const detail = await getLawyerApplicationDetail(d);
    if (!detail) throw new AppError("Advocate verification application not found.", 404, "NOT_FOUND");
    return detail;
  }

  if (c === "applications" && d && e === "remind" && method === "POST") {
    const admin = await requireAdmin();
    return sendLawyerResubmissionReminder(admin.id, d);
  }

  if (c === "verifications" && d && e === "decision" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, lawyerDecisionSchema);
    return reviewLawyerVerificationDecision({
      actorId: admin.id,
      requestId: d,
      decision: body.decision,
      reason: body.reason,
      sections: body.sections,
    });
  }

  if (c === "consultations" && !d && method === "GET") {
    await requireAdmin();
    return queryLawyerConsultations(sp(request));
  }

  if (c === "consultations" && d && !e && method === "GET") {
    await requireAdmin();
    return getLawyerConsultationDetail(d);
  }

  if (c === "matters" && !d && method === "GET") {
    await requireAdmin();
    return queryLawyerMatters(sp(request));
  }

  if (c === "matters" && d && !e && method === "GET") {
    await requireAdmin();
    return getLawyerMatterDetail(d);
  }

  if (c === "commissions" && !d && method === "GET") {
    await requireAdmin();
    return queryLawyerCommissions(sp(request));
  }

  if (c === "commissions" && d === "export" && !e && method === "GET") {
    const admin = await requireAdmin();
    const csv = await exportLawyerCommissionsCsv(admin.id, sp(request));
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fightdfear-lawyer-commissions-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (c === "reviews" && !d && method === "GET") {
    await requireAdmin();
    return queryLawyerReviews(sp(request));
  }

  return undefined;
}
