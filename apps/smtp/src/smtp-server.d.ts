declare module "smtp-server" {
  import { EventEmitter } from "events";
  import { Readable } from "stream";

  export interface SMTPServerOptions {
    authOptional?: boolean;
    disabledCommands?: string[];
    size?: number;
    hideSTARTTLS?: boolean;
    onData?: (
      stream: SMTPServerDataStream,
      session: SMTPServerSession,
      callback: (err?: Error | null) => void
    ) => void;
    onRcptTo?: (
      address: { address: string },
      session: SMTPServerSession,
      callback: (err?: Error | null) => void
    ) => void;
  }

  export interface SMTPServerDataStream extends Readable {
    session?: SMTPServerSession;
  }

  export interface SMTPServerSession {
    id?: string;
    remoteAddress?: string;
    remotePort?: number;
    clientHostname?: string;
    envelope?: {
      mailFrom?: { address: string };
      rcptTo?: { address: string }[];
    };
  }

  export class SMTPServer extends EventEmitter {
    constructor(options: SMTPServerOptions);
    listen(port: number, host?: string, callback?: () => void): void;
    close(callback?: (err?: Error | null) => void): void;
  }
}
