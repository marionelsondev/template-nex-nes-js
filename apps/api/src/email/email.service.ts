import { appendFile } from 'node:fs/promises';
import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import { type Message, toHtml, toText } from './messages.js';

/** SMTP; without it, development reads the message in the log. Production requires SMTP (env.ts). */
@Injectable()
export class EmailService implements OnModuleDestroy {
  private readonly logger = new Logger(EmailService.name);
  private readonly transport: Transporter | null;
  private readonly sending = new Set<Promise<void>>();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.transport = config.SMTP_URL ? createTransport(config.SMTP_URL) : null;
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.sending);
    this.transport?.close();
  }

  /**
   * Does not wait: the time of an answer would tell whether a message went out, and so whether the
   * account exists. A failure goes to the log, and the person asks for another code.
   */
  send(to: string, message: Message): void {
    const job = this.deliver(to, message)
      .catch((error: unknown) =>
        this.logger.error(`E-mail not sent: ${error instanceof Error ? error.message : '?'}`),
      )
      .finally(() => this.sending.delete(job));
    this.sending.add(job);
  }

  private async deliver(to: string, message: Message): Promise<void> {
    if (this.config.EMAIL_OUTBOX_FILE)
      await appendFile(this.config.EMAIL_OUTBOX_FILE, `${JSON.stringify({ to, ...message })}\n`);
    if (this.transport)
      await this.transport.sendMail({
        from: this.config.EMAIL_FROM,
        // An object, not a text: an address is never read as a list of addresses.
        to: { name: '', address: to },
        subject: message.subject,
        text: toText(message),
        html: toHtml(message),
      });
    else if (this.config.NODE_ENV === 'development')
      this.logger.log(`E-mail para ${to}: ${message.subject}\n${toText(message)}`);
  }
}
