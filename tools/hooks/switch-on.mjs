/** `npm ci` runs this. It tells git to look for private text before every push. Without git, as in an unpacked copy, it does nothing. */
import { git } from '../lib.mjs';

git('config', 'core.hooksPath', 'tools/hooks');
