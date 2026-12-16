import { Injectable, computed, effect, inject, signal } from '@angular/core';

import { SendHistory } from './send-history';

import { MimeBuilder } from './mime-builder';

import { EmailPreviewService } from './email-preview';

import { GmailDraft } from '../models/gmail-draft';

import { Recipient } from '../models/recipient';

import { SendResult, PreparedEmail, SendingProgress } from '../models/send-result';

import { ExecutionLog, ExecutionLogStatus } from '../models/execution-log';

import { RecipientService } from './recipient';

import { Gmail, GmailSendError } from './gmail';

import { GmailAuth } from './gmail-auth';

@Injectable({
  providedIn: 'root',
})
export class EmailSender {
  private readonly mimeBuilder = inject(MimeBuilder);

  private readonly previewService = inject(EmailPreviewService);

  private readonly recipientService = inject(RecipientService);

  private readonly sendHistory = inject(SendHistory);

  private readonly gmailService = inject(Gmail);

  private readonly gmailAuth = inject(GmailAuth);

  private readonly sendingState = signal(false);

  private readonly campaignState = signal(false);

  private readonly stopRequested = signal(false);

  private readonly resultState = signal<SendResult[]>([]);

  private readonly logState = signal<ExecutionLog[]>([]);

  private resultOwner: string | null = null;

  readonly isSending = this.sendingState.asReadonly();

  readonly isCampaignSending = this.campaignState.asReadonly();

  readonly campaignResults = this.resultState.asReadonly();

  readonly executionLogs = this.logState.asReadonly();

  readonly progress = computed<SendingProgress>(() => {
    const results = this.resultState();

    const sent = results.filter((result) => result.status === 'sent').length;

    const failed = results.filter((result) => result.status === 'failed').length;

    const skipped = results.filter((result) => result.status === 'skipped').length;

    const unknown = results.filter((result) => result.status === 'unknown').length;

    return {
      total: results.length,

      processed: sent + failed + skipped + unknown,

      sent,
      failed,
      skipped,
      unknown,

      isSending: this.campaignState(),

      isCancelled: this.stopRequested(),
    };
  });

  constructor() {
    effect(() => {
      const currentAccount = this.gmailAuth.profile()?.emailAddress ?? null;

      const isSending = this.sendingState();

      if (this.resultOwner && currentAccount !== this.resultOwner) {
        if (isSending) {
          this.stopRequested.set(true);
        } else {
          this.resetCampaign();

          this.resultOwner = null;
        }
      }
    });
  }

  async sendTestEmail(
    draft: GmailDraft,
    recipient: Recipient,
    appendOffice: boolean,
  ): Promise<SendResult> {
    if (this.sendingState()) {
      throw new Error('An email is already being sent.');
    }

    const profile = this.gmailAuth.profile();

    if (!profile?.emailAddress) {
      throw new Error('Please connect your Gmail account.');
    }

    if (!recipient.name.trim()) {
      throw new Error('Please provide a recipient name.');
    }

    const testRecipient: Recipient = {
      ...recipient,

      email: profile.emailAddress,
    };

    this.sendingState.set(true);

    let requestStarted = false;

    try {
      const preparedEmail = await this.gmailService.prepareEmail(draft);

      const personalizedEmail = this.personalizeEmail(preparedEmail, testRecipient, appendOffice);

      const rawEmail = this.mimeBuilder.buildEmail(personalizedEmail, testRecipient.email);

      if (this.gmailAuth.profile()?.emailAddress !== profile.emailAddress) {
        throw new Error('The connected Gmail account has changed.');
      }

      requestStarted = true;

      const response = await this.gmailService.sendRawEmail(rawEmail);

      return {
        recipientId: testRecipient.id,

        recipientName: testRecipient.name,

        recipientEmail: testRecipient.email,

        status: 'sent',

        messageId: response.id,

        sentAt: new Date().toISOString(),
      };
    } catch (error) {
      return {
        recipientId: testRecipient.id,

        recipientName: testRecipient.name,

        recipientEmail: testRecipient.email,

        status: requestStarted ? 'unknown' : 'failed',

        error: error instanceof Error ? error.message : 'Unable to send test email.',
      };
    } finally {
      this.sendingState.set(false);
    }
  }

  private personalizeEmail(
    email: PreparedEmail,
    recipient: Recipient,
    appendOffice: boolean,
  ): PreparedEmail {
    const greetingName = this.previewService.getGreetingName(recipient, appendOffice);

    const plainBody = email.plainBody.replace(/\[NAME\]/g, () => greetingName);

    const htmlBody = email.htmlBody.replace(/\[NAME\]/g, () => this.escapeHtml(greetingName));

    return {
      ...email,

      plainBody,

      htmlBody,
    };
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private addLog(status: ExecutionLogStatus, message: string, recipientEmail?: string): void {
    this.logState.update((logs) => [
      ...logs,
      {
        id: crypto.randomUUID(),

        timestamp: new Date(),

        status,

        message,

        recipientEmail,
      },
    ]);
  }

  private updateResult(recipientId: string, changes: Partial<SendResult>): void {
    this.resultState.update((results) =>
      results.map((result) => {
        if (result.recipientId !== recipientId) {
          return result;
        }

        return {
          ...result,
          ...changes,
        };
      }),
    );
  }

  stopCampaign(): void {
    if (!this.campaignState()) {
      return;
    }

    this.stopRequested.set(true);

    this.addLog('warning', 'Stop requested. Remaining emails will be skipped.');
  }

  private async sendProtectedEmail(
    draftId: string,
    account: string,
    recipient: Recipient,
    email: PreparedEmail,
  ): Promise<SendResult> {
    const key = await this.sendHistory.createKey(account, draftId, recipient.email);

    const resultBase = {
      recipientId: recipient.id,

      recipientName: recipient.name,

      recipientEmail: recipient.email,
    };

    return this.sendHistory.withSendLock(
      key,

      async (): Promise<SendResult> => {
        if (this.stopRequested() || this.gmailAuth.profile()?.emailAddress !== account) {
          return {
            ...resultBase,

            status: 'skipped',

            error: 'Campaign stopped or account changed.',
          };
        }

        if (this.sendHistory.hasPreviousSend(key)) {
          return {
            ...resultBase,

            status: 'skipped',

            error: 'A previous or uncertain send exists ' + 'for this draft and recipient.',
          };
        }

        const rawEmail = this.mimeBuilder.buildEmail(email, recipient.email);

        this.sendHistory.saveRecord(key, 'sending');

        try {
          const response = await this.gmailService.sendRawEmail(rawEmail);

          this.sendHistory.saveRecord(key, 'sent', response.id);

          return {
            ...resultBase,

            status: 'sent',

            messageId: response.id,

            sentAt: new Date().toISOString(),
          };
        } catch (error) {
          const uncertain = !(error instanceof GmailSendError) || error.uncertain;

          if (uncertain) {
            try {
              this.sendHistory.saveRecord(key, 'unknown');
            } catch {
              // The original sending record remains.
            }
          } else {
            this.sendHistory.removeRecord(key);
          }

          return {
            ...resultBase,

            status: uncertain ? 'unknown' : 'failed',

            error: error instanceof Error ? error.message : 'Unable to verify sending result.',
          };
        }
      },
    );
  }

  async sendCampaign(
    draft: GmailDraft,
    recipients: Recipient[],
    appendOffice: boolean,
  ): Promise<void> {
    if (this.sendingState() || this.campaignState()) {
      throw new Error('An email operation is already running.');
    }

    const account = this.gmailAuth.profile()?.emailAddress;

    if (!account) {
      throw new Error('Please connect your Gmail account.');
    }

    const validation = this.recipientService.validateRecipients(recipients);

    if (!validation.isValid) {
      throw new Error('Please correct your recipient list.');
    }

    if (recipients.length > 5) {
      throw new Error('Private testing supports up to 5 recipients.');
    }

    const campaignRecipients = recipients.map((recipient) => ({
      ...recipient,

      name: recipient.name.trim(),

      email: recipient.email.trim().toLowerCase(),
    }));

    this.resultOwner = account;

    this.campaignState.set(true);

    this.sendingState.set(true);

    this.stopRequested.set(false);

    this.logState.set([]);

    this.resultState.set(
      campaignRecipients.map((recipient) => ({
        recipientId: recipient.id,

        recipientName: recipient.name,

        recipientEmail: recipient.email,

        status: 'pending',
      })),
    );

    try {
      this.addLog('info', 'Preparing email campaign.');

      const preparedEmail = await this.gmailService.prepareEmail(draft);

      if (
        !preparedEmail.plainBody.includes('[NAME]') &&
        !preparedEmail.htmlBody.includes('[NAME]')
      ) {
        throw new Error('The draft does not contain [NAME].');
      }

      this.addLog('success', `${preparedEmail.attachments.length} attachments prepared.`);

      for (const recipient of campaignRecipients) {
        if (this.stopRequested()) {
          break;
        }

        if (this.gmailAuth.profile()?.emailAddress !== account) {
          this.addLog('error', 'Gmail connection changed or expired.');

          break;
        }

        this.updateResult(recipient.id, {
          status: 'sending',
        });

        this.addLog(
          'info',

          `Processing ${recipient.name}.`,

          recipient.email,
        );

        try {
          const personalizedEmail = this.personalizeEmail(
            preparedEmail,

            recipient,

            appendOffice,
          );

          const result = await this.sendProtectedEmail(
            draft.id,

            account,

            recipient,

            personalizedEmail,
          );

          this.updateResult(recipient.id, result);

          if (result.status === 'sent') {
            this.addLog(
              'success',

              `Email accepted for ${recipient.name}.`,

              recipient.email,
            );
          } else if (result.status === 'skipped') {
            this.addLog(
              'warning',

              result.error || 'Recipient skipped.',

              recipient.email,
            );
          } else {
            this.addLog(
              'error',

              result.error || 'Sending failed.',

              recipient.email,
            );

            break;
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unable to process recipient.';

          this.updateResult(recipient.id, {
            status: 'failed',

            error: message,
          });

          this.addLog(
            'error',

            message,

            recipient.email,
          );

          break;
        }
      }
    } catch (error) {
      this.addLog('error', error instanceof Error ? error.message : 'Campaign preparation failed.');
    } finally {
      this.resultState.update((results) =>
        results.map((result) => {
          if (result.status === 'pending') {
            return {
              ...result,

              status: 'skipped',

              error: 'Campaign stopped before sending.',
            };
          }

          return result;
        }),
      );

      this.campaignState.set(false);

      this.sendingState.set(false);

      const progress = this.progress();

      this.addLog(
        'info',
        `Campaign finished: ${progress.sent} sent, ` +
          `${progress.failed} failed, ` +
          `${progress.unknown} uncertain, ` +
          `${progress.skipped} skipped.`,
      );
    }
  }

  resetCampaign(): void {
    if (this.sendingState()) {
      return;
    }

    this.resultState.set([]);

    this.logState.set([]);

    this.stopRequested.set(false);

    this.campaignState.set(false);
  }
}
