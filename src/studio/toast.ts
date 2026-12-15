// The studio's own short messages, in place of the game's banner (#notice is
// hidden by studio.css). One at a time: a new message replaces the last.
let box: HTMLElement | null = null,
  timer = 0;
export function toast(text: string) {
  if (!box) {
    box = document.createElement("div");
    box.className = "st-flash";
    box.setAttribute("role", "status");
    document.body.append(box);
  }
  box.textContent = text;
  box.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => (box!.hidden = true), 1800);
}
