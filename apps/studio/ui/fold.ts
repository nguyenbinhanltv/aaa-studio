// A fold (`details`) that the user opens comes into sight: one at the foot of a panel opened under the edge, and the press
// seemed to do nothing. One taller than its panel stands with its title at the top. For every fold of the page: the shell
// and the dialogs import this file.
addEventListener("click", (e) => {
  const fold = e.target instanceof Element && e.target.closest("summary")?.parentElement;
  if (!(fold instanceof HTMLDetailsElement) || fold.open || e.defaultPrevented) return;
  fold.addEventListener("toggle", () => fold.scrollIntoView({ block: "nearest" }), { once: true });
});
