import { JsonForm } from "@/components/forms/json-form";
import { PartnerFrame } from "@/components/layout/partner-frame";
import { requirePageUser } from "@/server/auth/page-guard";

export default async function Page() {
  await requirePageUser(["INVESTOR"]);
  return (
    <PartnerFrame title="Investor profile">
      <JsonForm
        endpoint="/api/investor/profile"
        submitEndpoint="/api/investor/submit"
        fields={[
          { name: "background", label: "Professional background", type: "textarea" },
          { name: "bio", label: "Biography", type: "textarea" },
          { name: "industries", label: "Preferred industries" },
          { name: "minTicket", label: "Minimum ticket (INR)" },
          { name: "maxTicket", label: "Maximum ticket (INR)" },
        ]}
      />
    </PartnerFrame>
  );
}
