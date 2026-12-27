import { content } from '@holds/contracts/content';
import { campaign, playerCalled, world } from '@holds/robots';
import { whole } from '@holds/whole';
const [who = 'attentive', days = '360', seeds = '3'] = process.argv.slice(2);
const k = whole(content), fam = new Map<string, [number, number]>();
for (let seed = 1; seed <= Number(seeds); seed++) {
  const said = new Map<string, any>(); 
  campaign(k, { world: world(seed), who: await playerCalled(who), days: Number(days), each: ({ s }: any) => { for (const x of s.slices.voice.said) said.set(`${x.at}${x.who}${x.key}${x.fact}`, x); } });
  const seen = new Set<string>(); let twice = 0, n = 0;
  for (const x of said.values()) for (const id of x.key.split('+')) { if (!id.includes('#')) continue; n++; const f = id.split('#')[0]!, c = fam.get(f) ?? [0, 0]; c[0]++; if (seen.has(id)) { twice++; c[1]++; } seen.add(id); fam.set(f, c); }
  console.log(`seed ${seed}: ${said.size} times somebody spoke, ${n} members, ${twice} used before`);
}
for (const [f, [n, t]] of [...fam].sort((a, b) => b[1][1] - a[1][1]).slice(0, 40)) console.log(String(t).padStart(5), 'of', String(n).padStart(4), f, content.lines.filter((l) => l.key === f).length);
