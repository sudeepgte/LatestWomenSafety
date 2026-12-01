import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { requireAdmin } from "@/server/auth/session";
import { readJson } from "@/server/validate";
import {
  exportDoctorCommissionsCsv,
  getDoctorApplicationDetail,
  getDoctorAppointmentDetail,
  getDoctorOverview,
  queryDoctorAppointments,
  queryDoctorCommissions,
  queryDoctorReviews,
  queryDoctorVerificationQueue,
  reviewDoctorVerificationDecision,
  sendDoctorResubmissionReminder,
} from "@/server/services/doctor-admin-service";

const doctorDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "CHANGES_REQUESTED", "REJECTED", "SUSPENDED"]),
  reason: z.string().trim().max(600).optional(),
  sections: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
});

function sp(request: Request) {
  return new URL(request.url).searchParams;
}

export async function handleDoctorAdminApi(request: Request, path: string[], method: string): Promise<unknown> {
  const [a, b, c, d, e] = path;
  if (a !== "admin" || b !== "doctors") return undefined;

  if (c === "overview" && !d && method === "GET") {
    await requireAdmin();
    const s = sp(request);
    return getDoctorOverview(s.get("range") || "all", s.get("startDate") || undefined, s.get("endDate") || undefined);
  }

  if (c === "queues" && !d && method === "GET") {
    await requireAdmin();
    return queryDoctorVerificationQueue(sp(request));
  }

  if (c === "applications" && d && !e && method === "GET") {
    await requireAdmin();
    const detail = await getDoctorApplicationDetail(d);
    if (!detail) throw new AppError("Doctor verification application not found.", 404, "NOT_FOUND");
    return detail;
  }

  if (c === "applications" && d && e === "remind" && method === "POST") {
    const admin = await requireAdmin();
    return sendDoctorResubmissionReminder(admin.id, d);
  }

  if (c === "verifications" && d && e === "decision" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, doctorDecisionSchema);
    return reviewDoctorVerificationDecision({
      actorId: admin.id,
      requestId: d,
      decision: body.decision,
      reason: body.reason,
      sections: body.sections,
    });
  }

  if (c === "appointments" && !d && method === "GET") {
    await requireAdmin();
    return queryDoctorAppointments(sp(request));
  }

  if (c === "appointments" && d && !e && method === "GET") {
    await requireAdmin();
    return getDoctorAppointmentDetail(d);
  }

  if (c === "commissions" && !d && method === "GET") {
    await requireAdmin();
    return queryDoctorCommissions(sp(request));
  }

  if (c === "commissions" && d === "export" && !e && method === "GET") {
    const admin = await requireAdmin();
    const csv = await exportDoctorCommissionsCsv(admin.id, sp(request));
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fightdfear-doctor-commissions-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (c === "reviews" && !d && method === "GET") {
    await requireAdmin();
    return queryDoctorReviews(sp(request));
  }

  return undefined;
}
