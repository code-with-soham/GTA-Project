/** Bounded arcade vehicle/pedestrian contact detection at fixed simulation steps.
 * Uses a swept, expanded vehicle footprint, not a physical pedestrian rigid body.
 * Rotation is approximated at both ends of the step. */
interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
interface Footprint {
  width: number;
  length: number;
}
interface PedestrianTarget {
  index: number;
  health: number;
  position: { x: number; y: number; z: number };
}

function segmentIntersectsBox(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  hx: number,
  hz: number,
) {
  let lo = 0,
    hi = 1;
  for (const [a, b, h] of [
    [ax, bx, hx],
    [az, bz, hz],
  ]) {
    const delta = b - a;
    if (Math.abs(delta) < 1e-8) {
      if (Math.abs(a) > h) return false;
      continue;
    }
    const t1 = (-h - a) / delta,
      t2 = (h - a) / delta;
    lo = Math.max(lo, Math.min(t1, t2));
    hi = Math.min(hi, Math.max(t1, t2));
    if (lo > hi) return false;
  }
  return true;
}

export class PedestrianContacts {
  private touching = new Set<number>();
  reset() {
    this.touching.clear();
  }

  update(
    from: Pose,
    to: Pose,
    vehicle: Footprint,
    targets: readonly PedestrianTarget[],
    speed: number,
  ): number[] {
    const next = new Set<number>();
    const hits: number[] = [];
    const hx = vehicle.width * 0.45 + 0.28;
    const hz = vehicle.length * 0.46 + 0.28;
    for (const target of targets) {
      if (target.health <= 0) continue;
      const t = target.position;
      if (Math.abs(t.y - to.y) > 1.1) continue;
      const local = (pose: Pose, yaw: number) => {
        const dx = t.x - pose.x,
          dz = t.z - pose.z;
        const cos = Math.cos(yaw),
          sin = Math.sin(yaw);
        return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
      };
      const end = local(to, to.yaw);
      // Ignore a stationary overlap until the vehicle actually moves.
      const touching = this.touching.has(target.index);
      if (speed < 0.15 && !touching) continue;
      if (
        Math.abs(end.x) <= hx + 0.06 &&
        Math.abs(end.z) <= hz + 0.06 &&
        touching
      )
        next.add(target.index);
      if (touching) continue;
      const swept = [from.yaw, to.yaw].some((yaw) => {
        const a = local(from, yaw),
          b = local(to, yaw);
        return segmentIntersectsBox(a.x, a.z, b.x, b.z, hx, hz);
      });
      if (swept) {
        hits.push(target.index);
        next.add(target.index);
      }
    }
    this.touching = next;
    return hits;
  }
}
