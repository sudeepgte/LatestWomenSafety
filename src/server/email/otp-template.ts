import {
  OFFICIAL_LOGO_CID,
  escapeHtml,
  getOfficialLogoAttachment,
  renderBrandedEmailShell,
  resolveAppOrigin,
} from "@/server/email/branded-template";

export { OFFICIAL_LOGO_CID, getOfficialLogoAttachment };

export interface OtpEmailTemplateOptions {
  recipientName?: string;
  greeting?: string;
  role?: string;
  moduleName?: string;
  subject?: string;
  otp: string;
  validityMinutes?: number;
  purpose?: string;
  securityInstructions?: string;
  currentYear?: number;
  appOrigin?: string;
}

export function renderOtpEmailText(options: OtpEmailTemplateOptions): string {
  const greeting = options.greeting || (options.recipientName ? `Hello ${options.recipientName},` : "Hello,");
  const validityMinutes = options.validityMinutes || 5;
  const appOrigin = resolveAppOrigin(options.appOrigin);
  const year = options.currentYear || new Date().getFullYear();

  const headerSuffix = options.moduleName ? ` — ${options.moduleName.toUpperCase()}` : "";
  const supportEmail = process.env.SUPPORT_EMAIL?.trim() || "";
  return [
    `FIGHT D FEAR${headerSuffix}`,
    "==================================================",
    "",
    greeting,
    "",
    "Welcome to Fight D Fear.",
    "Use the verification code below to complete your account registration:",
    "",
    `VERIFICATION CODE: ${options.otp}`,
    "",
    `This verification code is valid for ${validityMinutes} minutes. Do not share it with anyone.`,
    "",
    "SECURITY REMINDER:",
    "• Never share your verification code with anyone. Fight D Fear will never ask you to disclose your OTP.",
    "• If you did not request this verification, you can safely ignore this email.",
    ...(supportEmail ? [`• Need help? Contact ${supportEmail}`] : []),
    "",
    "Best regards,",
    "Fight D Fear Team",
    "",
    "==================================================",
    "Fight D Fear — Women Healthcare, Safety & Professional Empowerment Network",
    "This is an automated system email. Please do not reply directly to this message.",
    `Privacy Policy: ${appOrigin}/privacy`,
    `Terms & Conditions: ${appOrigin}/terms`,
    `© ${year} Fight D Fear. All rights reserved.`,
  ].join("\n");
}

export function renderOtpEmailHtml(options: OtpEmailTemplateOptions): string {
  const safeOtp = escapeHtml(options.otp);
  const rawGreeting = options.greeting || (options.recipientName ? `Hello ${options.recipientName},` : "Hello,");
  const safeGreeting = escapeHtml(rawGreeting);
  const validityMinutes = options.validityMinutes || 5;
  const rawModuleName = options.moduleName || "Account Verification";
  const safeModuleName = escapeHtml(rawModuleName);
  const subject = options.subject || "Verify your Fight D Fear account";
  const subtitle =
    options.role && options.role !== "Member"
      ? "Secure your professional account"
      : "Secure your Fight D Fear account";
  const supportEmail = process.env.SUPPORT_EMAIL?.trim() || "";

  const bodyHtml = `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:16px;">
      <tr>
        <td style="background-color:#FFF1F2;border:1px solid #FECDD3;border-radius:20px;padding:4px 12px;font-size:11px;font-weight:700;color:#E11D48;text-transform:uppercase;letter-spacing:0.08em;">
          ${safeModuleName}
        </td>
      </tr>
    </table>
    <h1 style="margin:0 0 8px 0;font-size:24px;font-weight:800;color:#0F172A;line-height:1.3;letter-spacing:-0.01em;">
      Verify Your Email Address
    </h1>
    <p style="margin:0 0 20px 0;font-size:14px;font-weight:600;color:#E11D48;">
      ${escapeHtml(subtitle)}
    </p>
    <p style="margin:0 0 16px 0;font-size:15px;font-weight:700;color:#0F172A;line-height:1.5;">
      ${safeGreeting}
    </p>
    <p style="margin:0 0 26px 0;font-size:14px;line-height:1.65;color:#334155;">
      Welcome to Fight D Fear. Use the verification code below to complete your account registration.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFF1F2;border:1.5px solid #FECDD3;border-radius:14px;margin-bottom:28px;">
      <tr>
        <td style="padding:24px 20px;text-align:center;">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#E11D48;margin-bottom:10px;">
            YOUR VERIFICATION CODE
          </div>
          <div class="otp-code otp-digit" style="font-size:36px;font-weight:900;letter-spacing:8px;color:#0F172A;font-family:'Courier New', Courier, monospace;padding:6px 0;display:inline-block;cursor:pointer;user-select:all;-webkit-user-select:all;-moz-user-select:all;">
            ${safeOtp}
          </div>
          <div style="font-size:12px;font-weight:600;color:#64748B;margin-top:10px;">
            &#9201;&#65039; This code is valid for <span style="color:#0F172A;font-weight:700;">${validityMinutes} minutes</span>
          </div>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-left:4px solid #F43F5E;border-radius:8px;margin-bottom:28px;">
      <tr>
        <td style="padding:14px 18px;">
          <p style="margin:0 0 6px 0;font-size:13px;line-height:1.5;color:#0F172A;font-weight:700;">
            &#128274; Security Notice
          </p>
          <p style="margin:0 0 6px 0;font-size:12px;line-height:1.55;color:#334155;">
            Never share your verification code with anyone. Fight D Fear will never ask you to disclose your OTP.
          </p>
          <p style="margin:0;font-size:12px;line-height:1.55;color:#64748B;">
            If you did not request this verification, you can safely ignore this email.
          </p>
          ${
            supportEmail
              ? `<p style="margin:6px 0 0 0;font-size:12px;line-height:1.55;color:#64748B;">Need help? Contact <a href="mailto:${escapeHtml(supportEmail)}" style="color:#E11D48;text-decoration:none;font-weight:600;">${escapeHtml(supportEmail)}</a>.</p>`
              : ""
          }
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">
      Best regards,<br />
      <strong style="color:#0F172A;font-weight:700;">Fight D Fear Team</strong>
    </p>
  `;

  return renderBrandedEmailShell({
    subject,
    moduleName: rawModuleName,
    preheader: `Your Fight D Fear verification code is ${options.otp}. Valid for ${validityMinutes} minutes.`,
    bodyHtml,
    appOrigin: options.appOrigin,
    currentYear: options.currentYear,
  });
}

export function renderOtpEmail(options: OtpEmailTemplateOptions): {
  html: string;
  text: string;
  subject: string;
  attachment: ReturnType<typeof getOfficialLogoAttachment>;
} {
  const subject = options.subject || "Verify your Fight D Fear account";
  return {
    subject,
    html: renderOtpEmailHtml({ ...options, subject }),
    text: renderOtpEmailText({ ...options, subject }),
    attachment: getOfficialLogoAttachment(),
  };
}
