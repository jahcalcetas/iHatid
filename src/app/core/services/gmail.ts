import { inject, Injectable } from '@angular/core';

import { environment } from '../../../environments/environment';

import {
  GmailDraft,
  GmailDraftListResponse,
  GmailMessagePart,
  GmailAttachment,
} from '../models/gmail-draft';
import { GmailSendResponse, PreparedEmail, EmailAttachmentData } from '../models/send-result';

import { GmailAuth } from './gmail-auth';

@Injectable({
  providedIn: 'root',
})
export class Gmail {
  private readonly gmailAuth = inject(GmailAuth);

  private readonly apiUrl = environment.google.gmailApiUrl;

  private async request<T>(endpoint: string): Promise<T> {
    const token = this.gmailAuth.getAccessToken();

    const response = await fetch(`${this.apiUrl}${endpoint}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status === 401) {
      this.gmailAuth.clearSession();

      throw new Error('Your Gmail session has expired. Please reconnect.');
    }

    if (response.status === 429) {
      throw new Error('Google has temporarily limited Gmail requests. Please try again later.');
    }

    if (!response.ok) {
      throw new Error(`Gmail API request failed (${response.status}).`);
    }

    return response.json() as Promise<T>;
  }

  async getDraft(draftId: string): Promise<GmailDraft> {
    return this.request<GmailDraft>(`/users/me/drafts/${encodeURIComponent(draftId)}?format=full`);
  }

  async findDraftBySubject(subject: string): Promise<GmailDraft[]> {
    const expectedSubject = subject.trim();

    if (!expectedSubject) {
      return [];
    }

    const matches: GmailDraft[] = [];

    let pageToken: string | undefined;

    do {
      const params = new URLSearchParams({
        maxResults: '100',
      });

      if (pageToken) {
        params.set('pageToken', pageToken);
      }

      const response = await this.request<GmailDraftListResponse>(
        `/users/me/drafts?${params.toString()}`,
      );

      for (const draft of response.drafts ?? []) {
        const fullDraft = await this.getDraft(draft.id);

        const draftSubject = this.getHeader(fullDraft.message.payload, 'Subject');

        if (draftSubject.trim() === expectedSubject) {
          matches.push(fullDraft);
        }
      }

      pageToken = response.nextPageToken;
    } while (pageToken);

    return matches;
  }

  getHeader(payload: GmailMessagePart | undefined, headerName: string): string {
    const header = payload?.headers?.find(
      (item) => item.name.toLowerCase() === headerName.toLowerCase(),
    );

    return header?.value ?? '';
  }

  getAttachments(payload: GmailMessagePart | undefined): GmailAttachment[] {
    if (!payload) {
      return [];
    }

    const attachments: GmailAttachment[] = [];

    this.collectAttachments(payload, attachments);

    return attachments;
  }

  private collectAttachments(part: GmailMessagePart, attachments: GmailAttachment[]): void {
    if (part.filename) {
      attachments.push({
        filename: part.filename,

        mimeType: part.mimeType,

        size: part.body?.size ?? 0,

        attachmentId: part.body?.attachmentId,
      });
    }

    for (const child of part.parts ?? []) {
      this.collectAttachments(child, attachments);
    }
  }

  async getPlainTextBody(draft: GmailDraft): Promise<string> {
    const textPart = this.findMessagePart(draft.message.payload, 'text/plain');

    if (textPart) {
      return this.readMessagePart(draft.message.id, textPart);
    }

    const htmlPart = this.findMessagePart(draft.message.payload, 'text/html');

    if (htmlPart) {
      const html = await this.readMessagePart(draft.message.id, htmlPart);

      return this.convertHtmlToText(html);
    }

    return '';
  }

  private findMessagePart(
    part: GmailMessagePart | undefined,
    mimeType: string,
  ): GmailMessagePart | undefined {
    if (!part) {
      return undefined;
    }

    if (part.mimeType === mimeType && !part.filename) {
      return part;
    }

    for (const child of part.parts ?? []) {
      const matchingPart = this.findMessagePart(child, mimeType);

      if (matchingPart) {
        return matchingPart;
      }
    }

    return undefined;
  }

  private async readMessagePart(messageId: string, part: GmailMessagePart): Promise<string> {
    if (part.body?.data) {
      return this.decodeBase64Url(part.body.data);
    }

    if (part.body?.attachmentId) {
      const attachment = await this.request<{
        data: string;
        size: number;
      }>(
        `/users/me/messages/${encodeURIComponent(messageId)}` +
          `/attachments/${encodeURIComponent(part.body.attachmentId)}`,
      );

      return this.decodeBase64Url(attachment.data);
    }

    return '';
  }

  private decodeBase64Url(encoded: string): string {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');

    const paddedBase64 = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');

    const binary = atob(paddedBase64);

    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));

    return new TextDecoder('utf-8').decode(bytes);
  }

  private convertHtmlToText(html: string): string {
    const template = document.createElement('template');

    template.innerHTML = html;

    template.content.querySelectorAll('script, style').forEach((element) => {
      element.remove();
    });

    template.content.querySelectorAll('br').forEach((element) => {
      element.replaceWith('\n');
    });

    template.content.querySelectorAll('div, p, li').forEach((element) => {
      element.append('\n');
    });

    return template.content.textContent?.trim() ?? '';
  }

  async getHtmlBody(draft: GmailDraft): Promise<string> {
    const htmlPart = this.findMessagePart(draft.message.payload, 'text/html');

    if (!htmlPart) {
      return '';
    }

    return this.readMessagePart(draft.message.id, htmlPart);
  }

  async getAttachmentData(messageId: string, attachmentId: string): Promise<string> {
    const response = await this.request<{
      data: string;
      size: number;
    }>(
      `/users/me/messages/${encodeURIComponent(messageId)}` +
        `/attachments/${encodeURIComponent(attachmentId)}`,
    );

    return response.data;
  }

  async downloadDraftAttachments(draft: GmailDraft): Promise<EmailAttachmentData[]> {
    const attachments: EmailAttachmentData[] = [];

    const collectAttachments = async (part: GmailMessagePart | undefined): Promise<void> => {
      if (!part) {
        return;
      }

      if (part.filename) {
        let data = part.body?.data;

        if (part.body?.attachmentId) {
          data = await this.getAttachmentData(draft.message.id, part.body.attachmentId);
        }

        if (data === undefined) {
          throw new Error(`Unable to retrieve attachment: ${part.filename}`);
        }

        attachments.push({
          filename: part.filename,

          mimeType: part.mimeType || 'application/octet-stream',

          data,
        });

        return;
      }

      for (const child of part.parts ?? []) {
        await collectAttachments(child);
      }
    };

    await collectAttachments(draft.message.payload);

    return attachments;
  }

  async prepareEmail(draft: GmailDraft): Promise<PreparedEmail> {
    const subject = this.getHeader(draft.message.payload, 'Subject');

    const plainBody = await this.getPlainTextBody(draft);

    const htmlBody = await this.getHtmlBody(draft);

    const attachments = await this.downloadDraftAttachments(draft);

    if (!subject) {
      throw new Error('The Gmail draft has no subject.');
    }

    if (!plainBody && !htmlBody) {
      throw new Error('The Gmail draft has no email content.');
    }

    return {
      subject,
      plainBody,
      htmlBody,
      attachments,
    };
  }

  async sendRawEmail(raw: string): Promise<GmailSendResponse> {
    const accessToken = this.gmailAuth.getAccessToken();

    if (!accessToken) {
      throw new GmailSendError('Please reconnect your Gmail account.', 401, false);
    }

    let response: Response;

    try {
      response = await fetch(`${this.apiUrl}/users/me/messages/send`, {
        method: 'POST',

        headers: {
          Authorization: `Bearer ${accessToken}`,

          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          raw,
        }),
      });
    } catch {
      throw new GmailSendError(
        'Network connection interrupted. ' + 'Check Gmail Sent before trying again.',
        0,
        true,
      );
    }

    if (response.status === 401) {
      this.gmailAuth.clearSession();

      throw new GmailSendError('Gmail authorization has expired.', 401, false);
    }

    if (response.status === 403) {
      throw new GmailSendError(
        'Gmail rejected the request. ' + 'Check permissions and account limits.',
        403,
        false,
      );
    }

    if (response.status === 429) {
      throw new GmailSendError('Gmail request or sending limit reached.', 429, false);
    }

    if (!response.ok) {
      throw new GmailSendError(
        `Gmail sending failed (${response.status}).`,

        response.status,

        ![400, 404, 413].includes(response.status),
      );
    }

    try {
      return (await response.json()) as GmailSendResponse;
    } catch {
      throw new GmailSendError('Gmail response could not be verified.', response.status, true);
    }
  }
}

export class GmailSendError extends Error {
  constructor(
    message: string,

    public readonly status: number,

    public readonly uncertain: boolean,
  ) {
    super(message);

    this.name = 'GmailSendError';
  }
}
