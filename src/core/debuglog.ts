// Debug log: one line per caught error, in <data>/debug.log. Off unless GABRIEL_DEBUG=1.
// Never throws, never prints. The file starts again when it passes 1 MB. Prompt text is never logged.
import fs from 'node:fs';
import path from 'node:path';
import * as paths from './paths.ts';
const LIMIT = 1024 * 1024;

function debug(where: string, err: unknown) {
  try {
    if (process.env.GABRIEL_DEBUG !== '1') return;
    const file = path.join(paths.dataDir(), 'debug.log');
    const m: unknown = err == null ? undefined : Reflect.get(Object(err), 'message');
    const msg = String(m ? m : err).replace(/[\r\n]+/g, ' ');
    try { if (fs.statSync(file).size > LIMIT) fs.rmSync(file, { force: true }); } catch { /* no file yet */ }
    fs.appendFileSync(file, `${new Date().toISOString()} ${where}: ${msg}\n`);
  } catch { /* the folder cannot be written: skip */ }
}

export { debug };
