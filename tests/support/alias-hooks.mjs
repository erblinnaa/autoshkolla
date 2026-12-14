// Testet importojnë kodin e aplikacionit drejtpërdrejt. Këtu "@/..." (alias i Next.js te jsconfig.json)
// kthehet në skedarin përkatës, që node:test të ngarkojë API-të pa Next.js.
const ROOT = new URL('../../', import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const rel = specifier.slice(2);
    const url = new URL(/\.[cm]?js$/.test(rel) ? rel : `${rel}.js`, ROOT).href;
    return nextResolve(url, context);
  }
  return nextResolve(specifier, context);
}
