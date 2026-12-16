import { Component, computed, inject, input, output, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';

import {
  LucideAngularModule,
  Plus,
  Trash2,
  Users,
  ClipboardPaste,
  AlertCircle,
} from 'lucide-angular';

import { Recipient } from '../../../core/models/recipient';

import { RecipientService } from '../../../core/services/recipient';

@Component({
  selector: 'app-recipient-table',

  standalone: true,

  imports: [FormsModule, LucideAngularModule],

  templateUrl: './recipient-table.html',

  styleUrl: './recipient-table.scss',
})
export class RecipientTable {
  private readonly recipientService = inject(RecipientService);

  readonly recipients = input<Recipient[]>([]);

  readonly disabled = input(false);

  readonly recipientsChange = output<Recipient[]>();

  protected readonly importOpen = signal(false);

  protected readonly importMessage = signal('');

  protected importContent = '';

  protected readonly addIcon = Plus;

  protected readonly deleteIcon = Trash2;

  protected readonly usersIcon = Users;

  protected readonly importIcon = ClipboardPaste;

  protected readonly errorIcon = AlertCircle;

  protected readonly validation = computed(() => {
    return this.recipientService.validateRecipients(this.recipients());
  });

  addRecipient(): void {
    const recipient = this.recipientService.createRecipient();

    this.recipientsChange.emit([...this.recipients(), recipient]);
  }

  updateRecipient(recipientId: string, field: 'name' | 'email', value: string): void {
    const updatedRecipients = this.recipients().map((recipient) => {
      if (recipient.id !== recipientId) {
        return recipient;
      }

      return {
        ...recipient,
        [field]: value,
      };
    });

    this.recipientsChange.emit(updatedRecipients);
  }

  removeRecipient(recipientId: string): void {
    const updatedRecipients = this.recipients().filter((recipient) => {
      return recipient.id !== recipientId;
    });

    this.recipientsChange.emit(updatedRecipients);
  }

  isDuplicate(email: string): boolean {
    const normalizedEmail = this.recipientService.normalizeEmail(email);

    return this.validation().duplicateEmails.includes(normalizedEmail);
  }

  toggleImport(): void {
    this.importOpen.update((isOpen) => {
      return !isOpen;
    });

    this.importMessage.set('');
  }

  importRecipients(): void {
    const result = this.recipientService.importRecipients(this.importContent, this.recipients());

    this.recipientsChange.emit([...this.recipients(), ...result.recipients]);

    this.importMessage.set(
      `${result.recipients.length} added, ` +
        `${result.duplicateEmails.length} duplicates skipped, ` +
        `${result.invalidRows.length} invalid rows.`,
    );

    this.importContent = result.invalidRows.join('\n');
  }
}
