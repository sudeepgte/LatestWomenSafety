import { JsonForm } from "@/components/forms/json-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["SALON_OWNER"]);
  return (
    <PartnerFrame title="Salon profile">
      <JsonForm
        endpoint="/api/glow/provider/profile"
        submitEndpoint="/api/glow/provider/submit"
        fields={[
          { name: "name", label: "Salon name" },
          { name: "description", label: "Description", type: "textarea" },
          { name: "address", label: "Address" },
          { name: "city", label: "City" },
          { name: "phone", label: "Phone" },
          { name: "hygieneNotes", label: "Hygiene notes", type: "textarea" },
        ]}
      />
    </PartnerFrame>
  );
}
