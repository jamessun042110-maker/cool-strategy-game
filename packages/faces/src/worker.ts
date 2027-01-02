/** Sews beside the page, so that a click never waits for a face. */
import { sew, type Order } from './sheet.ts';

export type Sewn = { picture: ImageBitmap } | { why: string };
const post = (m: Sewn, give: Transferable[] = []): void => (self as unknown as { postMessage(m: Sewn, give: Transferable[]): void }).postMessage(m, give);
self.onmessage = (e: MessageEvent<Order>): void => {
  try { const picture = sew(e.data).transferToImageBitmap(); post({ picture }, [picture]); } catch (error) { post({ why: String(error) }); }
};
