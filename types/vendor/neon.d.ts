// Tipet minimale të @neondatabase/serverless që përdor projekti (vetëm për npm run typecheck).
// Rreshtat nga databaza varen nga kolonat e query-t; tipi i tyre përshkruhet te funksioni që i kthen (JSDoc).
export type Row = any;
export interface SqlTag {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<Row[]>;
  transaction(queries: Promise<Row[]>[]): Promise<Row[][]>;
}
export function neon(connectionString: string): SqlTag;
