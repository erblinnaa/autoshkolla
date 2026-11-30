import { auth } from '@/auth';
import { sql } from '@/lib/db';

/** Përdoruesi aktual nga databaza. Roli lexohet gjithmonë nga databaza. */
export async function getCurrentUser() {
  const session = await auth();
  const authId = session?.user?.authId;
  if (!authId) return null;
  const rows = await sql`SELECT id, name, email, image, role, auth_id LIKE 'demo:%' AS is_demo FROM users WHERE auth_id = ${authId}`;
  return rows[0] ?? null;
}

export function isInstructor(user) {
  return user?.role === 'instruktor' || user?.role === 'admin';
}
