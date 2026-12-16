import { Injectable } from '@angular/core';

import { SendResult } from '../models/send-result';

@Injectable({
  providedIn: 'root',
})
export class CsvExport {
  exportCampaignResults(results: SendResult[]): void {
    if (results.length === 0) {
      return;
    }

    const headers = ['Recipient Name', 'Email Address', 'Status', 'Message ID', 'Sent At', 'Error'];

    const rows = results.map((result) => [
      result.recipientName,

      result.recipientEmail,

      result.status,

      result.messageId || '',

      result.sentAt || '',

      result.error || '',
    ]);

    const content = [headers, ...rows]
      .map((row) => row.map((value) => this.escapeCsv(value)).join(','))
      .join('\r\n');

    const blob = new Blob(['\uFEFF', content], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download = `ihatid-campaign-${Date.now()}.csv`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  private escapeCsv(value: string): string {
    let safeValue = String(value);

    if (/^\s*[=+\-@\t\r\n]/.test(safeValue)) {
      safeValue = "'" + safeValue;
    }

    return '"' + safeValue.replace(/"/g, '""') + '"';
  }
}
