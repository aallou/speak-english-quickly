import type { Locale } from '@speakloop/core';
import nodemailer from 'nodemailer';
import type { Env } from '../env';

export interface Mailer {
  sendLoginCode(to: string, code: string, locale: Locale): Promise<void>;
}

const TEXTS = {
  fr: {
    subject: (code: string) => `${code} est votre code de connexion SpeakLoop`,
    body: (code: string) =>
      `Bonjour,\n\nVoici votre code de connexion : ${code}\n\nIl est valable 10 minutes. Si vous n'avez pas demandé ce code, ignorez cet email.\n\nSpeakLoop`,
    lead: 'Votre code de connexion :',
    note: "Il est valable 10 minutes. Si vous n'avez pas demandé ce code, ignorez cet email.",
  },
  en: {
    subject: (code: string) => `${code} is your SpeakLoop sign-in code`,
    body: (code: string) =>
      `Hello,\n\nHere is your sign-in code: ${code}\n\nIt is valid for 10 minutes. If you did not ask for it, you can ignore this email.\n\nSpeakLoop`,
    lead: 'Your sign-in code:',
    note: 'It is valid for 10 minutes. If you did not ask for it, you can ignore this email.',
  },
} as const;

export function loginCodeEmail(code: string, locale: Locale) {
  const t = TEXTS[locale];
  const html = `<div style="font-family:'DM Sans',Arial,sans-serif;color:#3A2A3B;background:#FBF5F2;padding:24px">
<p style="font-size:16px">${t.lead}</p>
<p style="font-size:32px;font-weight:800;letter-spacing:6px;margin:8px 0">${code}</p>
<p style="font-size:14px;color:#6B5A69">${t.note}</p>
<p style="font-size:14px;font-weight:700">SpeakLoop</p></div>`;
  return { subject: t.subject(code), text: t.body(code), html };
}

/** Envoi par SMTP : Mailpit en local, Scaleway Transactional Email en production. */
export function createSmtpMailer(env: Env): Mailer {
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
  });
  return {
    async sendLoginCode(to, code, locale) {
      await transport.sendMail({ from: env.MAIL_FROM, to, ...loginCodeEmail(code, locale) });
    },
  };
}

/** Pour les tests : garde les emails en mémoire. */
export function createMemoryMailer() {
  const sent: { to: string; code: string; locale: Locale }[] = [];
  const mailer: Mailer = {
    async sendLoginCode(to, code, locale) {
      sent.push({ to, code, locale });
    },
  };
  return { mailer, sent };
}
