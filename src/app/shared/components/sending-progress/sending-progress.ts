import { Component, computed, input, output } from '@angular/core';

import { LucideAngularModule, Square } from 'lucide-angular';

import { SendResult, SendingProgress as Progress } from '../../../core/models/send-result';

@Component({
  selector: 'app-sending-progress',

  standalone: true,

  imports: [LucideAngularModule],

  templateUrl: './sending-progress.html',

  styleUrl: './sending-progress.scss',
})
export class SendingProgress {
  readonly progress = input.required<Progress>();

  readonly results = input<SendResult[]>([]);

  readonly stopRequested = output<void>();

  protected readonly stopIcon = Square;

  protected readonly percentage = computed(() => {
    const progress = this.progress();

    if (!progress.total) {
      return 0;
    }

    return Math.round((progress.processed / progress.total) * 100);
  });

  protected readonly pending = computed(() => {
    return this.progress().total - this.progress().processed;
  });

  stop(): void {
    this.stopRequested.emit();
  }
}
