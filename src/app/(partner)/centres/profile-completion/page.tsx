import { JsonForm } from "@/components/forms/json-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["MARTIAL_ARTS_CENTRE"]);
  return (
    <PartnerFrame title="Centre profile">
      <JsonForm
        endpoint="/api/martial-arts/centre/profile"
        submitEndpoint="/api/martial-arts/centre/submit"
        fields={[
          { name: "name", label: "Centre name" },
          { name: "philosophy", label: "Philosophy", type: "textarea" },
          { name: "methodology", label: "Teaching methodology", type: "textarea" },
          { name: "address", label: "Address" },
          { name: "city", label: "City" },
          { name: "facilities", label: "Facilities" },
          { name: "bio", label: "Biography", type: "textarea" },
        ]}
      />
    </PartnerFrame>
  );
}
