import { Injectable } from '@angular/core';

import { Recipient } from '../models/recipient';

@Injectable({
  providedIn: 'root',
})
export class EmailPreviewService {
  private readonly namePlaceholder = /\[NAME\]/g;

  hasNamePlaceholder(content: string): boolean {
    return content.includes('[NAME]');
  }

  getGreetingName(recipient: Recipient, appendOffice: boolean): string {
    const name = recipient.name.trim();

    if (!appendOffice) {
      return name;
    }

    if (/\band office$/i.test(name)) {
      return name;
    }

    return `${name} and Office`;
  }

  personalizeContent(content: string, recipient: Recipient, appendOffice: boolean): string {
    const greetingName = this.getGreetingName(recipient, appendOffice);

    return content.replace(this.namePlaceholder, () => greetingName);
  }
}
