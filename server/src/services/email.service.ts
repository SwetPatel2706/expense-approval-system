// server/src/services/email.service.ts

import nodemailer from "nodemailer";

import { env } from "../config/env.config.js";

const TIMEOUT_MS = 10_000;

const transport = env.SMTP_URL
  ? nodemailer.createTransport({
      url: env.SMTP_URL,
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    })
  : null;

export const isEmailEnabled = transport !== null;

interface Email {
  to: string;
  subject: string;
  text: string;
  link?: { path: string; token?: string };
  /** How long the link works, in words */
  expires?: string;
}

/**
 * Sends a plain-text email. Tokens go in the URL fragment, because browsers
 * never send that part to a server or in a Referer header.
 */
export async function sendEmail({ to, subject, text, link, expires }: Email): Promise<void> {
  if (!transport) throw new Error("Email is not configured");

  const parts = [text];
  if (link) parts.push(`${env.APP_URL}${link.path}${link.token ? `#${link.token}` : ""}`);
  if (expires) parts.push(`This link works once and expires in ${expires}.`);
  parts.push("If you did not expect this email, you can ignore it.");

  await transport.sendMail({ from: env.EMAIL_FROM, to, subject, text: parts.join("\n\n") });
}
