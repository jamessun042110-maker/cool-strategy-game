/** `node packages/war/lab/riders-table.ts [--days=3000]`: what the rules of a battle of riders give. */
import { against, CLAN, type Found, ratio, shares } from './riders.ts';

const n = Number(process.argv.find((x) => x.startsWith('--days='))?.slice(7) ?? 3000);
const row = (label: string, s: ReturnType<typeof shares>, why = false): void => {
  console.log(`${label.padEnd(44)} ${s.won.toFixed(0).padStart(3)} of 100 decided, nobody ${s.nobody.toFixed(0)}, ${s.hours} hours, six or more ${s.long}`);
  if (why) console.log('   ' + Object.entries(s.why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', '));
};
row('equal numbers', shares(n, ratio(100, 100)), true);
row('1.05 to 1.6 against one, any plans', shares(n, ratio(105, 160, false)), true);
row('1.05 to 1.6 against one, sensible plans', shares(n, ratio(105, 160)));
row('one and a half', shares(n, ratio(150, 150))); row('two to one', shares(n, ratio(200, 200)));
const test = (label: string, a: Partial<Found>, men?: [number, number]): void => row(label, shares(n, against(a, {}, men)));
test('sixty arrows', { arrows: 60 }); test('fifteen arrows', { arrows: 15 }); test('bows for 95', { bows: 95 }); test('bows for 50', { bows: 50 });
test('two spare horses', { fresh: 2 }); test('no spare horse', { fresh: 0 }); test('thin horses', { best: 2 }); test('thin and tired', { best: 1 });
test('a third in armour', { armour: 33 }); test('half in armour, with lances', { armour: 55, lances: 55 }); test('a year together', { drilled: 12 });
const good: Partial<Found> = { bows: 95, arrows: 60, armour: 20, lances: 30, fresh: 2, drilled: 12 };
test('400 well found against 600', good, [400, 600]); test('400 well found against 800', good, [400, 800]); test('400 against 600', {}, [400, 600]);
void CLAN;
