export interface SendResult {
  recipientId: string;

  recipientName: string;

  recipientEmail: string;

  status: 'pending' | 'sending' | 'sent' | 'failed' | 'skipped' | 'unknown';

  messageId?: string;

  error?: string;

  sentAt?: string;
}

export interface SendingProgress {
  total: number;

  processed: number;

  sent: number;

  failed: number;

  skipped: number;

  unknown: number;

  isSending: boolean;

  isCancelled: boolean;
}

export interface GmailSendResponse {
  id: string;

  threadId: string;

  labelIds?: string[];
}

export interface EmailAttachmentData {
  filename: string;

  mimeType: string;

  data: string;
}

export interface PreparedEmail {
  subject: string;

  plainBody: string;

  htmlBody: string;

  attachments: EmailAttachmentData[];
}
