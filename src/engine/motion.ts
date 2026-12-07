import { angleDelta, approach } from "./timing";

export interface WalkingMotion {
  vx: number;
  vz: number;
  vy: number;
  yaw: number;
  grounded: boolean;
  stamina: number;
}

export interface ControlFrame {
  forward: number;
  right: number;
  sprint: boolean;
  crouch: boolean;
  jump: boolean;
  handbrake: boolean;
}

export function integrateWalk(
  motion: WalkingMotion,
  controls: ControlFrame,
  cameraYaw: number,
  dt: number,
) {
  const { forward, right } = controls;
  const length = Math.hypot(forward, right);
  const sprint =
    controls.sprint && !controls.crouch && length > 0 && motion.stamina >= 1;
  const speed = controls.crouch ? 1.65 : sprint ? 8.2 : 4.35;
  const ratio = speed / Math.max(1, length);
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  const dx = (-sin * forward + cos * right) * ratio;
  const dz = (-cos * forward - sin * right) * ratio;
  const acceleration = (motion.grounded ? 26 : 9) * dt;
  motion.vx = approach(motion.vx, dx, acceleration);
  motion.vz = approach(motion.vz, dz, acceleration);
  motion.stamina = Math.max(
    0,
    Math.min(100, motion.stamina + (sprint ? -12 : 8) * dt),
  );
  if (length > 0.05)
    motion.yaw +=
      angleDelta(motion.yaw, Math.atan2(-dx, -dz)) * (1 - Math.exp(-14 * dt));
  if (motion.grounded && controls.jump && !controls.crouch) motion.vy = 5.35;
  else if (motion.grounded) motion.vy = -1.8;
  else motion.vy = Math.max(-26, motion.vy - 15.5 * dt);
}

export interface VehicleVelocity {
  x: number;
  y: number;
  z: number;
}

export function carVelocity(
  velocity: VehicleVelocity,
  yaw: number,
  controls: ControlFrame,
  dt: number,
  traction = 1,
  profile: { top: number; acceleration: number; steer: number } = {
    top: 41,
    acceleration: 7.8,
    steer: 1,
  },
) {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const longitudinal = velocity.x * fx + velocity.z * fz;
  const lateral = -velocity.x * fz + velocity.z * fx;
  const reversing = Math.sign(controls.forward) * longitudinal < -0.6;
  const target =
    controls.forward > 0 ? profile.top : controls.forward < 0 ? -9 : 0;
  let acceleration =
    controls.forward === 0
      ? 0.95 + 0.004 * longitudinal ** 2
      : reversing
        ? 19
        : profile.acceleration;
  if (controls.handbrake) acceleration = 17;
  const speed = approach(
    longitudinal,
    controls.handbrake ? 0 : target,
    acceleration * dt,
  );
  const side =
    lateral * Math.exp(-(controls.handbrake ? 1.8 : 9) * traction * dt);
  const turn =
    -controls.right *
    profile.steer *
    Math.sign(speed) *
    Math.min(1, Math.abs(speed) / 3.4) *
    (1.55 - 0.75 * Math.min(1, Math.abs(speed) / 32));
  return {
    x: fx * speed - fz * side,
    y: velocity.y,
    z: fz * speed + fx * side,
    turn,
    speed,
  };
}
