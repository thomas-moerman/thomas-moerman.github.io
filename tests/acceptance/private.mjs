// Private terms live outside the repo. Set PRIVATE_TERMS_FILE to a file with one regex per line.
// Missing file = the run fails; it never skips silently.
import { readFileSync } from 'node:fs';
const f = process.env.PRIVATE_TERMS_FILE;
if (!f) { console.error('PRIVATE_TERMS_FILE is not set'); process.exit(2); }
export const PRIVATE = readFileSync(f, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => new RegExp(l, 'i'));
