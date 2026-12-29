export function silhouette(points: ArrayLike<number>[], lists: ArrayLike<number>[], yaw: number,
  box: { x: number; y: number; z: number; span: number }, size?: number): Uint8Array;
export function coverage(reference: Uint8Array, model: Uint8Array): { iou: number; both: number; missing: number; extra: number };
