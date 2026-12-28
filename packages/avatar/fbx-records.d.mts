export const START: number;
export function isBinary(bytes: Uint8Array): boolean;
/** Where a record lies in the file: its name, its values, the records inside it and its end. */
export interface FbxRecord {
  name: string;
  nameAt: number;
  values: number;
  inside: number;
  end: number;
}
export function records(bytes: Uint8Array, from: number, to: number): Generator<FbxRecord>;
export function within(bytes: Uint8Array, list: Iterable<FbxRecord>, name: string): Generator<FbxRecord>;
export function valuesOf(bytes: Uint8Array, record: FbxRecord): (string | number)[];
