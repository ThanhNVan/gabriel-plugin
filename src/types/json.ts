// JSON and error helpers. A data file enters the code as `unknown`; its owner module checks it with one parseX() guard.
import fs from 'node:fs';

export function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function readJson(file: string): unknown {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
}

export const errCode = (e: unknown): string | undefined =>
  isObj(e) && typeof e.code === 'string' ? e.code : undefined;

export const errMessage = (e: unknown): string => (e instanceof Error ? e.message : String(e));

// A JSON text that holds a list of strings (a DB column the code wrote itself). Empty text = []; other values in the list are dropped.
// The strings of a list; [] when the value is not a list.
export const asStrings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function strList(text: string | null | undefined): string[] {
  return asStrings(JSON.parse(text || '[]'));
}
