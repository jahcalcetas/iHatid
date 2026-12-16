import { Injectable } from '@angular/core';

import { Recipient, RecipientValidation, RecipientImportResult } from '../models/recipient';

@Injectable({
  providedIn: 'root',
})
export class RecipientService {
  createRecipient(name: string = '', email: string = ''): Recipient {
    return {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: this.normalizeEmail(email),
    };
  }

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  isValidEmail(email: string): boolean {
    const emailPattern = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

    return emailPattern.test(this.normalizeEmail(email));
  }

  findDuplicateEmails(recipients: Recipient[]): string[] {
    const seenEmails = new Set<string>();

    const duplicateEmails = new Set<string>();

    for (const recipient of recipients) {
      const email = this.normalizeEmail(recipient.email);

      if (!email) {
        continue;
      }

      if (seenEmails.has(email)) {
        duplicateEmails.add(email);
      }

      seenEmails.add(email);
    }

    return Array.from(duplicateEmails);
  }

  validateRecipients(recipients: Recipient[]): RecipientValidation {
    const errors: string[] = [];

    let validRecipientCount = 0;

    if (recipients.length === 0) {
      errors.push('Please add at least one recipient.');
    }

    recipients.forEach((recipient, index) => {
      const rowNumber = index + 1;

      const hasName = recipient.name.trim().length > 0 && !/[\r\n]/.test(recipient.name);

      const hasValidEmail = this.isValidEmail(recipient.email);

      if (!hasName) {
        errors.push(`Recipient ${rowNumber}: Enter a valid name.`);
      }

      if (!hasValidEmail) {
        errors.push(`Recipient ${rowNumber}: Enter a valid email address.`);
      }

      if (hasName && hasValidEmail) {
        validRecipientCount++;
      }
    });

    const duplicateEmails = this.findDuplicateEmails(recipients);

    if (duplicateEmails.length > 0) {
      errors.push('Please remove duplicate email addresses.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      duplicateEmails,
      validRecipientCount,
    };
  }

  importRecipients(content: string, existingRecipients: Recipient[]): RecipientImportResult {
    const recipients: Recipient[] = [];

    const invalidRows: string[] = [];

    const duplicateEmails: string[] = [];

    const existingEmails = new Set(
      existingRecipients.map((recipient) => {
        return this.normalizeEmail(recipient.email);
      }),
    );

    const rows = content
      .split(/\r?\n/)
      .map((row) => row.trim())
      .filter((row) => row.length > 0);

    for (const row of rows) {
      if (row.toLowerCase() === 'name,email') {
        continue;
      }

      const columns = row.split(',').map((column) => column.trim());

      if (columns.length !== 2) {
        invalidRows.push(row);

        continue;
      }

      const name = columns[0];

      const email = this.normalizeEmail(columns[1]);

      if (!name || !this.isValidEmail(email)) {
        invalidRows.push(row);

        continue;
      }

      if (existingEmails.has(email)) {
        duplicateEmails.push(email);

        continue;
      }

      recipients.push(this.createRecipient(name, email));

      existingEmails.add(email);
    }

    return {
      recipients,
      invalidRows,
      duplicateEmails,
    };
  }
}
