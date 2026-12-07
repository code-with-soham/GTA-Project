import type { GameAction, Settings } from "../types";
import type { ControlFrame } from "./motion";

type EngineCommand =
  | GameAction
  | "vehicle"
  | "camera"
  | "horn"
  | "reload"
  | "nextWeapon"
  | "previousWeapon";
const commands: EngineCommand[] = [
  "pause",
  "map",
  "cheats",
  "weapons",
  "reload",
  "inventory",
  "phone",
  "interact",
  "save",
  "load",
  "vehicle",
  "camera",
  "horn",
];
const controlActions = [
  ...commands,
  "forward",
  "back",
  "left",
  "right",
  "sprint",
  "crouch",
  "jump",
  "lookBehind",
];
const editable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName));

export class Input {
  private readonly abort = new AbortController();
  private readonly held = new Set<string>();
  private readonly downActions = new Map<string, string>();
  private jumped = false;
  private dragging = false;
  private wasLocked = false;
  private readonly movement: ControlFrame = {
    forward: 0,
    right: 0,
    sprint: false,
    crouch: false,
    jump: false,
    handbrake: false,
  };
  paused = true;
  aiming = false;
  firing = false;
  private tapped = false;
  consumeFire() {
    const fire = this.firing || this.tapped;
    this.tapped = false;
    return fire;
  }
  private lookX = 0;
  private lookY = 0;
  private previousPadButtons = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private settings: Settings,
    private action: (command: EngineCommand) => void,
    private activateAudio: () => void,
  ) {
    const options = { signal: this.abort.signal };
    this.changeBindings(settings);
    window.addEventListener(
      "keydown",
      (e) => {
        if (this.paused || editable(e.target) || e.metaKey || e.altKey) return;
        const action = this.downActions.get(e.code);
        if (!action) return;
        if (
          e.ctrlKey &&
          !this.held.has(this.settings.bindings.crouch) &&
          e.code !== this.settings.bindings.crouch
        )
          return;
        e.preventDefault();
        this.held.add(e.code);
        if (e.repeat) return;
        this.activateAudio();
        if (action === "jump") this.jumped = true;
        if (commands.includes(action as EngineCommand))
          this.action(action as EngineCommand);
      },
      options,
    );
    window.addEventListener("keyup", (e) => this.held.delete(e.code), options);
    window.addEventListener(
      "blur",
      () => {
        if (!this.paused) this.action("pause");
        this.clear();
      },
      options,
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden && !this.paused) this.action("pause");
      },
      options,
    );
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), options);
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (this.paused || !e.deltaY) return;
        e.preventDefault();
        this.action(e.deltaY > 0 ? "nextWeapon" : "previousWeapon");
      },
      { ...options, passive: false },
    );
    canvas.addEventListener(
      // Mouse events fire for every button in a chord, including fire while aiming.
      "mousedown",
      (e) => {
        if (this.paused) return;
        if (e.button === 2) {
          this.aiming = true;
        } else if (e.button === 0) {
          this.firing = this.tapped = true;
          this.dragging = true;
        } else {
          return;
        }
        this.activateAudio();
        this.canvas.focus({ preventScroll: true });
        if (!document.pointerLockElement && this.canvas.requestPointerLock) {
          try {
            void this.canvas.requestPointerLock()?.catch(() => {});
          } catch {
            /* Drag look remains available. */
          }
        }
      },
      options,
    );
    window.addEventListener(
      "mouseup",
      (e) => {
        if (e.button === 2) this.aiming = false;
        if (e.button !== 0) return;
        this.firing = false;
        this.dragging = false;
      },
      options,
    );
    window.addEventListener(
      "mousemove",
      (e) => {
        if (
          this.paused ||
          !(
            this.dragging ||
            this.aiming ||
            document.pointerLockElement === this.canvas
          )
        )
          return;
        this.lookX += e.movementX;
        this.lookY += e.movementY;
      },
      options,
    );
    document.addEventListener(
      "pointerlockchange",
      () => {
        const locked = document.pointerLockElement === this.canvas;
        if (this.wasLocked && !locked && !this.paused) this.action("pause");
        this.wasLocked = locked;
      },
      options,
    );
  }

  changeBindings(settings: Settings) {
    this.settings = settings;
    this.downActions.clear();
    for (const name of controlActions) {
      if (settings.bindings[name])
        this.downActions.set(settings.bindings[name], name);
    }
    this.clear();
  }

  private pressed(action: string) {
    return this.held.has(this.settings.bindings[action]);
  }

  controls() {
    const pad = this.gamepad();
    const axis = (value: number) => (Math.abs(value) > 0.16 ? value : 0);
    const jump =
      this.jumped ||
      Boolean(pad?.buttons[0]?.pressed && !(this.previousPadButtons & 1));
    this.jumped = false;
    this.movement.forward = Math.max(
      -1,
      Math.min(
        1,
        Number(this.pressed("forward")) -
          Number(this.pressed("back")) -
          axis(pad?.axes[1] ?? 0),
      ),
    );
    this.movement.right = Math.max(
      -1,
      Math.min(
        1,
        Number(this.pressed("right")) -
          Number(this.pressed("left")) +
          axis(pad?.axes[0] ?? 0),
      ),
    );
    this.movement.sprint =
      this.pressed("sprint") || Boolean(pad?.buttons[10]?.pressed);
    this.movement.crouch = this.pressed("crouch");
    this.movement.jump = jump;
    this.movement.handbrake =
      this.pressed("jump") || Boolean(pad?.buttons[0]?.pressed);
    if (pad) {
      const bits =
        (pad.buttons[0]?.pressed ? 1 : 0) |
        (pad.buttons[3]?.pressed ? 2 : 0) |
        (pad.buttons[2]?.pressed ? 4 : 0);
      if (bits & 2 && !(this.previousPadButtons & 2)) this.action("vehicle");
      if (bits & 4 && !(this.previousPadButtons & 4)) this.action("interact");
      this.previousPadButtons = bits;
    }
    return this.movement;
  }

  private gamepad() {
    try {
      return navigator.getGamepads?.()[0];
    } catch {
      return undefined;
    }
  }

  readLook(dt: number) {
    const pad = this.gamepad();
    const axis = (v: number) => (Math.abs(v) > 0.18 ? v : 0);
    const factor =
      0.0022 * Math.max(0.12, Math.min(3, this.settings.sensitivity));
    const x = this.lookX * factor + axis(pad?.axes[2] ?? 0) * dt * 2.2;
    const y = this.lookY * factor + axis(pad?.axes[3] ?? 0) * dt * 1.5;
    this.lookX = this.lookY = 0;
    return { x, y, behind: this.pressed("lookBehind") };
  }

  clear() {
    this.held.clear();
    this.aiming = this.firing = this.tapped = false;
    this.dragging = this.jumped = false;
    this.lookX = this.lookY = this.previousPadButtons = 0;
  }

  pause(value: boolean) {
    this.paused = value;
    this.clear();
    if (value && document.pointerLockElement === this.canvas)
      document.exitPointerLock();
  }

  dispose() {
    this.pause(true);
    this.abort.abort();
  }
}
