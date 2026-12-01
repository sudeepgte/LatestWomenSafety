import path from "node:path";

export const OFFICIAL_LOGO_CID = "fight-d-fear-logo@fightdfear.org";

export function getOfficialLogoAttachment(): {
  filename: string;
  path: string;
  cid: string;
  contentType: string;
} {
  return {
    filename: "fight-d-fear-logo.png",
    path: path.join(process.cwd(), "public", "brand", "fight-d-fear-logo.png"),
    cid: OFFICIAL_LOGO_CID,
    contentType: "image/png",
  };
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function resolveAppOrigin(explicitOrigin?: string): string {
  const raw = (explicitOrigin || process.env.APP_ORIGIN || "http://localhost:3000").trim();
  return raw.replace(/\/+$/, "");
}

export function resolveSafeAppUrl(pathOrUrl: string, appOrigin?: string): string {
  const origin = resolveAppOrigin(appOrigin);
  if (pathOrUrl.startsWith("/")) return `${origin}${pathOrUrl}`;
  try {
    const parsed = new URL(pathOrUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Fallback to origin below
  }
  return origin;
}

export interface EmailInfoItem {
  label: string;
  value: string;
}

export type EmailStatusTone = "info" | "success" | "warning" | "danger";

export interface BrandedEmailOptions {
  subject: string;
  moduleName?: string;
  heading: string;
  subHeading?: string;
  greeting?: string;
  preheader?: string;
  paragraphs?: string[];
  stepsTitle?: string;
  steps?: string[];
  infoTitle?: string;
  infoItems?: EmailInfoItem[];
  statusLabel?: string;
  statusTone?: EmailStatusTone;
  highlightHtml?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryNote?: string;
  securityTitle?: string;
  securityLines?: string[];
  appOrigin?: string;
  currentYear?: number;
}

const STATUS_STYLES: Record<EmailStatusTone, { bg: string; border: string; text: string }> = {
  info: { bg: "#FFF1F2", border: "#FECDD3", text: "#E11D48" },
  success: { bg: "#ECFDF5", border: "#A7F3D0", text: "#047857" },
  warning: { bg: "#FFFBEB", border: "#FDE68A", text: "#B45309" },
  danger: { bg: "#FEF2F2", border: "#FECACA", text: "#B91C1C" },
};

export function renderBrandedEmailShell(params: {
  subject: string;
  moduleName?: string;
  preheader?: string;
  bodyHtml: string;
  appOrigin?: string;
  currentYear?: number;
}): string {
  const origin = resolveAppOrigin(params.appOrigin);
  const year = params.currentYear || new Date().getFullYear();
  const safeTitle = escapeHtml(params.subject);
  const safePreheader = escapeHtml(params.preheader || params.subject);

  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en" xml:lang="en">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${safeTitle}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    body {
      margin: 0;
      padding: 0;
      width: 100% !important;
      -webkit-text-size-adjust: 100%;
      -ms-text-size-adjust: 100%;
      background-color: #F8FAFC;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    }
    table {
      border-collapse: collapse;
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    img {
      border: 0;
      outline: none;
      text-decoration: none;
      -ms-interpolation-mode: bicubic;
    }
    @media only screen and (max-width: 620px) {
      .container {
        width: 100% !important;
        max-width: 100% !important;
        border-radius: 0 !important;
        border-left: 0 !important;
        border-right: 0 !important;
      }
      .content-cell {
        padding: 28px 20px 24px 20px !important;
      }
      .header-cell {
        padding: 24px 20px !important;
      }
      .footer-cell {
        padding: 20px 20px !important;
      }
      .otp-digit {
        font-size: 30px !important;
        letter-spacing: 6px !important;
      }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;color:#334155;font-family:'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="display:none;font-size:1px;color:#F8FAFC;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    ${safePreheader}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;padding:30px 10px;">
    <tr>
      <td align="center" valign="top">
        <!--[if (gte mso 9)|(IE)]>
        <table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0">
        <tr>
        <td>
        <![endif]-->
        <table role="presentation" class="container" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;box-shadow:0 4px 6px -1px rgba(15, 23, 42, 0.05);">
          <tr>
            <td class="header-cell" style="background-color:#0F172A;padding:28px 36px;text-align:left;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="48" valign="middle" style="padding-right:14px;">
                    <img src="cid:${OFFICIAL_LOGO_CID}" alt="Fight D Fear Logo" width="40" height="54" style="display:block;width:40px;height:54px;" />
                  </td>
                  <td valign="middle">
                    <div style="font-size:22px;font-weight:900;letter-spacing:0.02em;color:#FFFFFF;line-height:1.2;font-family:'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                      FIGHT D FEAR
                    </div>
                    <div style="font-size:10px;font-weight:700;letter-spacing:0.18em;color:#FECDD3;text-transform:uppercase;margin-top:3px;font-family:'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                      Women Healthcare &amp; Safety Network
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="height:3px;background-color:#F43F5E;line-height:3px;font-size:1px;">&nbsp;</td>
          </tr>
          <tr>
            <td class="content-cell" style="padding:36px 36px 30px 36px;background-color:#FFFFFF;">
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td class="footer-cell" style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:24px 36px;text-align:center;">
              <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;color:#0F172A;">
                Fight D Fear
              </p>
              <p style="margin:0 0 10px 0;font-size:11px;color:#64748B;line-height:1.5;">
                Women Healthcare, Safety &amp; Professional Empowerment Network
              </p>
              <p style="margin:0 0 14px 0;font-size:11px;color:#94A3B8;line-height:1.5;">
                This is an automatically generated system email. Please do not reply directly to this message.${
                  origin.includes("localhost") || origin.includes("127.0.0.1")
                    ? ` (Development environment: links target ${escapeHtml(origin)})`
                    : ""
                }
              </p>
              <p style="margin:0 0 14px 0;font-size:12px;color:#64748B;">
                <a href="${origin}/privacy" style="color:#E11D48;text-decoration:none;font-weight:600;margin:0 8px;">Privacy Policy</a>
                <span style="color:#CBD5E1;">&bull;</span>
                <a href="${origin}/terms" style="color:#E11D48;text-decoration:none;font-weight:600;margin:0 8px;">Terms &amp; Conditions</a>
                <span style="color:#CBD5E1;">&bull;</span>
                <a href="${origin}/support" style="color:#E11D48;text-decoration:none;font-weight:600;margin:0 8px;">Help &amp; Support</a>
              </p>
              <p style="margin:0;font-size:11px;color:#94A3B8;">
                &copy; ${year} Fight D Fear. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
        <!--[if (gte mso 9)|(IE)]>
        </td>
        </tr>
        </table>
        <![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderBrandedEmail(options: BrandedEmailOptions): {
  subject: string;
  html: string;
  text: string;
  attachment: ReturnType<typeof getOfficialLogoAttachment>;
} {
  const origin = resolveAppOrigin(options.appOrigin);
  const year = options.currentYear || new Date().getFullYear();
  const safeModule = escapeHtml(options.moduleName || "Fight D Fear");
  const safeHeading = escapeHtml(options.heading);
  const safeSubHeading = options.subHeading ? escapeHtml(options.subHeading) : "";
  const safeGreeting = options.greeting ? escapeHtml(options.greeting) : "";
  const paragraphs = options.paragraphs ?? [];
  const safeCtaUrl = options.ctaUrl ? resolveSafeAppUrl(options.ctaUrl, origin) : "";
  const statusTone = STATUS_STYLES[options.statusTone || "info"];

  const parts: string[] = [];

  parts.push(`
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:16px;">
      <tr>
        <td style="background-color:#FFF1F2;border:1px solid #FECDD3;border-radius:20px;padding:4px 12px;font-size:11px;font-weight:700;color:#E11D48;text-transform:uppercase;letter-spacing:0.08em;">
          ${safeModule}
        </td>
        ${
          options.statusLabel
            ? `<td style="padding-left:8px;"><span style="display:inline-block;background-color:${statusTone.bg};border:1px solid ${statusTone.border};border-radius:20px;padding:4px 12px;font-size:11px;font-weight:700;color:${statusTone.text};text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(options.statusLabel)}</span></td>`
            : ""
        }
      </tr>
    </table>
  `);

  parts.push(`<h1 style="margin:0 0 8px 0;font-size:24px;font-weight:800;color:#0F172A;line-height:1.3;letter-spacing:-0.01em;">${safeHeading}</h1>`);

  if (safeSubHeading) {
    parts.push(`<p style="margin:0 0 20px 0;font-size:14px;font-weight:600;color:#E11D48;">${safeSubHeading}</p>`);
  }

  if (safeGreeting) {
    parts.push(`<p style="margin:0 0 16px 0;font-size:15px;font-weight:700;color:#0F172A;line-height:1.5;">${safeGreeting}</p>`);
  }

  for (const p of paragraphs) {
    parts.push(`<p style="margin:0 0 14px 0;font-size:14px;line-height:1.65;color:#334155;">${escapeHtml(p)}</p>`);
  }

  if (options.highlightHtml) {
    parts.push(options.highlightHtml);
  }

  if (options.infoItems && options.infoItems.length > 0) {
    const rows = options.infoItems
      .map(
        (item) => `
        <tr>
          <td style="padding:6px 0;font-size:12px;font-weight:700;color:#64748B;width:40%;vertical-align:top;">${escapeHtml(item.label)}</td>
          <td style="padding:6px 0;font-size:13px;font-weight:600;color:#0F172A;vertical-align:top;">${escapeHtml(item.value)}</td>
        </tr>`,
      )
      .join("");
    parts.push(`
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFF1F2;border:1px solid #FECDD3;border-radius:12px;margin:18px 0 22px 0;">
        <tr>
          <td style="padding:16px 20px;">
            ${options.infoTitle ? `<div style="font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#E11D48;margin-bottom:8px;">${escapeHtml(options.infoTitle)}</div>` : ""}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>
          </td>
        </tr>
      </table>
    `);
  }

  if (options.steps && options.steps.length > 0) {
    const stepRows = options.steps
      .map(
        (step, idx) => `
        <tr>
          <td width="24" valign="top" style="padding:4px 0;font-size:13px;font-weight:800;color:#E11D48;">${idx + 1}.</td>
          <td valign="top" style="padding:4px 0;font-size:13px;line-height:1.5;color:#334155;">${escapeHtml(step)}</td>
        </tr>`,
      )
      .join("");
    parts.push(`
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFF1F2;border:1px solid #FECDD3;border-radius:12px;margin:18px 0 24px 0;">
        <tr>
          <td style="padding:18px 20px;">
            <div style="font-size:12px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#E11D48;margin-bottom:8px;">
              ${escapeHtml(options.stepsTitle || "Next Steps")}
            </div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${stepRows}</table>
          </td>
        </tr>
      </table>
    `);
  }

  if (options.ctaLabel && safeCtaUrl) {
    parts.push(`
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 22px 0;">
        <tr>
          <td align="center" bgcolor="#F43F5E" style="border-radius:10px;">
            <a href="${escapeHtml(safeCtaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;background-color:#F43F5E;">
              ${escapeHtml(options.ctaLabel)}
            </a>
          </td>
        </tr>
      </table>
    `);
  }

  if (options.secondaryNote) {
    parts.push(`<p style="margin:0 0 18px 0;font-size:12px;line-height:1.55;color:#64748B;">${escapeHtml(options.secondaryNote)}</p>`);
  }

  if (options.securityLines && options.securityLines.length > 0) {
    parts.push(`
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-left:4px solid #F43F5E;border-radius:8px;margin-bottom:24px;">
        <tr>
          <td style="padding:14px 18px;">
            <p style="margin:0 0 6px 0;font-size:13px;line-height:1.5;color:#0F172A;font-weight:700;">
              ${escapeHtml(options.securityTitle || "Security & Account Notice")}
            </p>
            ${options.securityLines
              .map((line) => `<p style="margin:0 0 4px 0;font-size:12px;line-height:1.55;color:#334155;">${escapeHtml(line)}</p>`)
              .join("")}
          </td>
        </tr>
      </table>
    `);
  }

  parts.push(`
    <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">
      Best regards,<br />
      <strong style="color:#0F172A;font-weight:700;">Fight D Fear Team</strong>
    </p>
  `);

  const html = renderBrandedEmailShell({
    subject: options.subject,
    moduleName: options.moduleName,
    preheader: options.preheader || options.subHeading || options.heading,
    bodyHtml: parts.join("\n"),
    appOrigin: origin,
    currentYear: year,
  });

  const textLines: string[] = [
    `FIGHT D FEAR${options.moduleName ? ` — ${options.moduleName.toUpperCase()}` : ""}`,
    "==================================================",
    "",
    options.heading,
    ...(options.subHeading ? [options.subHeading] : []),
    "",
    ...(options.greeting ? [options.greeting, ""] : []),
    ...paragraphs,
    ...(options.statusLabel ? ["", `Status: ${options.statusLabel}`] : []),
    ...(options.infoItems?.length
      ? ["", ...(options.infoTitle ? [`${options.infoTitle}:`] : []), ...options.infoItems.map((i) => `• ${i.label}: ${i.value}`)]
      : []),
    ...(options.steps?.length
      ? ["", `${options.stepsTitle || "Next Steps"}:`, ...options.steps.map((s, i) => `${i + 1}. ${s}`)]
      : []),
    ...(options.ctaLabel && safeCtaUrl ? ["", `${options.ctaLabel}: ${safeCtaUrl}`] : []),
    ...(options.secondaryNote ? ["", options.secondaryNote] : []),
    ...(options.securityLines?.length ? ["", options.securityTitle || "Notice:", ...options.securityLines.map((l) => `• ${l}`)] : []),
    "",
    "Best regards,",
    "Fight D Fear Team",
    "",
    "==================================================",
    `Privacy Policy: ${origin}/privacy`,
    `Terms & Conditions: ${origin}/terms`,
    `Help & Support: ${origin}/support`,
    `© ${year} Fight D Fear. All rights reserved.`,
  ];

  return {
    subject: options.subject,
    html,
    text: textLines.join("\n"),
    attachment: getOfficialLogoAttachment(),
  };
}
