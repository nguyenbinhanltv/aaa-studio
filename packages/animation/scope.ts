/** How far a file may go, the strictest first, by the names of apps/api/rights.ts. */
export const SCOPES = ["private", "local-test", "redistributable"] as const;
export type Scope = (typeof SCOPES)[number];
