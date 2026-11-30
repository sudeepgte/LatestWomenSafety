import { OFFICIAL_LOGO_CID, getOfficialLogoAttachment } from "@/server/email/otp-template";
import { sendEmail } from "@/server/services/email-service";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendFitnessEmail(to: string, subject: string, paragraphs: string[]) {
  const text = [...paragraphs, "", "Best regards,", "Fight D Fear Team"].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#F8FAFC;font-family:Inter,Arial,sans-serif;color:#334155;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:24px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
          <tr><td style="background:#FFF1F2;padding:20px 24px;border-bottom:1px solid #FECDD3;">
            <img src="cid:${OFFICIAL_LOGO_CID}" alt="Fight D Fear" width="160" style="display:block;border:0;" />
            <p style="margin:12px 0 0;font-size:12px;letter-spacing:.08em;font-weight:700;color:#E11D48;">FITNESS &amp; WELLNESS</p>
          </td></tr>
          <tr><td style="padding:24px;">
            <h1 style="margin:0 0 12px;font-size:20px;color:#0F172A;">${escapeHtml(subject)}</h1>
            ${paragraphs.map((paragraph) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(paragraph)}</p>`).join("")}
            <p style="margin:16px 0 0;font-size:14px;color:#0F172A;">Best regards,<br/>Fight D Fear Team</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body></html>`;
  await sendEmail({
    to,
    subject,
    body: text,
    html,
    attachments: [getOfficialLogoAttachment()],
  }).catch((error) => console.error("Fitness email failed:", error));
}
