import {
  hurt,
  recover,
  services,
  type Outcome,
} from "../game/sandbox/recovery";
import { Dispatch } from "../game/police/Dispatch";
import { Combat } from "../game/combat/Combat";
import { weaponById } from "../game/combat/armory";
import { Traffic } from "../game/vehicles/Traffic";
import { PedestrianContacts } from "../game/vehicles/pedestrianContacts";
import { vehicles, isBike } from "../game/vehicles/registry";
import { roadModel } from "../game/vehicles/model";
import { cheats, applyCheat, type Cheat } from "../game/sandbox/cheats";
import * as T from "three";
import type { WebGPURenderer } from "three/webgpu";
import type {
  GameState,
  Settings,
  GameCallbacks,
  PerformanceStats,
} from "../types";
import { qualities } from "../config";
import { createWorld } from "../game/world";
import { createAvatar, createPopulation, disposeActor } from "../game/actors";
import { Physics, initializePhysics } from "./Physics";
import { FixedClock, FrameMonitor, angleDelta } from "./timing";
import { Input } from "./Input";
import { CityAudio } from "./Audio";
type Renderer = T.WebGLRenderer | WebGPURenderer;
async function createRenderer(preference: Settings["backend"]): Promise<{
  renderer: Renderer;
  backend: string;
}> {
  const override = new URLSearchParams(location.search).get("renderer");
  const useWebGPU = override ? override === "webgpu" : preference === "WebGPU";
  if (useWebGPU && navigator.gpu) {
    let candidate: WebGPURenderer | undefined;
    try {
      const { WebGPURenderer } = await import("three/webgpu");
      candidate = new WebGPURenderer({ antialias: true, alpha: false });
      await candidate.init();
      return {
        renderer: candidate,
        backend: "isWebGPUBackend" in candidate.backend ? "WebGPU" : "WebGL 2",
      };
    } catch {
      candidate?.dispose();
    }
  }
  return {
    renderer: new T.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    }),
    backend: "WebGL 2",
  };
}
export class Game {
  private scene = new T.Scene();
  private dispatch = new Dispatch(this.scene);
  private aggression = 0;
  private outcome?: Outcome;
  private recoveryTime = 0;
  private hurtTime = 0;
  get recovering() {
    return !!this.outcome;
  }
  private damage(amount: number) {
    if (amount <= 0 || this.outcome) return;
    hurt(this.state.player, amount);
    this.hurtTime = 0.35;
  }
  private finishEncounter(result: Outcome) {
    this.outcome = result;
    this.recoveryTime = 0;
    this.first = false;
    this.input.clear();
    this.audio.outcome(result === "BUSTED");
    this.publish();
  }
  private respawn() {
    const result = this.outcome!;
    const clean = this.cleanState;
    const next = this.snapshot();
    const fee = recover(next, result);
    this.restore(next);
    this.cleanState = clean;
    this.publish();
    this.callbacks.onRecovery();
    this.callbacks.onNotify(services[result].name + " · $" + fee + " fee");
  }
  private combat = new Combat(this.scene);
  private shoulder = 0;
  private camera = new T.PerspectiveCamera(61, 1, 0.08, 525);
  private clock = new FixedClock();
  private monitor = new FrameMonitor();
  private audio = new CityAudio();
  private physics = new Physics();
  private world: ReturnType<typeof createWorld>;
  private population: ReturnType<typeof createPopulation>;
  private traffic: Traffic;
  private damageCooldown = 0;
  private pedestrianContacts = new PedestrianContacts();
  private contacts = { player: 0, traffic: 0, speedBefore: 0, speedAfter: 0 };
  private targets() {
    return [
      ...this.population.targets(),
      ...this.dispatch.targets(),
      ...this.traffic.driverTargets(),
    ];
  }
  private damageActor = (id: number, amount: number) => {
    if (id >= 200) return this.traffic.damageDriver(id, amount);
    return id >= 100
      ? this.dispatch.damage(id, amount)
      : this.population.damage(id, amount);
  };
  private vehicleContact = (
    id: number,
    speed: number,
    x: number,
    z: number,
    player = false,
  ) => {
    const amount = speed < 2 ? 1 : Math.min(100, Math.round(25 + speed * 7));
    if (!this.damageActor(id, amount)) return false;
    this.population.frighten(x, z, 12);
    if (player) {
      this.contacts.player++;
      this.aggression = 3;
      this.dispatch.report(this.state, 2);
    } else this.contacts.traffic++;
    return true;
  };
  private bankAngle = 0;
  private transition?: { from: T.Vector3; age: number; entering: boolean };
  private playerCar: T.Group;
  private input: Input;
  private prevPlayer = new T.Vector3();
  private prevCar = new T.Vector3();
  private focus = new T.Vector3();
  private direction = new T.Vector3();
  private eye = new T.Vector3();
  private longTasks = 0;
  private longestTaskMs = 0;
  private taskObserver?: PerformanceObserver;
  private tracker: ResizeObserver;
  private running = false;
  private frame = 0;
  private last = 0;
  private elapsed = 0;
  private tick = 0;
  private streaming = 0;
  private pitch = 0.19;
  private yaw = 0;
  private first = false;
  private lastCrouch = false;
  private quality = 0.75;
  private instantFps = 0;
  private lastWeatherSample = 0;
  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onAction("pause");
    this.callbacks.onNotify(
      "Graphics context lost. Save your session and reload.",
    );
  };
  static async create(
    host: HTMLElement,
    state: GameState,
    settings: Settings,
    callbacks: GameCallbacks,
  ) {
    await initializePhysics();
    const avatar = await createAvatar();
    try {
      const { renderer, backend } = await createRenderer(settings.backend);
      return new Game(
        host,
        structuredClone(state),
        settings,
        callbacks,
        renderer,
        backend,
        avatar,
      );
    } catch (err) {
      avatar.dispose();
      throw err;
    }
  }
  private constructor(
    private host: HTMLElement,
    private state: GameState,
    private settings: Settings,
    private callbacks: GameCallbacks,
    private renderer: Renderer,
    private backend: string,
    private avatar: Awaited<ReturnType<typeof createAvatar>>,
  ) {
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Vice Horizon 3D game world");
    host.appendChild(canvas);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    this.world = createWorld(this.scene, state.seed);
    this.population = createPopulation(this.scene, state.seed);
    this.traffic = new Traffic(this.scene, []);
    this.playerCar = roadModel(state.car);
    this.scene.add(avatar.object, this.playerCar);
    this.input = new Input(
      canvas,
      settings,
      (cmd) => {
        if (this.outcome) return;
        if (cmd === "reload") {
          this.combat.startReload(this.state.armory);
        } else if (cmd === "nextWeapon" || cmd === "previousWeapon") {
          if (!this.physics.driving) {
            this.combat.cycle(this.state.armory, cmd === "nextWeapon" ? 1 : -1);
            this.publish();
          }
        } else if (cmd === "vehicle") {
          this.enterOrExit();
        } else if (cmd === "camera") this.first = !this.first;
        else if (cmd === "horn") {
          if (this.physics.driving) this.audio.horn();
        } else callbacks.onAction(cmd);
      },
      () => this.audio.activate(this.settings),
    );
    if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
      this.taskObserver = new PerformanceObserver((list) => {
        if (!this.running) return;
        for (const task of list.getEntries()) {
          this.longTasks++;
          this.longestTaskMs = Math.max(this.longestTaskMs, task.duration);
        }
      });
      this.taskObserver.observe({ type: "longtask" });
    }
    this.tracker = new ResizeObserver(() => this.resize());
    this.tracker.observe(host);
    canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.restore(state);
    this.applySettings(settings);
  }
  equip(id: string) {
    this.combat.select(this.state.armory, id);
    this.publish();
  }
  private enterOrExit() {
    const p = this.physics.player,
      c = this.physics.vehicle;
    const from = new T.Vector3(p.x, p.y, p.z),
      entering = !this.physics.driving;
    if (!this.physics.driving) {
      const target = this.traffic.closest(
        p.x,
        p.z,
        Math.min(4.5, Math.hypot(c.x - p.x, c.z - p.z)),
      );
      if (target) {
        this.syncState();
        const taken = this.traffic.remove(target.id);
        this.physics.syncTraffic([]);
        this.traffic.add({ ...this.state.car, occupied: false, speed: 0 });
        const { occupied, ...next } = taken;
        this.state.car = { ...next, speed: 0 };
        this.replaceModel();
        this.physics.restore(p, { ...next, y: 0 }, true, this.physics.stamina);
        this.cachePrevious();
        if (occupied) {
          this.dispatch.report(this.state, 1);
          this.callbacks.onNotify("Driver reported the takeover.");
        }
        this.transition = { from, entering, age: 0 };
        this.yaw = this.physics.player.yaw;
        this.publish();
        return;
      }
    }
    const message = this.physics.toggleVehicle();
    if (message) this.callbacks.onNotify(message);
    else {
      this.transition = { from, entering, age: 0 };
      this.yaw = this.physics.player.yaw;
      this.publish();
    }
  }
  private replaceModel() {
    disposeActor(this.playerCar);
    this.playerCar = roadModel(this.state.car);
    this.scene.add(this.playerCar);
    this.physics.configure(this.state.car.kind);
    this.bankAngle = 0;
  }
  private resize() {
    const w = Math.max(2, this.host.clientWidth),
      h = Math.max(2, this.host.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(
      Math.min(1.5, devicePixelRatio) * this.monitor.scale,
    );
    this.renderer.setSize(w, h, false);
  }
  applySettings(settings: Settings) {
    this.settings = settings;
    this.input.changeBindings(settings);
    this.audio.apply(settings);
    const i = qualities.indexOf(settings.quality);
    this.quality = i <= 0 ? 0.72 : (i - 1) / 5;
    this.monitor.scale =
      i === 0 ? 0.86 : [0.48, 0.62, 0.78, 0.94, 1.1, 1.25][i - 1];
    this.renderer.shadowMap.enabled = this.quality >= 0.45;
    this.resize();
  }
  private cleanState: GameState | null = null;
  get experimenting() {
    return this.cleanState !== null;
  }
  cheat(code: Cheat) {
    this.cleanState ??= this.snapshot();
    applyCheat(this.state, code);
    this.callbacks.onNotify(cheats[code]);
    this.publish();
  }
  resetCheats() {
    if (this.cleanState) this.restore(this.cleanState);
    this.publish();
  }
  restore(state: GameState) {
    this.cleanState = null;
    this.outcome = undefined;
    this.recoveryTime = this.hurtTime = 0;
    this.pitch = 0.19;
    this.combat.reset();
    this.dispatch.reset();
    this.aggression = 0;
    if (this.state.seed !== state.seed) {
      this.world.dispose();
      this.world = createWorld(this.scene, state.seed);
    }
    this.population.dispose();
    this.population = createPopulation(this.scene, state.seed);
    this.state = structuredClone(state);
    this.physics.syncTraffic([]);
    this.traffic.dispose();
    this.traffic = new Traffic(this.scene, this.state.traffic);
    this.replaceModel();
    this.damageCooldown = 0;
    this.pedestrianContacts.reset();
    this.physics.syncPedestrians([]);
    this.contacts = { player: 0, traffic: 0, speedBefore: 0, speedAfter: 0 };
    this.transition = undefined;
    this.yaw = state.player.yaw;
    this.clock.reset();
    this.input.clear();
    this.avatar.backpack(state.inventory.includes("Backpack worn"));
    this.physics.restore(
      state.player,
      { ...state.car, y: 0 },
      state.inCar,
      state.player.stamina,
    );
    this.world.update(
      state.player.x,
      state.player.z,
      state.minutes,
      0,
      this.quality,
      state.weather,
    );
    this.physics.stream(this.world.colliders(), state.player.x, state.player.z);
    this.cachePrevious();
    this.lastWeatherSample = Math.floor(state.playedSeconds / 240);
    this.updateView(1, 0);
    this.syncState();
  }
  patchProgress(patch: Partial<GameState>) {
    Object.assign(this.state, patch);
    this.avatar.backpack(this.state.inventory.includes("Backpack worn"));
  }
  private cachePrevious() {
    const p = this.physics.player,
      c = this.physics.vehicle;
    this.prevPlayer.set(p.x, p.y, p.z);
    this.prevCar.set(c.x, c.y, c.z);
  }
  private syncState() {
    Object.assign(this.state.player, this.physics.player, {
      stamina: this.physics.stamina,
    });
    const c = this.physics.vehicle;
    Object.assign(this.state.car, {
      x: c.x,
      z: c.z,
      yaw: c.yaw,
      speed: this.physics.driving ? this.physics.speed : 0,
    });
    this.state.inCar = this.physics.driving;
  }
  snapshot() {
    this.syncState();
    return structuredClone({ ...this.state, traffic: this.traffic.snapshot() });
  }
  metrics(): PerformanceStats {
    const stats = this.monitor.statistics(),
      info = this.renderer.info.render as unknown as {
        calls?: number;
        drawCalls?: number;
        triangles: number;
      };
    return {
      fps: this.instantFps,
      averageFps: stats.fps,
      p95Ms: stats.p95,
      onePercentLow: stats.low,
      drawCalls: info.drawCalls ?? info.calls ?? 0,
      triangles: info.triangles,
      bodies: this.physics.bodyCount(),
      npcs: this.population.count() + this.traffic.visibleCount(),
      chunks: this.world.chunkCount(),
      renderer: this.backend,
      scale: this.monitor.scale,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      combat: {
        shots: this.state.armory.shots,
        hits: this.state.armory.hits,
        ...this.population.reactions(),
      },
      position: { x: this.physics.player.x, z: this.physics.player.z },
      people: this.population.inspect(),
      contacts: { ...this.contacts },
      pedestrians: this.population.count(),
      vehicles: this.traffic.visibleCount() + 1,
      officers: this.dispatch.targets().length,
      response: this.dispatch.mode,
      longTasks: this.longTasks,
      longestTaskMs: this.longestTaskMs,
    };
  }
  private publish() {
    const p = this.physics.player,
      c = this.physics.vehicle;
    const target = this.traffic.closest(
      p.x,
      p.z,
      Math.min(4.5, Math.hypot(c.x - p.x, c.z - p.z)),
    );
    this.callbacks.onTick(this.snapshot(), {
      speed: this.physics.driving ? this.physics.speed * 3.6 : 0,
      nearCar: !!target || Math.hypot(p.x - c.x, p.z - c.z) <= 4.5,
      nearbyName: target
        ? vehicles[target.kind].name
        : vehicles[this.state.car.kind].name,
      occupied: target?.occupied,
      outcome: this.outcome,
      hurt: this.hurtTime > 0,
      aiming: this.input.aiming && !this.physics.driving,
      hit: this.combat.hit,
      defeated: this.combat.down,
      reloading: this.combat.reloading,
      response: this.dispatch.mode,
      heading: ((((-this.yaw * 180) / Math.PI) % 360) + 360) % 360,
      fps: this.monitor.statistics().fps,
    });
  }
  pause(value: boolean) {
    this.running = !value;
    this.input.pause(value);
    this.audio.pause(value, this.settings);
    cancelAnimationFrame(this.frame);
    this.clock.reset();
    this.last = 0;
    if (!value) {
      this.renderer.domElement.focus({ preventScroll: true });
      this.frame = requestAnimationFrame(this.draw);
      this.publish();
    }
  }
  private draw = (now: number) => {
    if (!this.running) return;
    const delta = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    this.elapsed += delta;
    this.instantFps = 1 / Math.max(0.001, delta);
    this.monitor.sample(delta);
    if (
      this.settings.quality === "Automatic Adaptive" &&
      this.monitor.adapt()
    ) {
      this.quality = Math.max(0.15, Math.min(1, this.monitor.scale - 0.08));
      this.renderer.shadowMap.enabled = this.quality > 0.48;
      this.resize();
    }
    if (this.outcome) {
      this.recoveryTime += Math.min(delta, 0.1);
      const progress = Math.min(1, this.recoveryTime / 0.85);
      this.avatar.object.rotation.z =
        this.outcome === "WASTED" ? progress * 1.39 : 0;
      this.avatar.object.position.y =
        this.outcome === "WASTED" ? 0.28 * progress : -0.39 * progress;
      if (this.outcome === "BUSTED")
        this.avatar.update(Math.min(0.05, delta), 0, "crouch");
      this.camera.position.y += Math.min(delta, 0.1) * 0.85;
      this.camera.lookAt(this.focus);
      this.renderer.render(this.scene, this.camera);
      if (this.recoveryTime >= 2.8) this.respawn();
      if (this.running) this.frame = requestAnimationFrame(this.draw);
      return;
    }
    const look = this.input.readLook(Math.min(delta, 0.08));
    this.yaw -= look.x;
    this.pitch = T.MathUtils.clamp(this.pitch + look.y, -0.13, 0.81);
    const alpha = this.clock.advance(delta, (dt) => {
      if (this.outcome) return;
      this.hurtTime = Math.max(0, this.hurtTime - dt);
      this.cachePrevious();
      const controls = this.input.controls();
      this.population.update(
        dt,
        this.physics.player.x,
        this.physics.player.z,
        this.quality,
      );
      const trigger = this.input.consumeFire();
      // Project the current look input before resolving attacks, even on catch-up steps.
      if (!this.physics.driving && trigger)
        this.positionCamera(this.physics.player, look.behind);
      const shots = this.state.armory.shots;
      const hit = this.combat.tick(
        dt,
        trigger,
        this.state.armory,
        this.yaw,
        this.pitch,
        this.camera,
        this.physics,
        this.population,
        trigger ? this.targets() : [],
        this.damageActor,
        (g) => this.audio.strike(g),
      );
      this.aggression = Math.max(0, this.aggression - dt);
      if (shots !== this.state.armory.shots) {
        this.aggression = 3;
        if (hit || weaponById.get(this.state.armory.selected)!.capacity)
          this.dispatch.report(this.state, hit ? 2 : 1);
      }
      const response = this.dispatch.update(
        dt,
        this.state,
        this.physics,
        this.aggression > 0,
      );
      this.damage(response.damage * (this.physics.driving ? 0.3 : 1));
      if (this.state.player.health <= 0 || response.busted) {
        this.finishEncounter(
          this.state.player.health <= 0 ? "WASTED" : "BUSTED",
        );
        return;
      }
      this.lastCrouch = controls.crouch;
      const p = this.physics.player,
        c = this.physics.vehicle;
      const targets = this.targets();
      const priorTrafficContacts = this.contacts.traffic;
      const near = this.traffic.update(
        dt,
        p.x,
        p.z,
        this.state.playedSeconds,
        this.quality,
        c.x,
        c.z,
        this.state.wanted,
        targets,
        this.vehicleContact,
      );
      this.physics.syncTraffic(near);
      this.physics.syncPedestrians(
        priorTrafficContacts === this.contacts.traffic
          ? targets
          : this.targets(),
      );
      if (this.physics.driving && this.state.car.health <= 0) {
        controls.forward = 0;
        controls.handbrake = true;
      }
      this.bankAngle = T.MathUtils.damp(
        this.bankAngle,
        this.physics.driving && isBike(this.state.car.kind)
          ? controls.right * Math.min(0.38, this.physics.speed * 0.018)
          : 0,
        6,
        dt,
      );
      const beforeVehicle = this.physics.driving
        ? { ...this.physics.vehicle }
        : undefined;
      this.physics.step(
        controls,
        this.yaw,
        dt,
        this.state.weather === "rain" ? 0.67 : 1,
      );
      if (beforeVehicle) {
        const after = this.physics.vehicle;
        const motionSpeed =
          Math.hypot(after.x - beforeVehicle.x, after.z - beforeVehicle.z) / dt;
        const contacts = this.pedestrianContacts.update(
          beforeVehicle,
          after,
          vehicles[this.state.car.kind],
          targets,
          motionSpeed,
        );
        let affected = 0;
        for (const id of contacts)
          if (this.vehicleContact(id, motionSpeed, after.x, after.z, true))
            affected++;
        if (affected) {
          this.contacts.speedBefore = this.physics.speed;
          this.physics.applyPedestrianImpact(affected);
          this.contacts.speedAfter = this.physics.speed;
          this.physics.syncPedestrians(this.targets());
        }
      } else {
        this.pedestrianContacts.reset();
      }
      this.damageCooldown -= dt;
      if (this.physics.impact > 3.5 && this.damageCooldown <= 0) {
        const loss = Math.round(Math.min(75, this.physics.impact * 2.4));
        this.state.car.health = Math.max(0, this.state.car.health - loss);
        this.traffic.damage(this.physics.impactedTrafficId, loss);
        if (loss >= 25) this.damage(Math.round(loss * 0.28));
        this.damageCooldown = 0.55;
        this.callbacks.onNotify(
          this.state.car.health
            ? "Collision · vehicle condition " +
                Math.ceil(this.state.car.health) +
                "%"
            : "Engine disabled · leave the vehicle",
        );
      }
      this.state.playedSeconds += dt;
      this.state.minutes = (this.state.minutes + dt * 0.52) % 1440;
      if (
        this.physics.driving &&
        Math.abs(look.x) < 0.001 &&
        this.physics.speed > 1
      )
        this.yaw +=
          angleDelta(this.yaw, this.physics.vehicle.yaw) *
          (1 - Math.exp(-dt * 3));
    });
    const p = this.physics.player;
    if (p.x > 125 || Math.abs(p.z) > 7600 || p.x < -7600) {
      this.syncState();
      const safe = {
        ...this.state.player,
        x: Math.min(88, Math.max(-7500, p.x)),
        z: T.MathUtils.clamp(p.z, -7500, 7500),
        y: 0.02,
      };
      this.physics.restore(
        safe,
        this.physics.driving ? { ...safe, y: 0 } : this.physics.vehicle,
        this.physics.driving,
        safe.stamina,
      );
      this.cachePrevious();
      this.callbacks.onNotify(
        "City limits reached. Returned to the nearest street.",
      );
    }
    const weatherInterval = Math.floor(this.state.playedSeconds / 240);
    if (weatherInterval !== this.lastWeatherSample) {
      this.lastWeatherSample = weatherInterval;
      this.state.weather = (
        ["clear", "cloudy", "rain", "fog", "storm"] as const
      )[(weatherInterval + this.state.seed) % 5];
    }
    this.world.update(
      p.x,
      p.z,
      this.state.minutes,
      Math.min(delta, 0.1),
      this.quality,
      this.state.weather,
    );
    this.streaming += delta;
    if (this.streaming > 0.16) {
      this.physics.stream(this.world.colliders(), p.x, p.z);
      this.streaming = 0;
    }
    this.updateView(alpha, Math.min(delta, 0.1), look.behind);
    this.audio.update(
      this.physics.speed,
      this.physics.driving,
      this.physics.grounded,
      p.x,
      this.state.weather === "rain" || this.state.weather === "storm",
    );
    this.renderer.render(this.scene, this.camera);
    this.tick += delta;
    if (this.tick > 0.14) {
      this.tick = 0;
      this.publish();
    }
    if (this.running) this.frame = requestAnimationFrame(this.draw);
  };
  private updateView(alpha: number, dt: number, behind = false) {
    const p = this.physics.player,
      c = this.physics.vehicle;
    this.avatar.object.position
      .set(p.x, p.y, p.z)
      .lerp(this.prevPlayer, 1 - alpha);
    this.avatar.object.rotation.y = p.yaw;
    this.playerCar.position.set(c.x, c.y, c.z).lerp(this.prevCar, 1 - alpha);
    this.playerCar.rotation.y = c.yaw;
    this.playerCar.rotation.z = this.bankAngle;
    const riding = this.physics.driving && isBike(this.state.car.kind);
    this.avatar.object.visible =
      (!this.physics.driving || riding) && !this.first;
    this.avatar.object.rotation.z = riding ? this.bankAngle : 0;
    if (riding) this.avatar.object.position.y += 0.34;
    const weapon = weaponById.get(this.state.armory.selected)!;
    const aiming = this.input.aiming && !this.physics.driving;
    this.avatar.equip(this.physics.driving ? 0 : weapon.group);
    if (aiming || this.combat.kick > 0)
      this.avatar.object.rotation.y = this.yaw;
    this.avatar.update(
      dt,
      this.physics.speed,
      this.physics.driving
        ? "drive"
        : !this.physics.grounded
          ? "air"
          : this.lastCrouch
            ? "crouch"
            : "stand",
      !this.physics.driving &&
        weapon.capacity > 0 &&
        (aiming || this.combat.kick > 0),
      this.combat.kick,
    );
    if (this.transition) {
      const t = this.transition;
      t.age += dt;
      const progress = Math.min(1, t.age / 0.38);
      const blend = progress * progress * (3 - 2 * progress);
      this.avatar.object.visible = !this.first;
      this.avatar.object.position.lerp(t.from, 1 - blend);
      this.avatar.object.position.y += Math.sin(progress * Math.PI) * 0.11;
      this.avatar.object.rotation.z +=
        Math.sin(progress * Math.PI) * (t.entering ? 0.16 : -0.16);
      if (progress >= 1) this.transition = undefined;
    }
    this.playerCar.visible = !(this.first && this.physics.driving && !riding);
    this.shoulder = T.MathUtils.damp(
      this.shoulder,
      aiming && !this.first ? 0.67 : 0,
      12,
      dt,
    );
    this.positionCamera(
      this.physics.driving
        ? this.playerCar.position
        : this.avatar.object.position,
      behind,
    );
  }
  private positionCamera(
    position: { x: number; y: number; z: number },
    behind = false,
  ) {
    const yaw = this.yaw + (behind ? Math.PI : 0);
    this.focus.set(
      position.x,
      position.y +
        (this.physics.driving ? 1.05 : this.lastCrouch ? 1.12 : 1.49),
      position.z,
    );
    this.direction.set(
      Math.sin(yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(yaw) * Math.cos(this.pitch),
    );
    if (this.first) {
      this.camera.position.copy(this.focus);
      if (this.physics.driving) {
        this.camera.position.y += 0.12;
        this.camera.position.addScaledVector(this.direction, -0.53);
      }
      this.eye.copy(this.camera.position).addScaledVector(this.direction, -5);
      this.camera.lookAt(this.eye);
    } else {
      const distance = this.physics.cameraLimit(
        this.focus,
        this.direction,
        this.physics.driving ? 6.8 : 3.9 - this.shoulder * 2.25,
      );
      this.camera.position
        .copy(this.focus)
        .addScaledVector(this.direction, distance);
      // Slide the eye to the shoulder while keeping the original aim point in view.
      this.camera.position.x += Math.cos(yaw) * this.shoulder;
      this.camera.position.z -= Math.sin(yaw) * this.shoulder;
      this.eye.copy(this.focus).addScaledVector(this.direction, -4);
      this.camera.lookAt(this.eye);
    }
  }
  dispose() {
    this.pause(true);
    this.tracker.disconnect();
    this.taskObserver?.disconnect();
    this.renderer.domElement.removeEventListener(
      "webglcontextlost",
      this.onContextLost,
    );
    this.input.dispose();
    this.audio.dispose();
    this.physics.dispose();
    this.traffic.dispose();
    this.dispatch.dispose();
    this.combat.dispose();
    this.avatar.dispose();
    this.population.dispose();
    this.world.dispose();
    disposeActor(this.playerCar);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
