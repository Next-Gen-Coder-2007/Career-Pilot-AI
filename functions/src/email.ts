import nodemailer from 'nodemailer';

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export async function sendVerificationOtpEmail(
  smtp: SmtpConfig,
  toEmail: string,
  fullName: string,
  code: string
): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  });

  const greetingName = fullName.trim() || 'there';

  await transporter.sendMail({
    from: smtp.from || `"CareerPilot AI" <${smtp.user}>`,
    to: toEmail,
    subject: `${code} is your CareerPilot AI verification code`,
    text: `Hi ${greetingName},\n\nYour CareerPilot AI email verification code is: ${code}\n\nThis code expires in 15 minutes. If you did not create an account, you can safely ignore this email.\n\n— CareerPilot AI`,
    html: `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; background: #F8F9FC; padding: 32px 16px; color: #18181B;">
        <div style="max-width: 480px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E8EAF0; border-radius: 12px; padding: 28px;">
          <div style="font-size: 16px; font-weight: 600; color: #18181B;">CareerPilot AI</div>
          <p style="margin: 16px 0 8px; font-size: 14px; color: #71717A;">Hi ${greetingName},</p>
          <p style="margin: 0 0 20px; font-size: 14px; color: #18181B; line-height: 1.5;">
            Enter the verification code below to confirm your email address and unlock your CareerPilot AI workspace:
          </p>
          <div style="background: #F8F9FC; border: 1px solid #E8EAF0; border-radius: 8px; padding: 16px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #635BFF;">
            ${code}
          </div>
          <p style="margin: 20px 0 0; font-size: 12px; color: #71717A;">
            This code expires in 15 minutes. If you didn&apos;t request this, you can safely ignore this email.
          </p>
        </div>
      </div>
    `,
  });
}
