import { attempt } from './attempt.js';
onmessage = async (e) => { postMessage([`${e.data}: ${await attempt(() => indexedDB.open('x'))}`]); };
