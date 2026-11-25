import { env } from '../env';

// ---------------- OTP ----------------
export interface OtpProvider {
  send(channel: 'phone' | 'email', target: string, code: string): Promise<void>;
}

/** Prints the OTP to the API log. Keeps the last code per target in memory for tests. */
class ConsoleOtpProvider implements OtpProvider {
  readonly lastCodes = new Map<string, string>();
  async send(channel: 'phone' | 'email', target: string, code: string) {
    this.lastCodes.set(target, code);
    if (env.NODE_ENV !== 'test') console.log(`[OTP:console] ${channel} ${target} -> ${code} (valid 5 min)`);
  }
}

export const consoleOtp = new ConsoleOtpProvider();

export function getOtpProvider(): OtpProvider {
  switch (env.OTP_PROVIDER) {
    case 'console':
      return consoleOtp;
  }
}

// ---------------- WhatsApp ----------------
export interface WhatsAppMessage {
  to: string;
  template: string;
  params: Record<string, string>;
}

export interface WhatsAppProvider {
  send(msg: WhatsAppMessage): Promise<void>;
}

class MockWhatsAppProvider implements WhatsAppProvider {
  readonly sent: WhatsAppMessage[] = [];
  async send(msg: WhatsAppMessage) {
    this.sent.push(msg);
    if (env.NODE_ENV !== 'test') console.log(`[WhatsApp:mock] ${msg.template} -> ${msg.to}`, msg.params);
  }
}

export const mockWhatsApp = new MockWhatsAppProvider();

export function getWhatsAppProvider(): WhatsAppProvider {
  switch (env.WHATSAPP_PROVIDER) {
    case 'mock':
      return mockWhatsApp;
  }
}

/** Only messages users who opted in. Returns whether a message was sent. */
export async function notifyWhatsApp(
  user: { phone: string | null; whatsappConsent: boolean },
  template: string,
  params: Record<string, string>,
): Promise<boolean> {
  if (!user.whatsappConsent || !user.phone) return false;
  try {
    await getWhatsAppProvider().send({ to: user.phone, template, params });
    return true;
  } catch (e) {
    console.error('[WhatsApp] send failed', (e as Error).message);
    return false;
  }
}
