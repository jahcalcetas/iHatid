import { Component, computed, effect, inject, signal, HostListener } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { MatDialog } from '@angular/material/dialog';

import {
  LucideAngularModule,
  Mail,
  Search,
  Link,
  Unlink,
  FileText,
  Paperclip,
  CheckCircle,
  AlertCircle,
} from 'lucide-angular';

import { GmailAuth } from '../../core/services/gmail-auth';
import { Gmail } from '../../core/services/gmail';

import { GmailDraft } from '../../core/models/gmail-draft';
import { Recipient } from '../../core/models/recipient';
import { SendResult } from '../../core/models/send-result';

import { RecipientService } from '../../core/services/recipient';

import { EmailPreviewService } from '../../core/services/email-preview';

import { RecipientTable } from '../../shared/components/recipient-table/recipient-table';

import { EmailPreview } from '../../shared/components/email-preview/email-preview';

import {
  CampaignConfirmation,
  CampaignConfirmationData,
} from '../../shared/components/campaign-confirmation/campaign-confirmation';
import { EmailSender } from '../../core/services/email-sender';
import { SendingProgress } from '../../shared/components/sending-progress/sending-progress';

import { ExecutionLog } from '../../shared/components/execution-log/execution-log';
import { CsvExport } from '../../core/services/csv-export';

@Component({
  selector: 'app-personalized-sender',

  standalone: true,

  imports: [
    FormsModule,
    LucideAngularModule,
    RecipientTable,
    EmailPreview,
    SendingProgress,
    ExecutionLog,
  ],

  templateUrl: './personalized-sender.html',

  styleUrl: './personalized-sender.scss',
})
export class PersonalizedSender {
  private readonly gmailAuth = inject(GmailAuth);

  private readonly gmailService = inject(Gmail);

  private readonly recipientService = inject(RecipientService);

  private readonly previewService = inject(EmailPreviewService);

  private readonly dialog = inject(MatDialog);

  private readonly emailSender = inject(EmailSender);

  private readonly csvExport = inject(CsvExport);

  protected readonly isConnected = this.gmailAuth.isConnected;

  protected readonly isConnecting = this.gmailAuth.isConnecting;

  protected readonly gmailProfile = this.gmailAuth.profile;

  protected readonly connectionError = this.gmailAuth.errorMessage;

  protected draftSubject = '';

  protected readonly isSearching = signal(false);

  protected readonly selectedDraft = signal<GmailDraft | null>(null);

  protected readonly searchError = signal('');

  protected readonly recipients = signal<Recipient[]>([]);

  protected readonly draftBody = signal('');

  protected readonly appendOffice = signal(true);

  protected readonly campaignMessage = signal('');

  protected readonly testEmail = signal('');

  protected readonly isSendingTest = this.emailSender.isSending;

  protected readonly testResult = signal<SendResult | null>(null);

  protected readonly isCampaignSending = this.emailSender.isCampaignSending;

  protected readonly campaignProgress = this.emailSender.progress;

  protected readonly campaignResults = this.emailSender.campaignResults;

  protected readonly executionLogs = this.emailSender.executionLogs;

  protected readonly campaignError = signal('');

  protected readonly isConfirmationOpen = signal(false);

  protected readonly recipientValidation = computed(() => {
    return this.recipientService.validateRecipients(this.recipients());
  });

  protected readonly canReviewCampaign = computed(() => {
    return (
      this.isConnected() &&
      this.selectedDraft() !== null &&
      !this.isSearching() &&
      this.recipientValidation().isValid &&
      this.previewService.hasNamePlaceholder(this.draftBody())
    );
  });

  protected readonly canSendCampaign = computed(() => {
    return (
      this.canReviewCampaign() &&
      !this.isSendingTest() &&
      !this.isCampaignSending() &&
      !this.isConfirmationOpen() &&
      this.recipients().length <= 5 &&
      this.campaignResults().length === 0
    );
  });

  protected readonly mailIcon = Mail;

  protected readonly searchIcon = Search;

  protected readonly connectIcon = Link;

  protected readonly disconnectIcon = Unlink;

  protected readonly fileIcon = FileText;

  protected readonly attachmentIcon = Paperclip;

  protected readonly successIcon = CheckCircle;

  protected readonly errorIcon = AlertCircle;

  protected readonly attachments = computed(() => {
    if (!this.isConnected()) {
      return [];
    }

    return this.gmailService.getAttachments(this.selectedDraft()?.message.payload);
  });

  protected readonly selectedSubject = computed(() => {
    return this.gmailService.getHeader(this.selectedDraft()?.message.payload, 'Subject');
  });

  async connectGmail(): Promise<void> {
    this.selectedDraft.set(null);
    this.searchError.set('');

    await this.gmailAuth.connect();
  }

  disconnectGmail(): void {
    this.gmailAuth.disconnect();

    this.clearSelectedDraft();

    this.recipients.set([]);

    this.draftSubject = '';
  }

  async findDraft(): Promise<void> {
    const subject = this.draftSubject.trim();

    if (!subject || !this.isConnected() || this.isSearching()) {
      return;
    }

    this.isSearching.set(true);

    this.searchError.set('');
    this.selectedDraft.set(null);
    this.draftBody.set('');
    this.campaignMessage.set('');

    try {
      const drafts = await this.gmailService.findDraftBySubject(subject);

      if (drafts.length === 0) {
        throw new Error('No draft found with this exact subject.');
      }

      if (drafts.length > 1) {
        throw new Error('Multiple drafts have this subject. ' + 'Please use a unique subject.');
      }

      const draft = drafts[0];

      const body = await this.gmailService.getPlainTextBody(draft);

      if (!this.isConnected()) {
        return;
      }

      this.draftBody.set(body);

      this.selectedDraft.set(draft);
    } catch (error) {
      this.searchError.set(
        error instanceof Error ? error.message : 'Unable to retrieve your Gmail draft.',
      );
    } finally {
      this.isSearching.set(false);
    }
  }

  clearSelectedDraft(): void {
    this.selectedDraft.set(null);
    this.draftBody.set('');
    this.searchError.set('');
    this.campaignMessage.set('');
    this.testResult.set(null);
  }

  updateRecipients(recipients: Recipient[]): void {
    this.recipients.set(recipients);

    this.campaignMessage.set('');
  }

  updateAppendOffice(appendOffice: boolean): void {
    this.appendOffice.set(appendOffice);

    this.campaignMessage.set('');
  }

  async sendTestEmail(): Promise<void> {
    const draft = this.selectedDraft();

    const recipient = this.recipients()[0];

    if (!draft || !recipient || !this.canReviewCampaign() || this.isSendingTest()) {
      return;
    }

    this.testResult.set(null);

    const confirmed = window.confirm(
      'Send one actual test email to your own ' + 'connected Gmail account?',
    );

    if (!confirmed) {
      return;
    }

    try {
      const result = await this.emailSender.sendTestEmail(draft, recipient, this.appendOffice());

      this.testResult.set(result);
    } catch (error) {
      this.searchError.set(error instanceof Error ? error.message : 'Test email failed.');
    }
  }

  reviewCampaign(): void {
    if (!this.canSendCampaign()) {
      return;
    }

    const draft = this.selectedDraft();

    if (!draft) {
      return;
    }

    const recipients = this.recipients().map((recipient) => ({
      ...recipient,
    }));

    const appendOffice = this.appendOffice();

    const connectedAccount = this.gmailProfile()?.emailAddress;

    const confirmationData: CampaignConfirmationData = {
      subject: this.selectedSubject(),

      recipientCount: recipients.length,

      attachmentCount: this.attachments().length,
    };

    this.isConfirmationOpen.set(true);

    const dialogRef = this.dialog.open(CampaignConfirmation, {
      width: '480px',

      maxWidth: '95vw',

      data: confirmationData,
    });

    dialogRef.afterClosed().subscribe(async (confirmed: boolean | undefined) => {
      this.isConfirmationOpen.set(false);

      if (!confirmed || !this.canSendCampaign()) {
        return;
      }

      this.campaignError.set('');

      try {
        const latestDraft = await this.gmailService.getDraft(draft.id);

        if (latestDraft.message.id !== draft.message.id) {
          this.clearSelectedDraft();

          this.campaignError.set(
            'Your Gmail draft has changed. ' + 'Please retrieve and review it again.',
          );

          return;
        }

        if (
          this.gmailProfile()?.emailAddress !== connectedAccount ||
          this.selectedDraft() !== draft ||
          this.appendOffice() !== appendOffice ||
          JSON.stringify(this.recipients()) !== JSON.stringify(recipients)
        ) {
          this.campaignError.set('Campaign details changed. Please review again.');

          return;
        }

        await this.emailSender.sendCampaign(draft, recipients, appendOffice);
      } catch (error) {
        this.campaignError.set(
          error instanceof Error ? error.message : 'Unable to start campaign.',
        );
      }
    });
  }

  stopCampaign(): void {
    this.emailSender.stopCampaign();
  }

  startNewCampaign(): void {
    if (this.isSendingTest() || this.isCampaignSending() || this.isConfirmationOpen()) {
      return;
    }

    const confirmed = window.confirm(
      'Start a new campaign? ' +
        'The current campaign results will be cleared. ' +
        'Export your results first if needed.',
    );

    if (!confirmed) {
      return;
    }

    this.emailSender.resetCampaign();

    this.clearSelectedDraft();

    this.recipients.set([]);

    this.draftSubject = '';

    this.appendOffice.set(true);

    this.campaignError.set('');

    this.campaignMessage.set('');

    this.testResult.set(null);

    window.scrollTo({
      top: 0,

      behavior: 'smooth',
    });
  }

  exportCampaignResults(): void {
    if (this.isCampaignSending() || this.campaignResults().length === 0) {
      return;
    }

    this.csvExport.exportCampaignResults(this.campaignResults());
  }

  @HostListener('window:beforeunload', ['$event'])
  handleBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.isCampaignSending() || this.isSendingTest()) {
      event.preventDefault();

      event.returnValue = '';
    }
  }
}
