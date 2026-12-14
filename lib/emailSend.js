// @ts-check
// Vetëm në server (jo server action): funksionet këtu NUK mund të thirren nga shfletuesi.
// Kështu askush nuk mund të kërkojë link për një përdorues tjetër apo të dërgojë email te çdo adresë.
import { sql } from '@/lib/db';
import { newInviteToken, hashInviteToken } from '@/lib/invites';
import { tokenExpiry, verifyEmailMessage } from '@/lib/emailTokens';
import { appUrl, sendMail } from '@/lib/mailer';

/**
 * Krijon link të ri të njëpërdorimshëm; linket e mëparshme të të njëjtit lloj anulohen.
 * @param {number} userId
 * @param {'verifiko' | 'rivendos'} purpose
 * @returns {Promise<string>} token-i (në databazë ruhet vetëm hash-i)
 */
export async function issueToken(userId, purpose) {
  const token = newInviteToken();
  await sql`UPDATE email_tokens SET used_at = now() WHERE user_id = ${userId} AND purpose = ${purpose} AND used_at IS NULL`;
  await sql`
    INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at)
    VALUES (${userId}, ${purpose}, ${hashInviteToken(token)}, ${tokenExpiry(purpose).toISOString()})`;
  return token;
}

/**
 * Dërgon email-in e konfirmimit (përdoret pas regjistrimit dhe nga "Dërgo sërish").
 * @param {{ id: number, name: string, email: string }} user
 */
export async function sendVerificationEmail(user) {
  const token = await issueToken(user.id, 'verifiko');
  const msg = verifyEmailMessage(user.name, `${appUrl()}/verifiko/${token}`);
  await sendMail({ to: user.email, ...msg });
}

