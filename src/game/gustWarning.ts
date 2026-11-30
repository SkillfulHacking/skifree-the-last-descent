import { BLIZZARD, BLIZZARD_KNOCK_R, blizzardStrength } from '../world/biomes/whiteout/hazards';
import { getHazardKind, hazardPhase, type HazardInstance } from '../world/hazards/hazard';

interface Skier {
  pos: { x: number; z: number };
  vel: { x: number; z: number };
  tuck: number;
  speed: number;
  grounded: boolean;
  crashed: boolean;
  time: number;
}

/**
 * (round 8, owner item 1) whether to warn a skier to stand up: a blizzard gust strong enough to knock
 * (BLIZZARD.knockAt) will be blowing within `lead` s, the skier is (or will be, at this velocity) inside
 * its knock radius, and is tucked and fast enough to be knocked. The gust's own rule (hazards.ts) knocks
 * at tuck > 0.5 and speed > knockSpeed; the warning starts a little wider so it comes before the gust.
 */
export function gustWarningDue(hazards: { empty: boolean; near(x: number, z: number, r: number, out: HazardInstance[]): unknown }, s: Skier, lead: number, scratch: HazardInstance[] = []): boolean {
  if (s.crashed || !s.grounded || s.tuck <= 0.35 || s.speed <= BLIZZARD.knockSpeed - 2 || hazards.empty) return false;
  hazards.near(s.pos.x, s.pos.z, BLIZZARD_KNOCK_R + s.speed * lead + 10, scratch);
  for (const h of scratch) {
    if (h.kind !== 'blizzard') continue;
    const k = getHazardKind(h.kind);
    const now = hazardPhase(k, h, s.time);
    const soon = hazardPhase(k, h, s.time + lead);
    if (Math.max(blizzardStrength(now.phase, now.u), blizzardStrength(soon.phase, soon.u)) <= BLIZZARD.knockAt - 0.05) continue;
    const dNow = Math.hypot(h.x - s.pos.x, h.z - s.pos.z);
    const dSoon = Math.hypot(h.x - (s.pos.x + s.vel.x * lead), h.z - (s.pos.z + s.vel.z * lead));
    if (Math.min(dNow, dSoon) < BLIZZARD_KNOCK_R + 2) return true;
  }
  return false;
}
