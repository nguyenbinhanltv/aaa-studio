/** Read and verify one named ZIP member. Limits apply to its uncompressed bytes. */
export function zipMember(file: Blob, name: string, limit: number): Promise<Uint8Array>;
