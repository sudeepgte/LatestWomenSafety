import { requirePageUser } from "@/server/auth/page-guard";
import { CentreHubShell } from "@/components/martial/centre-hub-shell";
import { getCentreWorkspace } from "@/server/services/martial-ops-service";

const OPERATIONAL = [
  "/centres/batches",
  "/centres/students",
  "/centres/attendance",
  "/centres/reviews",
  "/centres/grading",
  "/centres/instructors",
  "/centres/past-sessions",
  "/centres/finance",
];

export default async function CentreLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  const workspace = await getCentreWorkspace(user.id);
  const verificationStatus = workspace.verification?.status || "DRAFT";
  const approved = verificationStatus === "APPROVED" && user.status === "ACTIVE";
  const centreName =
    workspace.centre?.name && workspace.centre.name !== "Draft centre"
      ? workspace.centre.name
      : user.name;

  return (
    <CentreHubShell
      centreName={centreName}
      ownerName={workspace.user.name}
      avatarUrl={workspace.centre?.logoFileId ? `/api/media/${workspace.centre.logoFileId}` : null}
      approved={approved}
      verificationStatus={verificationStatus}
      userStatus={user.status}
      completionPercent={workspace.assessment.percent}
      lockedHrefs={approved ? [] : OPERATIONAL}
    >
      {children}
    </CentreHubShell>
  );
}
