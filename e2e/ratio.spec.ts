/** The map on other screens. Fewer than one player in a hundred has a screen of 1280 by 720 with one dot a point, so what we look at every day is the exception. */
import { type Browser, expect, test } from '@playwright/test';

/** The first night as far as the map, and what the map looks like, one dot a point. */
async function map(browser: Browser, ratio: number, [width, height]: readonly [number, number]): Promise<string> {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio, reducedMotion: 'reduce' });
  await page.goto('/?rehearsal');
  const button = (name: RegExp) => page.getByRole('button', { name }), town = button(/^Begin the first night/), door = button(/^Open the door/);
  await button(/^New (?:reign|game)/).click();
  // A page that says what you run may lie before the door.
  await town.or(door).first().waitFor();
  if (await town.isVisible()) await town.click();
  await door.click();
  await button(/^Tell Nessit/).click();
  const all = page.getByRole('region', { name: 'Map' });
  await expect(all.getByRole('button', { name: /You are here/ })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-settled', /.*/, { timeout: 30_000 });
  const picture = (await all.screenshot({ scale: 'css' })).toString('base64');
  await page.close();
  return picture;
}

/** The three most frequent kinds of laptop, and a large window, where the page grows. */
const DESKS = [[1.25, [1536, 864]], [1.5, [1280, 720]], [2, [1440, 900]], [1.5, [1920, 1080]]] as const;
for (const [ratio, size] of DESKS) test(`${size.join(' x ')} at ${ratio} dots a point: the map lies where it lies at one`, async ({ browser, page }) => {
  const [one, more] = await Promise.all([map(browser, 1, size), map(browser, ratio, size)]);
  /** Both made small, so that single stitches do not count and only places do. The share of spots that differ clearly. */
  const differ = await page.evaluate(async (both) => {
    const small = await Promise.all(both.map(async (data) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const w = Math.round(img.width / 8), h = Math.round(img.height / 8), g = new OffscreenCanvas(w, h).getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, w, h);
      return g.getImageData(0, 0, w, h).data;
    }));
    const [a, b] = small as [Uint8ClampedArray, Uint8ClampedArray];
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k]! - b[i + k]!))) > 40) n++;
    return n / (a.length / 4);
  }, [one, more]);
  expect(differ).toBeLessThan(0.02);
});
