import type { Metadata } from "next";
import { DoctorsMarketplaceView, type MarketplaceDoctorItem } from "@/components/doctors/doctors-marketplace-view";
import { requirePageUser } from "@/server/auth/page-guard";
import { listDoctors } from "@/server/services/doctor-service";
import { getDoctorsAvailabilitySnapshots } from "@/server/services/doctor-availability-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Women Doctors Marketplace | Fight D Fear",
  description:
    "Discover verified women doctors across medical specializations for clinic visits, video consultations, and secure chat.",
};

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function pickParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function DoctorsMarketplacePage({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  await requirePageUser();

  const resolved = await searchParams;
  const params = new URLSearchParams();
  const keys = [
    "q",
    "city",
    "specialization",
    "mode",
    "feeMax",
    "experienceMin",
    "language",
    "available",
    "sort",
    "page",
  ] as const;

  for (const key of keys) {
    const val = pickParam(resolved[key]).trim();
    if (val) {
      params.set(key, val);
    }
  }

  const data = await listDoctors(params);
  const initialAvailabilityMap = await getDoctorsAvailabilitySnapshots(
    data.items.map((item) => item.userId),
  );

  const items: MarketplaceDoctorItem[] = data.items.map((item) => ({
    id: item.id,
    userId: item.userId,
    specialization: item.specialization,
    qualifications: item.qualifications,
    registrationNumber: item.registrationNumber,
    experienceYears: item.experienceYears,
    clinicName: item.clinicName,
    clinicAddress: item.clinicAddress,
    city: item.city,
    bio: item.bio,
    feeInPersonMinor: item.feeInPersonMinor,
    feeOnlineMinor: item.feeOnlineMinor,
    modes: item.modes,
    professionalData: item.professionalData,
    nextAvailableSlot: item.nextAvailableSlot,
    user: {
      id: item.user.id,
      name: item.user.name,
      isDemo: item.user.isDemo,
      reviewsReceived: item.user.reviewsReceived.map((review) => ({
        rating: review.rating,
      })),
    },
  }));

  return (
    <DoctorsMarketplaceView
      items={items}
      total={data.total}
      pageCount={data.pageCount}
      currentPage={data.page}
      totalEligibleDoctors={data.totalEligibleDoctors}
      specializationCounts={data.specializationCounts}
      initialAvailabilityMap={initialAvailabilityMap}
      initialFilters={{
        q: pickParam(resolved.q),
        city: pickParam(resolved.city),
        specialization: pickParam(resolved.specialization),
        mode: pickParam(resolved.mode),
        feeMax: pickParam(resolved.feeMax),
        experienceMin: pickParam(resolved.experienceMin),
        language: pickParam(resolved.language),
        available: pickParam(resolved.available),
        sort: pickParam(resolved.sort) || "name",
      }}
    />
  );
}
