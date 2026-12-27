/** The Lab shows what Mind answers, for any code, in words, and each scene is what it says it is. */
import { describe, expect, it } from 'vitest';
import type { Venue } from '@holds/contracts';
import { fake } from '@holds/lab/fake';
import { SCENES, WHO, play, ready } from '@holds/lab/scenes';
import { codes, happen, mind, sample, withStrain } from '@holds/lab/stage';
import type { Mind } from '@holds/lab/stage';
import { shown } from '@holds/lab/words';
import { asText, told } from './lab.ts';

const RAW = /\b[plwbnfvajtsx]:[a-z]|undefined|null|NaN|\[object|\b[a-z]+\.[a-z]+\.|\bp\d/;
/** With the real mind as soon as there is one. */
const real = ready('mind') ? describe : describe.skip;

describe('the twelve scenes', () => {
  it('stand three in each of the four places, each with a name of its own', () => {
    const count = (where: Venue) => SCENES.filter((s) => s.where === where).length;
    expect([count('hall'), count('table'), count('letter'), count('road')]).toEqual([3, 3, 3, 3]);
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(12);
    expect(new Set(SCENES.map((s) => s.title)).size).toBe(12);
  });
  it('give everybody the same life: only the code differs between two stages', () => {
    for (const scene of SCENES) {
      const [a, b] = ['SEE-CNHD', 'ILI-NHDC-F'].map((code) => { const { s, act } = scene.set(code, { ...fake, api: { ...fake.api, read: (who, f, x) => fake.api.read(who, f, blank(x)) } }); s.slices.court.people[WHO]!.code = null; return { s, act }; });
      expect(a, scene.id).toEqual(b);
    }
  });
  it('are told in words, whatever the mind answers', () => {
    for (const code of sample(64)) for (const scene of SCENES) expect(told(scene, code, fake, true).join('\n'), `${code} ${scene.id}`).not.toMatch(RAW);
  });
  it('never tell a blind judge who it is', () => {
    const text = asText(['SEE-CNHD-T', 'ILI-NHDC'], { blind: true, m: fake });
    expect(text).not.toMatch(/SEE|ILI|CNHD|NHDC|\b[FSERITPL][+−-]\d|letter speaks|what they (?:lead with|hunger for|quietly watch)|the tool in their hand/);
    expect(text).toMatch(/Person 2/);
  });
});

real('with the mind of the game', () => {
  const m: Mind = ready('mind') ? mind() : fake;
  it('every act is made of what the scene says', () => {
    const wrong = SCENES.flatMap((scene) => {
      const { s, act } = scene.set('SEE-CNHD', m), charges = happen(s, act, {}, m).charges, { fn, mode, act: id } = scene.made;
      return charges.some((c) => c.on.includes(WHO) && c.fn === fn && c.mode === mode && (!id || c.act === id)) ? [] : [`${scene.id}: ${JSON.stringify(charges)}`];
    });
    expect(wrong).toEqual([]);
  });
  it('answers for every code, in words', () => {
    const all = codes().map((code, i) => (i % 3 === 0 ? withStrain(code, (['F', 'S', 'E', 'R', 'I', 'T', 'P', 'L'] as const)[i % 8]!) : code));
    for (const code of all) for (const scene of SCENES) expect(told(scene, code, m, true).join('\n'), `${code} ${scene.id}`).not.toMatch(RAW);
  }, 60_000);
  it('gives the same person the same answer twice', () => {
    for (const code of sample(16)) for (const scene of SCENES) expect(play(scene, code, m)).toEqual(play(scene, code, m));
  });
  it('lets them speak where the game does: in answer to an order or an offer, and not if they have broken down', () => {
    for (const code of sample(64)) for (const scene of SCENES) {
      const met = play(scene, code, m), silent = !met.decision || met.manner.state === 'broken';
      // Voice has no answers to a question yet. Once it has, they may be heard.
      if (met.decision?.about.verb === 'ask' && met.says === null) continue;
      expect(met.says === null, `${code} ${scene.id}: ${met.says}`).toBe(silent);
    }
  });
  it('gives nobody a line about somebody or some place without a name', () => {
    for (const code of sample(64)) for (const scene of SCENES) expect(`${play(scene, code, m).says ?? ''} ${play(scene, code, m).ofYou ?? ''}`, `${code} ${scene.id}`).not.toMatch(/some men|that place|some people|\bname\./);
  });
  it('fills the gaps of an open order for most people', () => {
    const open = SCENES.find((s) => s.id === 'open')!, all = sample(64).map((code) => told(open, code, m, false).join('\n'));
    expect(all.filter((x) => x.includes('Their own limit')).length).toBeGreaterThan(40);
  });
  it('says nothing that the scene has made impossible', () => {
    for (const code of sample(64)) for (const scene of SCENES) {
      const met = play(scene, code, m), text = told(scene, code, m, false).join('\n'), id = `${code} ${scene.id}\n${text}`;
      // Nobody stands before you in a letter, and whoever has broken down does not talk.
      if (scene.where === 'letter') expect(shown(met).holds, id).toBeNull();
      if (met.manner.state === 'broken') expect(text, id).not.toMatch(/Says yes|to your face|Puts you off|How they talk/);
      // Nobody sits with both feet up beside a death.
      if (scene.id === 'mourning') expect(text, id).not.toMatch(/feet up|sleeves|good seat|cup/);
      if (scene.id === 'tempted') expect(text.includes('Once you are out of sight'), id).toBe(met.does.length > 0);
    }
  });
  it('is worth looking at: in no scene do all sixteen types do the same', () => {
    const alike = SCENES.filter((scene) => new Set(sample(64).map((code) => told(scene, code, m, false).join('\n'))).size < 4).map((s) => s.id);
    expect(alike).toEqual([]);
  });
});

/** The state with nobody's code in it, so that the made-up mind leaves the same behind for everybody. */
function blank(s: Parameters<Mind['api']['read']>[2]): typeof s {
  const copy = structuredClone(s) as { slices: { court: { people: Record<string, { code: string | null }> } } };
  copy.slices.court.people[WHO]!.code = 'SLI-NHDC';
  return copy as unknown as typeof s;
}
