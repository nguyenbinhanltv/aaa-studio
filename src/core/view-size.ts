// Studio v2 L9: the size of the picture, in CSS px, and the one module that reads the window's size.
// The renderer (src/render.ts) takes its size from viewSize() once a frame, and so does everything laid over the
// picture in its own px: the studio camera's framing, the HUD's markers, the damage numbers, the letterbox, the speed
// lines. With no provider the picture is the window (the bare fight of ?qa). The Studio's shell (src/studio/ui/shell.ts)
// provides its viewport cell, measured by a ResizeObserver, so reading the size never forces a layout.
// windowSize() is for what is placed in the window itself: the shell's grid, menus, tips, the measuring overlay.
export interface Size {
  width: number;
  height: number;
}

let provided: (() => Size) | null = null;

/** The window's size (CSS px). */
export const windowSize = (): Size => ({ width: innerWidth, height: innerHeight });

/** The picture's size (CSS px): the provider's, else the window's. */
export const viewSize = (): Size => provided?.() ?? windowSize();

/** Give the picture its size from now on (the shell's viewport cell). */
export function provideViewSize(size: () => Size) {
  provided = size;
}
