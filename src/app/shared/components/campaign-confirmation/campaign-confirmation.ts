import { Component, inject, signal } from '@angular/core';

import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { LucideAngularModule, ShieldCheck } from 'lucide-angular';

export interface CampaignConfirmationData {
  subject: string;
  recipientCount: number;
  attachmentCount: number;
}

@Component({
  selector: 'app-campaign-confirmation',

  standalone: true,

  imports: [MatDialogModule, LucideAngularModule],

  templateUrl: './campaign-confirmation.html',

  styleUrl: './campaign-confirmation.scss',
})
export class CampaignConfirmation {
  private readonly dialogRef = inject<MatDialogRef<CampaignConfirmation, boolean>>(MatDialogRef);

  protected readonly data = inject<CampaignConfirmationData>(MAT_DIALOG_DATA);

  protected readonly reviewedContent = signal(false);

  protected readonly reviewedRecipients = signal(false);

  protected readonly shieldIcon = ShieldCheck;

  cancel(): void {
    this.dialogRef.close(false);
  }

  confirm(): void {
    if (!this.reviewedContent() || !this.reviewedRecipients()) {
      return;
    }

    this.dialogRef.close(true);
  }
}
