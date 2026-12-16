import { Injectable } from '@angular/core';

import { PreparedEmail } from '../models/send-result';

@Injectable({
  providedIn: 'root',
})
export class MimeBuilder {
  private readonly CRLF = '\r\n';

  buildEmail(email: PreparedEmail, recipientEmail: string): string {
    this.validateEmail(recipientEmail);

    const mixedBoundary = `mixed_${crypto.randomUUID()}`;

    const alternativeBoundary = `alternative_${crypto.randomUUID()}`;

    const lines: string[] = [
      `To: ${recipientEmail.trim()}`,

      `Subject: ${this.encodeHeader(email.subject)}`,

      'MIME-Version: 1.0',

      `Content-Type: multipart/mixed; boundary="${mixedBoundary}"`,

      '',

      `--${mixedBoundary}`,

      `Content-Type: multipart/alternative; boundary="${alternativeBoundary}"`,

      '',
    ];

    lines.push(
      `--${alternativeBoundary}`,

      'Content-Type: text/plain; charset=UTF-8',

      'Content-Transfer-Encoding: base64',

      '',

      this.wrapBase64(this.encodeUtf8(email.plainBody)),

      '',
    );

    if (email.htmlBody) {
      lines.push(
        `--${alternativeBoundary}`,

        'Content-Type: text/html; charset=UTF-8',

        'Content-Transfer-Encoding: base64',

        '',

        this.wrapBase64(this.encodeUtf8(email.htmlBody)),

        '',
      );
    }

    lines.push(`--${alternativeBoundary}--`, '');

    for (const attachment of email.attachments) {
      const encodedFilename = encodeURIComponent(attachment.filename).replace(
        /['()*]/g,
        (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase(),
      );

      const mimeType = this.safeMimeType(attachment.mimeType);

      lines.push(
        `--${mixedBoundary}`,

        `Content-Type: ${mimeType}`,

        `Content-Disposition: attachment; filename*=UTF-8''${encodedFilename}`,

        'Content-Transfer-Encoding: base64',

        '',

        this.wrapBase64(this.toStandardBase64(attachment.data)),

        '',
      );
    }

    lines.push(`--${mixedBoundary}--`, '');

    const rawMessage = lines.join(this.CRLF);

    return this.toBase64Url(this.encodeUtf8(rawMessage));
  }

  private validateEmail(email: string): void {
    const pattern = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

    if (/[\r\n]/.test(email) || !pattern.test(email.trim())) {
      throw new Error('Invalid recipient email address.');
    }
  }

  private encodeHeader(value: string): string {
    if (/[\r\n]/.test(value)) {
      throw new Error('Invalid email header.');
    }

    const chunks: string[] = [];

    let chunk = '';

    const encoder = new TextEncoder();

    for (const character of value) {
      const candidate = chunk + character;

      if (encoder.encode(candidate).length > 42) {
        chunks.push(chunk);

        chunk = character;
      } else {
        chunk = candidate;
      }
    }

    if (chunk) {
      chunks.push(chunk);
    }

    return chunks
      .map((item) => {
        return '=?UTF-8?B?' + this.encodeUtf8(item) + '?=';
      })
      .join('\r\n ');
  }

  private encodeUtf8(value: string): string {
    const bytes = new TextEncoder().encode(value);

    const chunks: string[] = [];

    const chunkSize = 8192;

    for (let index = 0; index < bytes.length; index += chunkSize) {
      chunks.push(String.fromCharCode(...bytes.subarray(index, index + chunkSize)));
    }

    return btoa(chunks.join(''));
  }

  private toStandardBase64(value: string): string {
    const converted = value.replace(/-/g, '+').replace(/_/g, '/');

    return converted.padEnd(Math.ceil(converted.length / 4) * 4, '=');
  }

  private toBase64Url(value: string): string {
    return value.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  private wrapBase64(value: string): string {
    return (value.match(/.{1,76}/g) ?? []).join(this.CRLF);
  }

  private safeMimeType(value: string): string {
    const pattern = /^[a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+$/;

    return pattern.test(value) ? value : 'application/octet-stream';
  }
}
