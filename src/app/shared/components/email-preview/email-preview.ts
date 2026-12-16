import { Component, computed, inject, input, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';

import { LucideAngularModule, Eye, Paperclip, AlertCircle } from 'lucide-angular';

import { Recipient } from '../../../core/models/recipient';

import { GmailAttachment } from '../../../core/models/gmail-draft';

import { EmailPreviewService } from '../../../core/services/email-preview';

@Component({
  selector: 'app-email-preview',

  standalone: true,

  imports: [FormsModule, LucideAngularModule],

  templateUrl: './email-preview.html',

  styleUrl: './email-preview.scss',
})
export class EmailPreview {
  private readonly previewService = inject(EmailPreviewService);

  readonly subject = input('');

  readonly body = input('');

  readonly recipients = input<Recipient[]>([]);

  readonly attachments = input<GmailAttachment[]>([]);

  readonly appendOffice = input(true);

  protected readonly selectedRecipientId = signal('');

  protected readonly previewIcon = Eye;

  protected readonly attachmentIcon = Paperclip;

  protected readonly warningIcon = AlertCircle;

  protected readonly selectedRecipient = computed(() => {
    const recipients = this.recipients();

    return (
      recipients.find((recipient) => {
        return recipient.id === this.selectedRecipientId();
      }) ??
      recipients[0] ??
      null
    );
  });

  protected readonly personalizedBody = computed(() => {
    const recipient = this.selectedRecipient();

    if (!recipient) {
      return this.body();
    }

    return this.previewService.personalizeContent(this.body(), recipient, this.appendOffice());
  });

  protected readonly hasPlaceholder = computed(() => {
    return this.previewService.hasNamePlaceholder(this.body());
  });

  selectRecipient(recipientId: string): void {
    this.selectedRecipientId.set(recipientId);
  }
}
