import { JsonForm } from "@/components/forms/json-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["ENTREPRENEUR"]);
  return (
    <PartnerFrame title="Founder profile">
      <JsonForm
        endpoint="/api/entrepreneur/profile"
        submitEndpoint="/api/entrepreneur/submit"
        fields={[
          { name: "businessName", label: "Business name" },
          { name: "category", label: "Category" },
          { name: "stage", label: "Business stage", options: ["IDEA", "EARLY", "GROWTH", "ESTABLISHED"] },
          { name: "description", label: "Business description", type: "textarea" },
          { name: "bio", label: "Founder biography", type: "textarea" },
          { name: "registrationInfo", label: "Registration information" },
        ]}
      />
    </PartnerFrame>
  );
}
