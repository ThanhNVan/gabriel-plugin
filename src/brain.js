#!/usr/bin/env node
// src/brain.js: old host commands and old imports name this file. Remove it in the release after the TypeScript release.
import { main } from './brain.ts';
export * from './brain.ts';
if (import.meta.main) main().then(() => process.exit()); // onnx keeps threads alive; exit with the code set by main()
