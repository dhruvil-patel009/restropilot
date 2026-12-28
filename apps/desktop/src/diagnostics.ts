import fs from 'node:fs';
import path from 'node:path';
import { sanitizeLogMessage } from './security';

const MAX_LOG_BYTES = 1024 * 1024; // 1 MB rotation

export class DesktopDiagnosticsLogger {
  private readonly logFilePath: string;

  constructor(userDataDir: string) {
    const logsDir = path.join(userDataDir, 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    this.logFilePath = path.join(logsDir, 'restropilot-desktop.log');
  }

  log(level: 'INFO' | 'WARN' | 'ERROR', source: string, message: string): void {
    try {
      if (fs.existsSync(this.logFilePath) && fs.statSync(this.logFilePath).size > MAX_LOG_BYTES) {
        const rotated = `${this.logFilePath}.1`;
        if (fs.existsSync(rotated)) fs.unlinkSync(rotated);
        fs.renameSync(this.logFilePath, rotated);
      }
      const line = `${new Date().toISOString()} [${level}] [${source}] ${sanitizeLogMessage(message)}\n`;
      fs.appendFileSync(this.logFilePath, line, 'utf8');
    } catch {
      // Never crash main process on logging failure
    }
  }

  readRecentLines(maxLines = 150): string[] {
    try {
      if (!fs.existsSync(this.logFilePath)) return [];
      const lines = fs.readFileSync(this.logFilePath, 'utf8').trim().split('\n');
      return lines.slice(-maxLines);
    } catch {
      return [];
    }
  }
}
