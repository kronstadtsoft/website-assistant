export interface Message {
  subject: string;
  /** It ends with the address of the page where somebody can do something about it. */
  text: string;
}

/** The ways to reach people outside the panel. Each throws when it could not pass the message on. The name of the error is shown. */
export interface Notifiers {
  /** Null when this installation cannot send e-mails. */
  email: ((to: string, message: Message) => Promise<void>) | null;
  /** Null when no address is set. */
  webhook: ((message: Message) => Promise<void>) | null;
}
