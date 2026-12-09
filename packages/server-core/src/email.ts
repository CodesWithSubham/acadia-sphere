import { createTransport, type Transporter } from "nodemailer";

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

export interface MailConfig {
  host?: string | undefined;
  port: number;
  secure: boolean;
  user?: string | undefined;
  password?: string | undefined;
  from: string;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string | undefined;
}

/** SMTP mailer (Nodemailer). Falls back to console logging when SMTP_HOST is not set. */
export class Mailer {
  private readonly transport?: Transporter;
  constructor(private readonly cfg: MailConfig) {
    if (cfg.host) {
      this.transport = createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        ...(cfg.user && cfg.password ? { auth: { user: cfg.user, pass: cfg.password } } : {}),
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
    }
  }

  async send(msg: MailMessage): Promise<{ messageId: string }> {
    if (!this.transport) {
      console.log(`[MAILER] To: ${msg.to} | Subject: ${msg.subject}\n${msg.text}`);
      return { messageId: `console-${Date.now()}` };
    }
    const info = await this.transport.sendMail({ from: this.cfg.from, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html });
    return { messageId: String(info.messageId) };
  }

  async verify(): Promise<boolean> {
    if (!this.transport) return true;
    try {
      await this.transport.verify();
      return true;
    } catch {
      return false;
    }
  }

  close(): void {
    this.transport?.close();
  }
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f4f6fb;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1b2333">
<div style="max-width:520px;margin:24px auto;background:#fff;border-radius:12px;padding:28px;border:1px solid #e3e8f2">
<div style="font-weight:700;font-size:18px;color:#3b4fd8;margin-bottom:12px">AcadiaSphere</div>
<h1 style="font-size:18px;margin:0 0 12px">${escapeHtml(title)}</h1>${bodyHtml}
<p style="font-size:12px;color:#6b7690;margin-top:28px">Bengal Institute of Technology · final-year project demonstration. If you did not expect this email you can ignore it.</p>
</div></body></html>`;
}

function button(url: string, label: string): string {
  return `<p><a href="${escapeHtml(url)}" style="display:inline-block;background:#3b4fd8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${escapeHtml(label)}</a></p><p style="font-size:12px;color:#6b7690;word-break:break-all">${escapeHtml(url)}</p>`;
}

export function verificationEmail(name: string, url: string): MailMessage & { to?: undefined } {
  return {
    subject: "Verify your AcadiaSphere email",
    text: `Hi ${name},\n\nConfirm your email address to finish creating your AcadiaSphere account:\n${url}\n\nThis link expires soon. If you did not sign up, ignore this email.`,
    html: layout("Verify your email", `<p>Hi ${escapeHtml(name)}, confirm your email address to finish creating your account.</p>${button(url, "Verify email")}`),
  } as MailMessage & { to?: undefined };
}

export function passwordResetEmail(name: string, url: string): MailMessage & { to?: undefined } {
  return {
    subject: "Reset your AcadiaSphere password",
    text: `Hi ${name},\n\nUse this link to choose a new password:\n${url}\n\nIf you did not request a reset, ignore this email: your password has not changed.`,
    html: layout("Reset your password", `<p>Hi ${escapeHtml(name)}, use the button below to choose a new password.</p>${button(url, "Reset password")}`),
  } as MailMessage & { to?: undefined };
}
