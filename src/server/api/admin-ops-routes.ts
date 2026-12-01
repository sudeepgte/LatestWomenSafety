import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/server/auth/session";
import { readJson } from "@/server/validate";
import { getCommissionWorkspace, updateCommissionRule } from "@/server/services/commission-service";
import {
  exportAuditLogsCsv,
  exportMembersCsv,
  exportTransactionsCsv,
  getAdminMemberDetail,
  getAdminTransactionDetail,
  queryAdminAuditLogs,
  queryAdminMembers,
  queryAdminTransactions,
  updateAdminMemberStatus,
} from "@/server/services/admin-ops-service";

const updateCommissionSchema = z.object({
  module: z.enum([
    "DOCTORS",
    "LAWYERS",
    "FITNESS",
    "GLOW_SPACE",
    "MARTIAL_ARTS",
    "EVENTS",
    "ENTREPRENEURS",
    "INVESTORS",
  ]),
  serviceType: z.string().min(1).max(60).optional(),
  rateBps: z.number().int().min(0).max(10000),
  effectiveFrom: z.string().datetime().nullable().optional(),
  notes: z.string().max(400).optional(),
  reason: z.string().trim().min(3).max(300),
});

const memberStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]),
  reason: z.string().trim().min(3).max(300),
});

function searchParamsFor(request: Request) {
  return new URL(request.url).searchParams;
}

export async function handleAdminOpsApi(request: Request, path: string[], method: string): Promise<unknown> {
  const [a, b, c, d] = path;
  if (a !== "admin") return undefined;

  if (b === "commissions" && !c && method === "GET") {
    await requireAdmin();
    return getCommissionWorkspace();
  }

  if (b === "commissions" && !c && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, updateCommissionSchema);
    return updateCommissionRule(
      { id: admin.id, role: admin.role },
      {
        module: body.module,
        serviceType: body.serviceType,
        rateBps: body.rateBps,
        effectiveFrom: body.effectiveFrom ?? null,
        notes: body.notes,
        reason: body.reason,
      },
    );
  }

  if (b === "members" && !c && method === "GET") {
    await requireAdmin();
    return queryAdminMembers(searchParamsFor(request));
  }

  if (b === "members" && c === "export" && !d && method === "GET") {
    const admin = await requireAdmin();
    const csv = await exportMembersCsv(admin.id, searchParamsFor(request));
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fightdfear-members-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (b === "members" && c && c !== "export" && !d && method === "GET") {
    await requireAdmin();
    return getAdminMemberDetail(c);
  }

  if (b === "members" && c && d === "status" && method === "POST") {
    const admin = await requireAdmin();
    const body = await readJson(request, memberStatusSchema);
    return updateAdminMemberStatus({ id: admin.id, role: admin.role }, c, body.status, body.reason);
  }

  if (b === "transactions" && !c && method === "GET") {
    await requireAdmin();
    return queryAdminTransactions(searchParamsFor(request));
  }

  if (b === "transactions" && c === "export" && !d && method === "GET") {
    const admin = await requireAdmin();
    const csv = await exportTransactionsCsv(admin.id, searchParamsFor(request));
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fightdfear-transactions-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (b === "transactions" && c && c !== "export" && !d && method === "GET") {
    await requireAdmin();
    return getAdminTransactionDetail(c);
  }

  if (b === "audit-logs" && !c && method === "GET") {
    await requireAdmin();
    return queryAdminAuditLogs(searchParamsFor(request));
  }

  if (b === "audit-logs" && c === "export" && !d && method === "GET") {
    const admin = await requireAdmin();
    const csv = await exportAuditLogsCsv(admin.id, searchParamsFor(request));
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fightdfear-audit-log-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  return undefined;
}
