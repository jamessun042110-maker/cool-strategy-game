/** Orders come in, samples go out. It works beside the page, so that a long note never makes a click wait. */
import { make, type Making } from './making.ts';

self.onmessage = (e: MessageEvent<{ id: number; make: Making }>) => {
  const samples = make(e.data.make);
  (self as DedicatedWorkerGlobalScope).postMessage({ id: e.data.id, samples }, [samples.buffer as ArrayBuffer]);
};
