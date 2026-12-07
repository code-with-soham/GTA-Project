import type { Target } from "../game/combat/hits";
import {
  vehicles,
  type VehicleKind,
  type StreetVehicle,
} from "../game/vehicles/registry";
import RAPIER from "@dimforge/rapier3d-compat";
import { carVelocity, integrateWalk } from "./motion";
import type { ControlFrame, WalkingMotion } from "./motion";
import { FIXED_STEP } from "./timing";

export interface Footprint {
  x: number;
  z: number;
  hx: number;
  hz: number;
}
export interface Transform {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const capsuleCenter = 0.86;
const carCenter = 0.54;
const quaternion = (yaw: number) => ({
  x: 0,
  y: Math.sin(yaw / 2),
  z: 0,
  w: Math.cos(yaw / 2),
});
const rotationY = (q: { y: number; w: number }) => 2 * Math.atan2(q.y, q.w);
let initialized: Promise<void> | undefined;

export const initializePhysics = () => (initialized ??= RAPIER.init());

export class Physics {
  private readonly world = new RAPIER.World({ x: 0, y: -15.5, z: 0 });

  private readonly walker: RAPIER.RigidBody;
  private readonly capsule: RAPIER.Collider;
  private readonly car: RAPIER.RigidBody;
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly buildings = new Map<string, RAPIER.Collider>();
  private readonly visibleBuildings = new Set<string>();
  private readonly motion: WalkingMotion = {
    vx: 0,
    vz: 0,
    vy: 0,
    yaw: 0,
    grounded: true,
    stamina: 100,
  };
  private traffic = new Map<string, RAPIER.RigidBody>();
  private kind: VehicleKind = "coupe";
  impact = 0;
  impactedTrafficId?: string;
  private pedestrians = new Map<number, RAPIER.RigidBody>();
  private pedestrianHandles = new Set<number>();
  private steeringRate = 0;

  driving = false;
  player: Transform = { x: 0, y: 0, z: 0, yaw: 0 };
  vehicle: Transform = { x: 0, y: 0, z: 0, yaw: 0 };
  speed = 0;
  grounded = true;
  get stamina() {
    return this.motion.stamina;
  }

  constructor() {
    this.world.timestep = FIXED_STEP;
    this.world.createCollider(
      new RAPIER.ColliderDesc(new RAPIER.HalfSpace({ x: 0, y: 1, z: 0 })),
    );
    this.walker = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased(),
    );
    this.capsule = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(0.53, 0.33),
      this.walker,
    );
    this.controller = this.world.createCharacterController(0.015);
    this.controller.enableAutostep(0.38, 0.22, false);
    this.controller.enableSnapToGround(0.25);
    this.controller.setMaxSlopeClimbAngle(Math.PI / 4);
    this.controller.setMinSlopeSlideAngle(Math.PI / 3);
    this.car = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .enabledRotations(false, true, false)
        .setCcdEnabled(true),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(0.88, 0.48, 1.98, 0.055)
        .setMass(1250)
        .setFriction(0)
        .setRestitution(0.02),
      this.car,
    );
  }

  configure(kind: VehicleKind) {
    this.kind = kind;
    const v = vehicles[kind];
    this.car
      .collider(0)
      .setShape(
        new RAPIER.RoundCuboid(v.width * 0.45, 0.48, v.length * 0.46, 0.055),
      );
  }
  syncPedestrians(targets: readonly Target[]) {
    const nearby = new Set<number>();
    for (const { index, position, health } of targets) {
      if (
        health <= 0 ||
        Math.hypot(position.x - this.player.x, position.z - this.player.z) > 65
      )
        continue;
      nearby.add(index);
      let body = this.pedestrians.get(index);
      const center = { x: position.x, y: position.y + 0.84, z: position.z };
      if (!body) {
        body = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
            center.x,
            center.y,
            center.z,
          ),
        );
        // Walk queries see solid capsules. Vehicle response is bounded by the
        // swept contact handler, so a kinematic walker cannot launch a car.
        const collider = this.world.createCollider(
          RAPIER.ColliderDesc.capsule(0.56, 0.28).setSolverGroups(0),
          body,
        );
        this.pedestrianHandles.add(collider.handle);
        this.pedestrians.set(index, body);
      }
      body.setNextKinematicTranslation(center);
    }
    for (const [id, body] of this.pedestrians) {
      if (nearby.has(id)) continue;
      this.pedestrianHandles.delete(body.collider(0).handle);
      this.world.removeRigidBody(body);
      this.pedestrians.delete(id);
    }
  }
  syncTraffic(entries: StreetVehicle[]) {
    for (const [id, body] of this.traffic) {
      if (!entries.some((v) => v.id === id)) {
        this.world.removeRigidBody(body);
        this.traffic.delete(id);
      }
    }
    for (const v of entries) {
      let body = this.traffic.get(v.id);
      const spec = vehicles[v.kind];
      const position = { x: v.x, y: spec.height * 0.5, z: v.z };
      if (!body) {
        body = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.kinematicPositionBased()
            .setTranslation(position.x, position.y, position.z)
            .setRotation(quaternion(v.yaw)),
        );
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(
            spec.width * 0.45,
            spec.height * 0.49,
            spec.length * 0.46,
          ).setFriction(0.15),
          body,
        );
        this.traffic.set(v.id, body);
      }
      body.setNextKinematicTranslation(position);
      body.setNextKinematicRotation(quaternion(v.yaw));
    }
  }
  restore(
    player: Transform,
    car: Transform,
    driving: boolean,
    stamina: number,
  ) {
    this.driving = driving;
    this.capsule.setEnabled(!driving);
    this.walker.setTranslation(
      {
        x: player.x,
        y: Math.max(0.015, player.y) + capsuleCenter,
        z: player.z,
      },
      true,
    );
    this.walker.setNextKinematicTranslation(this.walker.translation());
    this.car.setTranslation(
      { x: car.x, y: Math.max(0.01, car.y) + carCenter, z: car.z },
      true,
    );
    this.car.setRotation(quaternion(car.yaw), true);
    this.car.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.car.setAngvel({ x: 0, y: 0, z: 0 }, true);
    Object.assign(this.motion, {
      vx: 0,
      vz: 0,
      vy: 0,
      yaw: player.yaw,
      grounded: true,
      stamina,
    });
    this.steeringRate = 0;
    this.world.step();
    this.readTransforms();
  }

  stream(footprints: readonly Footprint[], centerX: number, centerZ: number) {
    this.visibleBuildings.clear();
    for (const bounds of footprints) {
      if (
        Math.abs(centerX - bounds.x) > 105 + bounds.hx ||
        Math.abs(centerZ - bounds.z) > 105 + bounds.hz
      )
        continue;
      const key = [bounds.x, bounds.z, bounds.hx, bounds.hz].join(",");
      this.visibleBuildings.add(key);
      if (this.buildings.has(key)) continue;
      const descriptor = RAPIER.ColliderDesc.cuboid(
        bounds.hx,
        15,
        bounds.hz,
      ).setTranslation(bounds.x, 15, bounds.z);
      this.buildings.set(key, this.world.createCollider(descriptor));
    }
    for (const [key, collider] of this.buildings) {
      if (this.visibleBuildings.has(key)) continue;
      this.world.removeCollider(collider, true);
      this.buildings.delete(key);
    }
  }

  toggleVehicle() {
    if (!this.driving) {
      if (
        Math.hypot(
          this.player.x - this.vehicle.x,
          this.player.z - this.vehicle.z,
        ) > 4.5
      )
        return "Move closer to the car.";
      this.driving = true;
      this.capsule.setEnabled(false);
    } else {
      if (this.speed > 3.2) return "Slow down to step out.";
      const sideX = Math.cos(this.vehicle.yaw) * 1.8;
      const sideZ = -Math.sin(this.vehicle.yaw) * 1.8;
      let exit: { x: number; y: number; z: number } | undefined;
      for (const sign of [1, -1]) {
        const point = {
          x: this.vehicle.x + sign * sideX,
          y: capsuleCenter + 0.05,
          z: this.vehicle.z + sign * sideZ,
        };
        const obstacle = this.world.intersectionWithShape(
          point,
          quaternion(0),
          this.capsule.shape,
          undefined,
          undefined,
          this.capsule,
          this.car,
        );
        if (!obstacle) {
          exit = point;
          break;
        }
      }
      if (!exit) return "Make room beside the car to exit.";
      this.driving = false;
      this.capsule.setEnabled(true);
      this.walker.setTranslation(exit, true);
      this.walker.setNextKinematicTranslation(exit);
      this.motion.vx = this.motion.vz = this.motion.vy = 0;
      this.motion.yaw = this.vehicle.yaw;
      this.motion.grounded = true;
      this.car.setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.car.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
    this.readTransforms();
    return "";
  }

  step(controls: ControlFrame, yaw: number, dt: number, traction: number) {
    this.impact = 0;
    this.impactedTrafficId = undefined;
    let expectedSpeed = 0;
    if (this.driving) {
      const drive = carVelocity(
        this.car.linvel(),
        this.vehicle.yaw,
        controls,
        dt,
        traction,
        vehicles[this.kind],
      );
      expectedSpeed = Math.hypot(drive.x, drive.z);
      this.steeringRate +=
        (drive.turn - this.steeringRate) * (1 - Math.exp(-9 * dt));
      this.car.setLinvel(drive, true);
      this.car.setAngvel({ x: 0, y: this.steeringRate, z: 0 }, true);
    } else {
      integrateWalk(this.motion, controls, yaw, dt);
      const movement = {
        x: this.motion.vx * dt,
        y: this.motion.vy * dt,
        z: this.motion.vz * dt,
      };
      this.controller.computeColliderMovement(this.capsule, movement);
      const actual = this.controller.computedMovement();
      const position = this.walker.translation();

      this.walker.setNextKinematicTranslation({
        x: position.x + actual.x,
        y: position.y + actual.y,
        z: position.z + actual.z,
      });
      this.motion.grounded =
        movement.y <= 0 && this.controller.computedGrounded();
      if (actual.y < movement.y - 0.001 && this.motion.vy > 0)
        this.motion.vy = 0;
    }
    this.world.step();
    this.readTransforms();
    if (this.driving) {
      this.impact = Math.max(0, expectedSpeed - this.speed);
      if (this.impact > 3.5) {
        this.world.contactPairsWith(this.car.collider(0), (collider) => {
          const body = collider.parent();
          for (const [id, traffic] of this.traffic)
            if (traffic.handle === body?.handle) this.impactedTrafficId = id;
        });
      }
    }
  }

  /** Arcade momentum feedback for confirmed pedestrian contact. */
  applyPedestrianImpact(count: number) {
    if (!this.driving || count <= 0) return;
    const velocity = this.car.linvel();
    const factor = Math.max(0.65, 1 - 0.12 * count);
    this.car.setLinvel(
      { x: velocity.x * factor, y: velocity.y, z: velocity.z * factor },
      true,
    );
    this.readTransforms();
  }

  obstruction(
    origin: Transform | { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    reach: number,
  ) {
    const hit = this.world.castRay(
      new RAPIER.Ray(origin, dir),
      reach,
      true,
      undefined,
      undefined,
      this.capsule,
      undefined,
      (collider) => !this.pedestrianHandles.has(collider.handle),
    );
    return hit?.timeOfImpact ?? reach;
  }
  cameraLimit(
    origin: { x: number; y: number; z: number },
    direction: { x: number; y: number; z: number },
    distance: number,
  ) {
    const hit = this.world.castRay(
      new RAPIER.Ray(origin, direction),
      distance,
      true,
      RAPIER.QueryFilterFlags.ONLY_FIXED,
    );
    return hit ? Math.max(0.18, hit.timeOfImpact - 0.3) : distance;
  }

  bodyCount() {
    return this.world.bodies.len();
  }

  dispose() {
    this.world.free();
  }

  private readTransforms() {
    const position = this.car.translation();
    this.vehicle.x = position.x;
    this.vehicle.y = Math.max(0, position.y - carCenter);
    this.vehicle.z = position.z;
    this.vehicle.yaw = rotationY(this.car.rotation());
    this.grounded = this.driving || this.motion.grounded;
    if (this.driving) {
      Object.assign(this.player, this.vehicle);
      const velocity = this.car.linvel();
      this.speed = Math.hypot(velocity.x, velocity.z);
    } else {
      const player = this.walker.translation();
      this.player.x = player.x;
      this.player.y = Math.max(0, player.y - capsuleCenter);
      this.player.z = player.z;
      this.player.yaw = this.motion.yaw;
      this.speed = Math.hypot(this.motion.vx, this.motion.vz);
    }
  }
}
