"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { GlowSectionId } from "@/lib/glow-profile";
import { GlowProfileView, type GlowProfileViewProps } from "@/components/glow/glow-profile-view";
import { GlowProfileWizard } from "@/components/glow/glow-profile-wizard";

export function GlowProfileManager({
  user,
  profile,
  verification,
  salon,
  reviewStats,
}: Omit<GlowProfileViewProps, "onEdit">) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [editSection, setEditSection] = useState<GlowSectionId>("identity");

  if (editing) {
    return (
      <GlowProfileWizard
        email={user.email}
        phone={user.phone || ""}
        initialProfile={profile}
        initialSection={editSection}
        mode={verification?.status === "APPROVED" ? "edit" : "wizard"}
        status={verification?.status || "DRAFT"}
        reviewNote={verification?.reviewNote}
        gallery={(salon?.gallery || []).map((g) => ({
          id: g.id,
          fileId: g.fileId,
          caption: g.caption,
          isCover: g.isCover,
          category: g.category,
        }))}
        initialMedia={{
          photoFileId: salon?.photoFileId,
          logoFileId: salon?.logoFileId,
          coverFileId: salon?.coverFileId,
        }}
        onCancelEdit={() => setEditing(false)}
        onViewProfile={() => {
          setEditing(false);
          router.refresh();
        }}
      />
    );
  }

  return (
    <GlowProfileView
      user={user}
      profile={profile}
      verification={verification}
      salon={salon}
      reviewStats={reviewStats}
      onEdit={(section) => {
        setEditSection(section || "identity");
        setEditing(true);
      }}
    />
  );
}
