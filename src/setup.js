#!/usr/bin/env node
// src/setup.js: old commands and old imports name this file. Remove it in the release after the TypeScript release.
import { main } from './setup.ts';
export * from './setup.ts';
if (import.meta.main) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(e && e.stack || e); process.exit(1); });
}
