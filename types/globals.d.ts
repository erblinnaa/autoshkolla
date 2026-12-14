// Vetëm për kontrollin e tipeve (npm run typecheck): process.env pa paketën @types/node.
declare var process: { env: Record<string, string | undefined> };
