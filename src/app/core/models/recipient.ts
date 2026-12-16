export interface Recipient {
  id: string;
  name: string;
  email: string;
}

export type RecipientStatus = 'pending' | 'sending' | 'sent' | 'failed' | 'skipped';

export interface RecipientValidation {
  isValid: boolean;
  errors: string[];
  duplicateEmails: string[];
  validRecipientCount: number;
}

export interface RecipientImportResult {
  recipients: Recipient[];
  invalidRows: string[];
  duplicateEmails: string[];
}
