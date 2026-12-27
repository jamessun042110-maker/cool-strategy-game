/** Who owns a file. OWNERS.json has the table, and the longest path that fits wins. */
import { pattern } from '../lib.mjs';

export function ownerOf(file, owners) {
  let best = null;
  for (const [glob, owner] of Object.entries(owners.paths)) {
    const m = pattern(glob).exec(file);
    if (!m || (best && best.glob.length >= glob.length)) continue;
    best = { glob, owner: owner === '<team>' ? m.groups.team : owner };
  }
  return best?.owner ?? 'harbour';
}
/** mind-2 is a worker of the team mind. */
export const teamOf = (name) => name.replace(/-\d+$/, '');
export const isTeam = (name, owners) => owners.teams.includes(teamOf(name));

export function ownership(changed, team, owners) {
  const wrong = [];
  for (const file of changed) {
    const owner = ownerOf(file, owners);
    // The first worker of a team has the last word in it, for example an editor over the lines of a writer.
    if (owner === team || owner === 'anybody' || (team === teamOf(team) && teamOf(owner) === team)) continue;
    wrong.push({ file, says: isTeam(owner, owners) ? `belongs to ${owner}` : `"${owner}" is no team` });
  }
  return wrong;
}
