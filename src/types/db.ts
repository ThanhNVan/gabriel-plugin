// Typed readers for node:sqlite rows. A column value is checked once here, so callers get a real type and no cast.
import type { SQLOutputValue } from 'node:sqlite';
import { isObj } from './json.ts';

export type Row = Record<string, SQLOutputValue>;

export function num(r: Row, k: string): number {
  const v = r[k];
  if (typeof v === 'number') return v;
  if (typeof v === 'bigint') {
    if (v > BigInt(Number.MAX_SAFE_INTEGER) || v < BigInt(Number.MIN_SAFE_INTEGER)) throw new Error(`column ${k}: integer too large`);
    return Number(v);
  }
  throw new Error(`column ${k}: expected a number`);
}

export function str(r: Row, k: string): string {
  const v = r[k];
  if (typeof v === 'string') return v;
  throw new Error(`column ${k}: expected text`);
}

export function strOrNull(r: Row, k: string): string | null {
  const v = r[k];
  return v === null || v === undefined ? null : str(r, k);
}

export function blob(r: Row, k: string): Uint8Array {
  const v = r[k];
  if (v instanceof Uint8Array) return v;
  throw new Error(`column ${k}: expected a blob`);
}

export function isRow(v: unknown): v is Row {
  return isObj(v);
}

// .get() can return undefined: keep the caller's "no row" branch.
export function rowOrNull(v: unknown): Row | null {
  return v === undefined ? null : isRow(v) ? v : null;
}
