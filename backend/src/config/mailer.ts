import nodemailer from 'nodemailer';
import { env } from './env';
import { logger } from '../common/logger';

const hasAuth = Boolean(env.SMTP_USER && env.SMTP_PASS);

export const mailTransporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  ignoreTLS: env.SMTP_IGNORE_TLS,
  ...(hasAuth
    ? {
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      }
    : {}),
});

export async function verifyMailer(): Promise<boolean> {
  try {
    await mailTransporter.verify();
    logger.info({ host: env.SMTP_HOST, port: env.SMTP_PORT }, 'SMTP mailer verified and ready');
    return true;
  } catch (err) {
    logger.warn({ err, host: env.SMTP_HOST, port: env.SMTP_PORT }, 'SMTP mailer verification failed');
    return false;
  }
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<string | null> {
  try {
    const info = await mailTransporter.sendMail({
      from: env.SMTP_FROM,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
    });
    logger.info({ messageId: info.messageId, subject: opts.subject }, 'Email dispatched');
    return info.messageId;
  } catch (err) {
    logger.warn({ err, subject: opts.subject }, 'Failed to send email via SMTP');
    return null;
  }
}
