"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  QrCode,
  Sparkles,
} from "lucide-react";
import {
  computeMetricSummaries,
  evaluateMembershipEligibility,
  type FitnessTabKey,
  type MemberFitnessDashboardPayload,
  type SerializedMembership,
} from "@/lib/fitness-member-dashboard";
import { formatPaise } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import { useToasts } from "@/components/ui/toast";
import {
  AttendanceStatusPill,
  BookingStatusPill,
  MembershipStatusPill,
  TrainerAvatar,
} from "@/components/fitness/member-dashboard/shared-badges";

export function OverviewTab({
  data,
  onSelectTab,
  onOpenQrPass,
}: {
  data: MemberFitnessDashboardPayload;
  onSelectTab: (tab: FitnessTabKey) => void;
  onOpenQrPass: (membership: SerializedMembership) => void;
}) {
  const push = useToasts((s) => s.push);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [featuredQrUrl, setFeaturedQrUrl] = useState<string>("");

  const activePass =
    data.memberships.find((m) => evaluateMembershipEligibility(m).eligible) ??
    data.memberships[0] ??
    null;

  const metricCards = computeMetricSummaries(data.metrics).filter((m) => m.latestValue !== null).slice(0, 4);
  const latestNote = [...data.metrics].reverse().find((m) => m.notes.trim().length > 0);

  useEffect(() => {
    if (!activePass) {
      setFeaturedQrUrl("");
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(activePass.reference, {
      width: 220,
      margin: 1,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    }).then((url) => {
      if (!cancelled) setFeaturedQrUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [activePass]);

  function copyReference(m: SerializedMembership) {
    void navigator.clipboard?.writeText(m.reference);
    setCopiedId(m.id);
    push(`Copied code ${m.reference}`, "ok");
    setTimeout(() => setCopiedId(null), 1800);
  }

  return null;
}
