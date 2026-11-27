import { JsonForm } from "@/components/forms/json-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["FITNESS_TRAINER"]);
  return (
    <PartnerFrame title="Trainer profile">
      <JsonForm
        endpoint="/api/fitness/trainer/profile"
        submitEndpoint="/api/fitness/trainer/submit"
        fields={[
          { name: "specializations", label: "Specializations" },
          { name: "certifications", label: "Certifications" },
          { name: "experienceYears", label: "Years of experience", type: "number" },
          { name: "city", label: "City" },
          { name: "bio", label: "Biography", type: "textarea" },
          { name: "sessionFee", label: "Session fee (INR)" },
          { name: "modes", label: "Training mode", options: ["ONLINE", "IN_PERSON", "BOTH"] },
        ]}
      />
    </PartnerFrame>
  );
}
