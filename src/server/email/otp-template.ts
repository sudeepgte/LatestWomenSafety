import path from "node:path";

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

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function renderOtpEmailText(options: OtpEmailTemplateOptions): string {
  const greeting = options.greeting || (options.recipientName ? `Hello ${options.recipientName},` : "Hello,");
  const validityMinutes = options.validityMinutes || 5;
  const appOrigin = options.appOrigin || process.env.APP_ORIGIN || "http://localhost:3000";
  const year = options.currentYear || new Date().getFullYear();

  const headerSuffix = options.moduleName ? ` — ${options.moduleName.toUpperCase()}` : "";
  return [
    `FIGHT D FEAR${headerSuffix}`,
    "==================================================",
    "",
    greeting,
    "",
    "Thank you for registering with Fight D Fear. Please use the verification code below to complete your account registration:",
    "",
    `VERIFICATION CODE: ${options.otp}`,
    "",
    `This verification code is valid for ${validityMinutes} minutes. Do not share it with anyone.`,
    "",
    "SECURITY REMINDER:",
    "• Never share your verification code with anyone. Fight D Fear will never ask you to disclose your OTP.",
    "• If you did not request this verification, you can safely ignore this email.",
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
  const rawModuleName = options.moduleName || "Professional Verification";
  const safeModuleName = escapeHtml(rawModuleName);
  const appOrigin = options.appOrigin || process.env.APP_ORIGIN || "http://localhost:3000";
  const year = options.currentYear || new Date().getFullYear();

  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en" xml:lang="en">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>Fight D Fear Verification Code</title>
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
    .otp-code {
      user-select: all !important;
      -webkit-user-select: all !important;
      -moz-user-select: all !important;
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
  <!-- PREHEADER TEXT (Invisible in email body, visible in inbox preview) -->
  <div style="display:none;font-size:1px;color:#F8FAFC;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    Your Fight D Fear verification code is ${safeOtp}. Valid for ${validityMinutes} minutes.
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
          
          <!-- BRAND HEADER (Official Navy Background) -->
          <tr>
            <td class="header-cell" style="background-color:#0F172A;padding:28px 36px;text-align:left;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="48" valign="middle" style="padding-right:14px;">
                    <img src="cid:${OFFICIAL_LOGO_CID}" alt="Fight D Fear Logo" width="40" height="54" style="display:block;width:40px;height:54px;object-contain:contain;" />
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

          <!-- ROSE ACCENT DIVIDER -->
          <tr>
            <td style="height:3px;background-color:#F43F5E;line-height:3px;font-size:1px;">&nbsp;</td>
          </tr>

          <!-- MAIN CONTENT BODY -->
          <tr>
            <td class="content-cell" style="padding:36px 36px 30px 36px;background-color:#FFFFFF;">
              
              <!-- CATEGORY BADGE -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:16px;">
                <tr>
                  <td style="background-color:#FFF1F2;border:1px solid #FECDD3;border-radius:20px;padding:4px 12px;font-size:11px;font-weight:700;color:#E11D48;text-transform:uppercase;letter-spacing:0.08em;">
                    ${safeModuleName}
                  </td>
                </tr>
              </table>

              <!-- MAIN HEADING -->
              <h1 style="margin:0 0 8px 0;font-size:24px;font-weight:800;color:#0F172A;line-height:1.3;letter-spacing:-0.01em;">
                Verify Your Email Address
              </h1>
              
              <!-- SUB-HEADING -->
              <p style="margin:0 0 20px 0;font-size:14px;font-weight:600;color:#E11D48;">
                Secure your professional account
              </p>

              <!-- GREETING -->
              <p style="margin:0 0 16px 0;font-size:15px;font-weight:700;color:#0F172A;line-height:1.5;">
                ${safeGreeting}
              </p>

              <!-- MESSAGE BODY -->
              <p style="margin:0 0 26px 0;font-size:14px;line-height:1.65;color:#334155;">
                Thank you for registering with Fight D Fear. Please use the verification code below to complete your account registration.
              </p>

              <!-- PROMINENT OTP CARD -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFF1F2;border:1.5px solid #FECDD3;border-radius:14px;margin-bottom:28px;">
                <tr>
                  <td style="padding:24px 20px;text-align:center;">
                    <div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#E11D48;margin-bottom:10px;">
                      YOUR VERIFICATION CODE
                    </div>
                    <!-- Selectable 6-digit OTP -->
                    <div class="otp-code otp-digit" style="font-size:36px;font-weight:900;letter-spacing:8px;color:#0F172A;font-family:'Courier New', Courier, monospace;padding:6px 0;display:inline-block;cursor:pointer;user-select:all;-webkit-user-select:all;-moz-user-select:all;">
                      ${safeOtp}
                    </div>
                    <div style="font-size:12px;font-weight:600;color:#64748B;margin-top:10px;">
                      ⏱️ This code is valid for <span style="color:#0F172A;font-weight:700;">${validityMinutes} minutes</span>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- SECURITY NOTICE -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-left:4px solid #F43F5E;border-radius:8px;margin-bottom:28px;">
                <tr>
                  <td style="padding:14px 18px;">
                    <p style="margin:0 0 6px 0;font-size:13px;line-height:1.5;color:#0F172A;font-weight:700;">
                      🔒 Security Notice
                    </p>
                    <p style="margin:0 0 6px 0;font-size:12px;line-height:1.55;color:#334155;">
                      Never share your verification code with anyone. Fight D Fear will never ask you to disclose your OTP.
                    </p>
                    <p style="margin:0;font-size:12px;line-height:1.55;color:#64748B;">
                      If you did not request this verification, you can safely ignore this email.
                    </p>
                  </td>
                </tr>
              </table>

              <!-- SIGNATURE -->
              <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">
                Best regards,<br />
                <strong style="color:#0F172A;font-weight:700;">Fight D Fear Team</strong>
              </p>

            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td class="footer-cell" style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:24px 36px;text-align:center;">
              <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;color:#0F172A;">
                Fight D Fear
              </p>
              <p style="margin:0 0 10px 0;font-size:11px;color:#64748B;line-height:1.5;">
                Women Healthcare, Safety &amp; Professional Empowerment Network
              </p>
              <p style="margin:0 0 14px 0;font-size:11px;color:#94A3B8;line-height:1.5;">
                This is an automatically generated system email. Please do not reply directly to this message.
              </p>
              
              <!-- FOOTER LINKS -->
              <p style="margin:0 0 14px 0;font-size:12px;color:#64748B;">
                <a href="${appOrigin}/privacy" style="color:#E11D48;text-decoration:none;font-weight:600;margin:0 8px;">Privacy Policy</a>
                <span style="color:#CBD5E1;">•</span>
                <a href="${appOrigin}/terms" style="color:#E11D48;text-decoration:none;font-weight:600;margin:0 8px;">Terms &amp; Conditions</a>
                <span style="color:#CBD5E1;">•</span>
                <a href="${appOrigin}/support" style="color:#E11D48;text-decoration:none;font-weight:600;margin:0 8px;">Help &amp; Support</a>
              </p>

              <!-- COPYRIGHT -->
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

export function renderOtpEmail(options: OtpEmailTemplateOptions): {
  html: string;
  text: string;
  subject: string;
  attachment: {
    filename: string;
    path: string;
    cid: string;
    contentType: string;
  };
} {
  const subject = options.subject || `Your Fight D Fear ${options.moduleName ? `${options.moduleName} ` : ""}Verification Code`;
  return {
    subject,
    html: renderOtpEmailHtml({ ...options, subject }),
    text: renderOtpEmailText({ ...options, subject }),
    attachment: getOfficialLogoAttachment(),
  };
}
