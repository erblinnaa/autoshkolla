// @ts-check
import { auth } from '@/auth';
import { sql } from '@/lib/db';

/**
 * Përdoruesi aktual nga databaza. Roli lexohet gjithmonë nga databaza.
 * @returns {Promise<{ id: number, name: string, email: string | null, image: string | null, role: string, is_demo: boolean } | null>}
 */
export async function getCurrentUser() {
  const session = await auth();
  const authId = session?.user?.authId;
  if (!authId) return null;
  const rows = await sql`SELECT id, name, email, image, role, auth_id LIKE 'demo:%' AS is_demo FROM users WHERE auth_id = ${authId}`;
  return rows[0] ?? null;
}

/**
 * @param {{ role?: string } | null | undefined} user
 * @returns {boolean}
 */
export function isInstructor(user) {
  return user?.role === 'instruktor' || user?.role === 'admin';
}
