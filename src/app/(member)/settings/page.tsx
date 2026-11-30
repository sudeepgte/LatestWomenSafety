import { ProfileSettings } from "@/components/forms/profile-settings";
import { requirePageUser } from "@/server/auth/page-guard";
import { prisma } from "@/server/database/prisma";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requirePageUser(["MEMBER"]);
  const mp = await prisma.memberProfile.findUnique({ where: { userId: user.id } });

  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <p className="text-sm text-muted">
        Notification email preferences can be changed per channel from your account. Critical security emails are always sent.
      </p>
      <ProfileSettings
        initial={{
          name: user.name,
          email: user.email,
          phone: user.phone || "",
          timezone: user.timezone,
          city: mp?.city || "",
          latitude: mp?.latitude ?? null,
          longitude: mp?.longitude ?? null,
          mapAddress: mp?.mapAddress || "",
          gender: mp?.gender || "",
          dateOfBirth: mp?.dateOfBirth ? mp.dateOfBirth.toISOString().slice(0, 10) : "",
          bio: mp?.bio || "",
          avatarKey: mp?.avatarKey || "",
          emergencyName: mp?.emergencyName || "",
          emergencyPhone: mp?.emergencyPhone || "",
          emergencyLocation: mp?.emergencyLocation || "",
          emergencyLatitude: mp?.emergencyLatitude ?? null,
          emergencyLongitude: mp?.emergencyLongitude ?? null,
          emergencyRelationship: mp?.emergencyRelationship || "",
          profileCompleted: Boolean(mp?.profileCompleted),
        }}
      />
    </section>
  );
}
