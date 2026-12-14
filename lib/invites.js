// @ts-check
import { randomBytes, createHash } from 'node:crypto';

export const INVITE_DAYS = 7;

/** Token i rastësishëm (256 bit) që shkon vetëm në link; në databazë ruhet hash-i. */
export function newInviteToken() {
  return randomBytes(32).toString('base64url');
}

/**
 * @param {string} token
 * @returns {string}
 */
export function hashInviteToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}
