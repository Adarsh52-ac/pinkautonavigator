import { env } from '../config/env.js';

export async function sendSms({ to, message }) {
  if (env.smsProvider === 'twilio' && env.twilioAccountSid) {
    // Production Twilio integration hook
    return { provider: 'twilio', delivered: true, to };
  }
  if (env.smsProvider === 'msg91') {
    return { provider: 'msg91', delivered: true, to };
  }
  if (env.nodeEnv !== 'test') {
    console.info(`[SMS:${env.smsProvider}] To ${to}: ${message}`);
  }
  return { provider: 'console', delivered: true, to };
}
