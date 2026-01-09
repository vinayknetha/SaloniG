import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  fromName: string;
}

interface SendEmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  replyTo?: string;
  attachments?: Array<{
    filename: string;
    content?: Buffer | string;
    path?: string;
    contentType?: string;
  }>;
}

interface SendEmailResponse {
  success: boolean;
  messageId?: string;
  error?: string;
  rawResponse?: any;
}

interface TemplateVariables {
  [key: string]: string | number | undefined;
}

export class EmailService {
  private config: EmailConfig;
  private transporter: Transporter | null = null;

  constructor() {
    this.config = {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
      from: process.env.EMAIL_FROM || 'noreply@salonmate.com',
      fromName: process.env.EMAIL_FROM_NAME || 'SalonMate'
    };

    this.initializeTransporter();
  }

  /**
   * Initialize the nodemailer transporter
   */
  private initializeTransporter(): void {
    if (!this.isConfigured()) {
      console.warn('Email service not configured - SMTP credentials missing');
      return;
    }

    try {
      this.transporter = nodemailer.createTransport({
        host: this.config.host,
        port: this.config.port,
        secure: this.config.secure,
        auth: {
          user: this.config.user,
          pass: this.config.pass
        },
        tls: {
          rejectUnauthorized: false // Allow self-signed certs in dev
        }
      });
    } catch (error) {
      console.error('Failed to initialize email transporter:', error);
    }
  }

  /**
   * Check if email service is configured
   */
  isConfigured(): boolean {
    return !!(this.config.user && this.config.pass);
  }

  /**
   * Verify SMTP connection
   */
  async verifyConnection(): Promise<boolean> {
    if (!this.transporter) return false;

    try {
      await this.transporter.verify();
      return true;
    } catch (error) {
      console.error('SMTP connection verification failed:', error);
      return false;
    }
  }

  /**
   * Send an email
   */
  async sendEmail(options: SendEmailOptions): Promise<SendEmailResponse> {
    if (!this.transporter) {
      console.warn('Email transporter not initialized');
      return {
        success: false,
        error: 'Email service not configured'
      };
    }

    try {
      const mailOptions = {
        from: `"${this.config.fromName}" <${this.config.from}>`,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
        replyTo: options.replyTo,
        attachments: options.attachments
      };

      const info = await this.transporter.sendMail(mailOptions);

      return {
        success: true,
        messageId: info.messageId,
        rawResponse: info
      };
    } catch (error: any) {
      console.error('Email send error:', error);
      return {
        success: false,
        error: error.message,
        rawResponse: error
      };
    }
  }

  /**
   * Send templated email with variable substitution
   */
  async sendTemplatedEmail(
    to: string,
    subject: string,
    template: string,
    variables: TemplateVariables
  ): Promise<SendEmailResponse> {
    // Replace variables in subject and template
    const processedSubject = this.replaceVariables(subject, variables);
    const processedBody = this.replaceVariables(template, variables);

    // Convert plain text to simple HTML
    const htmlBody = this.textToHtml(processedBody);

    return this.sendEmail({
      to,
      subject: processedSubject,
      text: processedBody,
      html: htmlBody
    });
  }

  /**
   * Replace {{variable}} placeholders in text
   */
  private replaceVariables(text: string, variables: TemplateVariables): string {
    let result = text;

    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      result = result.replace(regex, String(value ?? ''));
    }

    return result;
  }

  /**
   * Convert plain text to simple HTML
   */
  private textToHtml(text: string): string {
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

    const withBreaks = escaped.replace(/\n/g, '<br>\n');

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
    }
    .header {
      background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
      color: white;
      padding: 20px;
      border-radius: 8px 8px 0 0;
      text-align: center;
    }
    .content {
      background: #f9fafb;
      padding: 30px;
      border: 1px solid #e5e7eb;
      border-top: none;
      border-radius: 0 0 8px 8px;
    }
    .footer {
      text-align: center;
      margin-top: 20px;
      color: #6b7280;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1 style="margin: 0; font-size: 24px;">${this.config.fromName}</h1>
  </div>
  <div class="content">
    ${withBreaks}
  </div>
  <div class="footer">
    <p>This is an automated message from ${this.config.fromName}.</p>
    <p>Please do not reply directly to this email.</p>
  </div>
</body>
</html>`;
  }

  /**
   * Send appointment confirmation email
   */
  async sendAppointmentConfirmation(
    to: string,
    variables: {
      customerName: string;
      storeName: string;
      storeAddress?: string;
      date: string;
      time: string;
      appointmentNumber: string;
      services?: string[];
    }
  ): Promise<SendEmailResponse> {
    const servicesHtml = variables.services?.length
      ? `\n\nServices:\n${variables.services.map(s => `- ${s}`).join('\n')}`
      : '';

    const template = `Dear {{customerName}},

Your appointment has been confirmed!

📅 Date: {{date}}
🕐 Time: {{time}}
📍 Location: {{storeName}}${variables.storeAddress ? `, {{storeAddress}}` : ''}
🔖 Appointment #: {{appointmentNumber}}${servicesHtml}

We look forward to seeing you!

Best regards,
{{storeName}} Team`;

    // Extract services (already processed into servicesHtml) before passing to template
    const { services: _services, ...templateVars } = variables;

    return this.sendTemplatedEmail(
      to,
      `Your Appointment is Confirmed - ${variables.storeName}`,
      template,
      templateVars
    );
  }

  /**
   * Send appointment reminder email
   */
  async sendAppointmentReminder(
    to: string,
    variables: {
      customerName: string;
      storeName: string;
      date: string;
      time: string;
      reminderType: '1day' | '1hour';
    }
  ): Promise<SendEmailResponse> {
    const reminderText = variables.reminderType === '1day'
      ? 'tomorrow'
      : 'in 1 hour';

    const template = `Hi {{customerName}},

This is a friendly reminder that your appointment at {{storeName}} is ${reminderText}.

📅 Date: {{date}}
🕐 Time: {{time}}

We look forward to seeing you!

If you need to reschedule or cancel, please contact us as soon as possible.

Best regards,
{{storeName}} Team`;

    return this.sendTemplatedEmail(
      to,
      `Reminder: Your Appointment ${reminderText} - ${variables.storeName}`,
      template,
      { ...variables, reminderText }
    );
  }

  /**
   * Send no-show follow-up email
   */
  async sendNoShowFollowup(
    to: string,
    variables: {
      customerName: string;
      storeName: string;
      storePhone?: string;
      date: string;
    }
  ): Promise<SendEmailResponse> {
    const template = `Hi {{customerName}},

We noticed you weren't able to make it to your appointment on {{date}}.

We hope everything is okay! If you'd like to reschedule, we'd be happy to help.

${variables.storePhone ? `📞 Call us: {{storePhone}}` : ''}

We look forward to seeing you soon!

Best regards,
{{storeName}} Team`;

    return this.sendTemplatedEmail(
      to,
      `We Missed You - ${variables.storeName}`,
      template,
      variables
    );
  }

  /**
   * Send bulk emails (with rate limiting)
   */
  async sendBulkEmails(
    emails: Array<{ to: string; subject: string; text: string; html?: string }>,
    delayMs: number = 100
  ): Promise<Array<SendEmailResponse>> {
    const results: SendEmailResponse[] = [];

    for (const email of emails) {
      const result = await this.sendEmail(email);
      results.push(result);

      // Rate limiting delay
      if (delayMs > 0) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    return results;
  }
}

export default EmailService;
