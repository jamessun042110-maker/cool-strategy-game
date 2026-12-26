import type { Parts } from '@holds/contracts';
import { affairs } from './affairs.ts';
import { chronicle } from './chronicle.ts';
import { court } from './court.ts';
import { land } from './land.ts';
import { mind } from './mind.ts';
import { rivals } from './rivals.ts';
import { voice } from './voice.ts';
import { war } from './war.ts';

/** One simple stand-in for each part. They stay in the build for ever, because taking a real part out is also the experiment. */
export const stubs: Parts = { court, mind, land, rivals, war, affairs, chronicle, voice };
