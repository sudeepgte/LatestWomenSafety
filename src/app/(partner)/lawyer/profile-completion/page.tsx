import { JsonForm } from "@/components/forms/json-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["LAWYER"]);
  return (
    <PartnerFrame title="Lawyer profile">
      <JsonForm
        endpoint="/api/lawyer/provider/profile"
        submitEndpoint="/api/lawyer/provider/submit"
        fields={[
          { name: "practiceAreas", label: "Practice areas" },
          { name: "barCouncilId", label: "Bar council registration" },
          { name: "qualifications", label: "Qualifications" },
          { name: "experienceYears", label: "Years of experience", type: "number" },
          { name: "officeAddress", label: "Office address" },
          { name: "city", label: "City" },
          { name: "bio", label: "Biography", type: "textarea" },
          { name: "fee", label: "Consultation fee (INR)" },
          { name: "modes", label: "Consultation mode", options: ["ONLINE", "IN_PERSON", "BOTH"] },
        ]}
      />
    </PartnerFrame>
  );
}
