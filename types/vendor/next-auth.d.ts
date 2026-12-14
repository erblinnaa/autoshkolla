// Tipet minimale të next-auth v5 që përdor projekti (vetëm për npm run typecheck).
export interface SessionUser { name?: string | null; email?: string | null; image?: string | null; authId?: string }
export interface Session { user?: SessionUser; expires?: string }
export class AuthError extends Error { type: string; cause?: { err?: unknown } }
export class CredentialsSignin extends AuthError { code: string }
export interface NextAuthResult {
  handlers: { GET: (req: Request) => Promise<Response>; POST: (req: Request) => Promise<Response> };
  auth(): Promise<Session | null>;
  signIn(provider?: string, options?: Record<string, unknown> | FormData): Promise<any>;
  signOut(options?: { redirectTo?: string; redirect?: boolean }): Promise<any>;
}
export default function NextAuth(config: Record<string, any>): NextAuthResult;
