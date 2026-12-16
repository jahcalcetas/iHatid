export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailMessageBody {
  size: number;
  data?: string;
  attachmentId?: string;
}

export interface GmailMessagePart {
  partId?: string;
  mimeType: string;
  filename?: string;

  headers?: GmailHeader[];

  body?: GmailMessageBody;

  parts?: GmailMessagePart[];
}

export interface GmailMessage {
  id: string;
  threadId: string;

  snippet?: string;

  payload?: GmailMessagePart;

  raw?: string;
}

export interface GmailDraft {
  id: string;
  message: GmailMessage;
}

export interface GmailDraftListResponse {
  drafts?: GmailDraft[];
  nextPageToken?: string;
  resultSizeEstimate?: number;
}

export interface GmailAttachment {
  filename: string;
  mimeType: string;
  size: number;
  attachmentId?: string;
}
