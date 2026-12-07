"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import {
  LawyerProfileReviewView,
  type LawyerReviewDraftData,
} from "@/components/lawyers/lawyer-profile-review-view";
import { LawyerOnboardingForm } from "@/components/forms/lawyer-onboarding-form";

export function LawyerProfileManager() {
  const router = useRouter();
  const push = useToasts((state) => state.push);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<LawyerReviewDraftData | null>(null);
  const [editing, setEditing] = useState(false);
  const [editStep, setEditStep] = useState(0);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api<LawyerReviewDraftData>("/api/lawyer/provider/draft");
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
      <div className="space-y-4">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="btn-secondary text-xs font-semibold"
          >
            Return to Profile Preview
          </button>
        </div>
        <LawyerOnboardingForm
          mode="edit"
          initialStep={editStep}
          onCancelEdit={() => setEditing(false)}
          onSaveSuccess={async () => {
            await loadProfile();
            setEditing(false);
            router.refresh();
          }}
        />
      </div>
    );
  }

  return (
    <LawyerProfileReviewView
      data={data}
      onEditStep={(stepIdx) => {
        setEditStep(stepIdx);
        setEditing(true);
      }}
    />
  );
}
