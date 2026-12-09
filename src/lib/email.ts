import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

// Envío de correo gratuito con Gmail (SMTP + contraseña de aplicación).
// Si GMAIL_USER / GMAIL_APP_PASSWORD no están definidos, no se envía nada
// y la app sigue funcionando con el código de invitación.

export function isEmailConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

let transporter: Transporter | null = null;

function getTransporter() {
  transporter ??= nodemailer.createTransport({
    service: "gmail",
    // Google muestra la clave como "abcd efgh ijkl mnop": se quitan los espacios.
    auth: { user: process.env.GMAIL_USER?.trim(), pass: process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "") },
  });
  return transporter;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export async function sendInvitationEmail(opts: {
  to: string;
  familyName: string;
  inviterName: string;
  code: string;
  link: string;
}): Promise<{ sent: boolean; error?: string }> {
  if (!isEmailConfigured()) return { sent: false };

  const family = escapeHtml(opts.familyName);
  const inviter = escapeHtml(opts.inviterName);

  try {
    await getTransporter().sendMail({
      from: `FamilyFinance <${process.env.GMAIL_USER}>`,
      to: opts.to,
      subject: `${opts.inviterName} te invitó a la familia "${opts.familyName}" en FamilyFinance`,
      text:
        `${opts.inviterName} te invitó a unirte a la familia "${opts.familyName}" en FamilyFinance.\n\n` +
        `Abre este enlace para unirte: ${opts.link}\n\n` +
        `O inicia sesión y escribe este código: ${opts.code}\n\n` +
        `Debes usar una cuenta registrada con este mismo correo. La invitación caduca en 7 días.`,
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#18181b">
          <h2 style="margin:0 0 12px">Family<span style="color:#059669">Finance</span></h2>
          <p><strong>${inviter}</strong> te invitó a unirte a la familia <strong>${family}</strong>.</p>
          <p><a href="${escapeHtml(opts.link)}" style="display:inline-block;background:#059669;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Unirme a la familia</a></p>
          <p>O inicia sesión y escribe este código:</p>
          <p style="font-size:24px;letter-spacing:4px;font-weight:bold;font-family:monospace">${escapeHtml(opts.code)}</p>
          <p style="color:#71717a;font-size:13px">Debes usar una cuenta registrada con este mismo correo. La invitación caduca en 7 días.</p>
        </div>`,
    });
    return { sent: true };
  } catch (e) {
    console.error("Error enviando correo de invitación:", e);
    return { sent: false, error: "No se pudo enviar el correo. Comparte el código manualmente." };
  }
}
