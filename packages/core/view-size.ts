// Studio v2 L9: the size of the picture, in CSS px, and the one module that reads the window's size.
// The renderer (packages/renderer/render.ts) takes its size from viewSize() once a frame, and so does everything laid over the
// picture in its own px: the studio camera's framing, the HUD's markers, the damage numbers, the speed
// lines. With no provider the picture is the window (the bare fight of ?qa). The Studio's shell (apps/studio/ui/shell.ts)
// provides its viewport cell, measured by a ResizeObserver, so reading the size never forces a layout.
// windowSize() is for what is placed in the window itself: the shell's grid, menus, tips, the measuring overlay.
// While fixed steps run or hold (apps/studio/replay.ts) the picture is drawn at one fixed 16:9 size whatever the cell,
// and shown whole in the canvas's box (object-fit in apps/studio/style.css), so a move's pictures do not depend on the layout.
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

let fixed: Size | null = null;

/** The fixed size the picture is drawn at (device px), or null for the canvas's own size. */
export const fixedFrame = () => fixed;

/** The size this frame's picture is drawn at: the fixed one, else the picture's own. A frame that sets its camera asks here:
 *  the camera's aspect is still that of the picture before until the renderer draws. */
export function drawnSize(): Size {
  const { width, height } = fixed ?? viewSize();
  return { width: Math.max(1, width), height: Math.max(1, height) };
}

/** Draw the picture at a fixed size from now on, or (null) at the canvas's own size again. */
export function fixFrame(size: Size | null) {
  fixed = size;
}
