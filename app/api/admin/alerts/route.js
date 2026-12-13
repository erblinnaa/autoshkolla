import { sql } from '@/lib/db';
import { getCurrentUser } from '@/lib/user';

export const dynamic = 'force-dynamic';

// GET /api/admin/alerts – njoftimet live të administratorit (përdoruesit e rinj,
// kandidatët pa instruktor). Vetëm admini; pa email, vetëm sa duhet për njoftimin.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: 'Duhet të hysh në llogari.' }, { status: 401 });
  if (user.role !== 'admin') return Response.json({ error: 'Vetëm administratori.' }, { status: 403 });

  const rows = await sql`
    SELECT id, name, role, created_at, primary_instructor_id
    FROM users
    WHERE role IN ('kandidat', 'instruktor')
    ORDER BY created_at DESC
    LIMIT 300
  `;
  return Response.json(rows, { headers: { 'Cache-Control': 'no-store' } });
}
