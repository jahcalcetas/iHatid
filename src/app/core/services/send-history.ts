import { Injectable } from '@angular/core';

import { SendHistoryRecord, SendHistoryStatus } from '../models/send-history';

@Injectable({
  providedIn: 'root',
})
export class SendHistory {
  private readonly storagePrefix = 'ihatid_send_history_v1_';

  async createKey(accountEmail: string, draftId: string, recipientEmail: string): Promise<string> {
    const value = JSON.stringify([
      accountEmail.trim().toLowerCase(),

      draftId,

      recipientEmail.trim().toLowerCase(),
    ]);

    const bytes = new TextEncoder().encode(value);

    const digest = await crypto.subtle.digest('SHA-256', bytes);

    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  getRecord(key: string): SendHistoryRecord | null {
    const storedValue = localStorage.getItem(this.storagePrefix + key);

    if (!storedValue) {
      return null;
    }

    return JSON.parse(storedValue) as SendHistoryRecord;
  }

  hasPreviousSend(key: string): boolean {
    return this.getRecord(key) !== null;
  }

  saveRecord(key: string, status: SendHistoryStatus, messageId?: string): void {
    const record: SendHistoryRecord = {
      id: key,

      status,

      timestamp: new Date().toISOString(),

      messageId,
    };

    localStorage.setItem(
      this.storagePrefix + key,

      JSON.stringify(record),
    );
  }

  removeRecord(key: string): void {
    localStorage.removeItem(this.storagePrefix + key);
  }

  async withSendLock<T>(key: string, action: () => Promise<T>): Promise<T> {
    if (!navigator.locks) {
      throw new Error('This browser does not support safe sending locks.');
    }

    return navigator.locks.request(this.storagePrefix + key, action);
  }
}
