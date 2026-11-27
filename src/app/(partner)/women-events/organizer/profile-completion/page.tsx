import { JsonForm } from "@/components/forms/json-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["EVENT_HOST"]);
  return (
    <PartnerFrame title="Event host profile">
      <JsonForm
        endpoint="/api/women-events/host/profile"
        submitEndpoint="/api/women-events/host/submit"
        fields={[
          { name: "organization", label: "Organization" },
          { name: "city", label: "City" },
          { name: "bio", label: "Biography", type: "textarea" },
        ]}
      />
    </PartnerFrame>
  );
}
