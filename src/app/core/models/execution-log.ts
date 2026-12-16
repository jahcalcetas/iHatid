export type ExecutionLogStatus = 'info' | 'success' | 'warning' | 'error';

export interface ExecutionLog {
  id: string;
  timestamp: Date;
  status: ExecutionLogStatus;
  message: string;

  recipientEmail?: string;
}
