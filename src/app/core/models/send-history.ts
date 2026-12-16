export type SendHistoryStatus = 'sending' | 'sent' | 'unknown';

export interface SendHistoryRecord {
  id: string;

  status: SendHistoryStatus;

  timestamp: string;

  messageId?: string;
}
