/**
 * The Lab as text, for a judge who reads and for whoever has no browser at hand.
 *
 *   node accept/seen/lab.ts SEE-CNHD                    everything, with the reasons
 *   node accept/seen/lab.ts SEE-CNHD ILI-NHDC --blind   what can be seen and heard, and nobody's code: the people are called 1, 2, 3
 *   node accept/seen/lab.ts SEE-CNHD --only=rebuked,open
 *   node accept/seen/lab.ts SEE-CNHD ILI-NHDC --fake    with a made-up mind, to look at the form
 */
import { fake } from '@holds/lab/fake';
import { between, inPosts } from '@holds/lab/life';
import { APART, LIFE, SCENES, WHO, play } from '@holds/lab/scenes';
import { layers, mind } from '@holds/lab/stage';
import type { Mind } from '@holds/lab/stage';
import { WHERE, carries, layer, made, post, reasons, shown, two } from '@holds/lab/words';

/** One person in one scene, line by line. `why` is left out for a judge. */
export function told(scene: (typeof SCENES)[number], code: string, m: Mind, why: boolean): string[] {
  const met = play(scene, code, m), { holds, says, does, gaps, after, ofYou } = shown(met);
  return [
    holds, says, does, ...gaps.map((g) => `${g.gap}: ${g.with}`), after, ofYou, met.why && `Asked why, they would say: "${met.why}"`,
    ...(why ? [`Why: ${layer(met)}`, ...reasons(met).map((r) => `  ${r}`), carries(met), `Made of: ${met.charges.map((c) => made(c, WHO)).join('; ')}`] : []),
  ].filter((l): l is string => Boolean(l));
}
export function asText(codes: string[], o: { blind?: boolean; only?: string[]; m?: Mind } = {}): string {
  const m = o.m ?? mind(), name = (i: number) => (o.blind ? `Person ${i + 1}` : codes[i]!), out: string[] = [LIFE, APART];
  for (const scene of SCENES.filter((s) => !o.only || o.only.includes(s.id))) {
    out.push('', `## ${WHERE[scene.where]}: ${scene.title}`, scene.stands, scene.you);
    codes.forEach((code, i) => out.push('', `${name(i)}`, ...told(scene, code, m, !o.blind).map((l) => `  ${l}`)));
  }
  if (o.blind || o.only) return out.join('\n');
  codes.forEach((code) => out.push('', `## In a post: ${code}`, ...inPosts(code, m).map((p) => `${post(p).job}. ${post(p).text}`)));
  if (codes.length === 2) out.push('', `## Between the two`, ...between(codes[0]!, codes[1]!, m).map(two).map((t) => `${t.when}: ${codes[0]} ${t.there}; ${codes[1]} ${t.back}; one job together goes ${t.pace}`));
  return out.join('\n');
}

if (import.meta.main) {
  const words = process.argv.slice(2), codes = words.filter((w) => !w.startsWith('--')).map((c) => c.toUpperCase());
  const only = words.find((w) => w.startsWith('--only='))?.slice('--only='.length).split(',');
  try {
    if (codes.length === 0) throw new Error('Say who: node accept/seen/lab.ts SEE-CNHD');
    codes.forEach(layers);
    console.log(asText(codes, { blind: words.includes('--blind'), ...(only ? { only } : {}), ...(words.includes('--fake') ? { m: fake } : {}) }));
  } catch (e) { console.error(`lab: ${(e as Error).message}`); process.exit(2); }
}
