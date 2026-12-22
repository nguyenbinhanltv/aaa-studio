// The Studio's words about language. The project's controls bring their own Vietnamese labels
// (packages/project-api/controls.ts); the Studio no longer translates a project's page.

/** Studio v3 F2 (v2 L8): `lang="en"` for a name that is English as a whole (a move's, "Severing Note (E)"), so a screen
 *  reader says it in English; a Vietnamese name, or one that mixes the two ("Chuỗi Ephemeral 1→4"), keeps the page's. */
export const langOf = (name: string) => (/[A-Za-z]{3}/.test(name) && !/[À-ỹĐđ]/.test(name) ? "en" : undefined);
