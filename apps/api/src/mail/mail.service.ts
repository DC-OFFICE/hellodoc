import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

export interface CashierInviteEmailPayload {
  to: string;
  loginUrl: string;
  tempPassword: string;
  clinicName?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private createTransport() {
    const host = process.env.SMTP_HOST ?? 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT ?? 587);
    const secure = process.env.SMTP_SECURE === 'true';
    const user = process.env.SMTP_USER?.trim() || process.env.EMAIL_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim() || process.env.EMAIL_PASS?.trim();

    if (!user || !pass) {
      throw new InternalServerErrorException('SMTP credentials are not configured');
    }

    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
  }

  async sendCashierInviteEmail(payload: CashierInviteEmailPayload): Promise<void> {
    const from =
      process.env.MAIL_FROM?.trim() ||
      process.env.SMTP_USER?.trim() ||
      process.env.EMAIL_USER?.trim();

    const clinicLabel = payload.clinicName ? `${payload.clinicName} ` : '';
    const subject = `Your ${clinicLabel}Cashier Account Invitation`;

    const text = [
      `You have been invited as a cashier${payload.clinicName ? ` at ${payload.clinicName}` : ''}.`,
      '',
      `Login URL: ${payload.loginUrl}`,
      `Username (Email): ${payload.to}`,
      `Temporary Password: ${payload.tempPassword}`,
      '',
      'Please sign in using these temporary credentials. You will be asked to change your password after logging in.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1f2937;">
        <h2 style="margin-bottom: 12px;">Cashier Account Invitation</h2>
        <p>You have been invited as a cashier${payload.clinicName ? ` at <strong>${payload.clinicName}</strong>` : ''}.</p>
        <p>Use the following temporary credentials to sign in:</p>
        <ul>
          <li><strong>Login URL:</strong> <a href="${payload.loginUrl}">${payload.loginUrl}</a></li>
          <li><strong>Username (Email):</strong> ${payload.to}</li>
          <li><strong>Temporary Password:</strong> <code>${payload.tempPassword}</code></li>
        </ul>
        <p>You will be required to change your password after your first login.</p>
      </div>
    `.trim();

    try {
      const transporter = this.createTransport();
      await transporter.sendMail({
        from,
        to: payload.to,
        subject,
        text,
        html,
      });
    } catch (error) {
      this.logger.error(`Failed to send cashier invite email to ${payload.to}`, error);
      throw new InternalServerErrorException('Failed to send invitation email');
    }
  }
}
