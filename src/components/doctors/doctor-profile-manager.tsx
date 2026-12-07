"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import {
  DoctorProfileReviewView,
  type ReviewDraftData,
} from "@/components/doctors/doctor-profile-review-view";
import { DoctorOnboardingForm } from "@/components/forms/doctor-onboarding-form";

export function DoctorProfileManager() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ReviewDraftData | null>(null);
  const [editing, setEditing] = useState(false);
  const [editStep, setEditStep] = useState(0);
  const [focusField, setFocusField] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<ReviewDraftData>("/api/doctors/provider/draft");
      setData(res);
    } catch (error) {
      push(error instanceof Error ? error.message : "Could not load profile.", "err");
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (loading || !data) {
    return (
      <div className="surface flex min-h-[220px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--primary-button)]" />
      </div>
    );
  }

  if (editing) {
    return (
      <DoctorOnboardingForm
        mode="edit"
        initialStep={editStep}
        initialFocusField={focusField}
        onCancelEdit={() => {
          setEditing(false);
          setFocusField(null);
        }}
        onSaveSuccess={async () => {
          await loadProfile();
          setEditing(false);
          setFocusField(null);
          router.refresh();
        }}
      />
    );
  }

  return (
    <DoctorProfileReviewView
      data={data}
      onEditStep={(stepIdx, targetField) => {
        setEditStep(stepIdx);
        setFocusField(targetField ?? null);
        setEditing(true);
      }}
    />
  );
}
