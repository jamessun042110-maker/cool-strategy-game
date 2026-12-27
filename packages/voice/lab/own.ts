import { content } from '@holds/contracts/content';
import { campaign, players, world } from '@holds/robots';
import { whole } from '@holds/whole';
const k = whole(content), seen = new Set<string>();
for (const who of await players()) for (let seed = 1; seed <= 3; seed++) {
  let r; try { r = campaign(k, { world: world(seed), who, days: 240 }); } catch { continue; }
  for (const x of r.s.slices.voice.said) if (x.key === 'own' && /, *\.|  |,  | \.|^ |undefined|\{/.test(x.slots.text!)) { const a = r.s.facts[x.fact!]!.act!; const id = x.slots.text!.replace(/^\S+/, ''); if (seen.has(id)) continue; seen.add(id); console.log(JSON.stringify(x.slots.text), JSON.stringify({ v: a.verb, about: a.about, say: a.say, give: a.give, want: a.want })); }
}
