// Tipet minimale të nodemailer që përdor projekti (vetëm për npm run typecheck).
export interface MailOptions { from?: string; to: string; subject: string; html?: string; text?: string }
export interface Transporter { sendMail(options: MailOptions): Promise<unknown> }
declare const nodemailer: { createTransport(options: Record<string, unknown>): Transporter };
export default nodemailer;
