import { Component, input } from '@angular/core';

import { DatePipe } from '@angular/common';

import { LucideAngularModule, Terminal } from 'lucide-angular';

import { ExecutionLog as LogEntry } from '../../../core/models/execution-log';

@Component({
  selector: 'app-execution-log',

  standalone: true,

  imports: [DatePipe, LucideAngularModule],

  templateUrl: './execution-log.html',

  styleUrl: './execution-log.scss',
})
export class ExecutionLog {
  readonly logs = input<LogEntry[]>([]);

  protected readonly terminalIcon = Terminal;
}
