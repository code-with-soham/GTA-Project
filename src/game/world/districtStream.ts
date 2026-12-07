import { planBlock, type BlockPlan } from "./blockPlan";
import { activeBlocks, parcelsFor, type Footprint } from "./layout";

export type BlockRequest = {
  key: string;
  cx: number;
  cz: number;
  detail: number;
  seed: number;
};
type Resident<T> = { detail: number; group: T };
type BlockResult = { request: BlockRequest; plan: BlockPlan };
type Hooks<T> = {
  install: (plan: BlockPlan, near: boolean) => T;
  remove: (group: T) => void;
  request?: (request: BlockRequest) => void;
};

/** The worker can hold one plan, and the render thread can upload one block per tick. */
export class DistrictStream<T> {
  private readonly residents = new Map<string, Resident<T>>();
  private desired = new Map<string, BlockRequest>();
  private awaiting?: BlockRequest;
  private ready?: BlockResult;
  private center = "";
  private closed = false;
  footprints: Footprint[] = [];

  constructor(
    private readonly seed: number,
    private readonly hooks: Hooks<T>,
  ) {}

  get count() {
    return this.residents.size;
  }

  receive(result: BlockResult) {
    if (this.closed || !this.awaiting) return;
    const { key, detail } = result.request;
    if (key !== this.awaiting.key || detail !== this.awaiting.detail) return;
    this.awaiting = undefined;
    if (this.desired.get(key)?.detail === detail) this.ready = result;
  }

  useSynchronousPlanner() {
    this.hooks.request = undefined;
    this.awaiting = undefined;
  }

  update(x: number, z: number, quality: number) {
    if (this.closed) return;
    const radius = quality < 0.35 ? 1 : 2;
    const center = [Math.floor(x / 40), Math.floor(z / 40), radius].join("/");
    if (center !== this.center) {
      this.center = center;
      const cells = activeBlocks(x, z, radius);
      this.desired = new Map(
        cells.map(({ cx, cz, distance }) => {
          const key = cx + "," + cz;
          return [
            key,
            {
              key,
              cx,
              cz,
              detail: distance < 100 ** 2 ? 1 : 0,
              seed: this.seed,
            },
          ];
        }),
      );
      this.footprints = cells.flatMap((c) => parcelsFor(this.seed, c.cx, c.cz));
      for (const [key, resident] of this.residents) {
        if (!this.desired.has(key)) {
          this.hooks.remove(resident.group);
          this.residents.delete(key);
        }
      }
      if (
        this.ready &&
        this.desired.get(this.ready.request.key)?.detail !==
          this.ready.request.detail
      ) {
        this.ready = undefined;
      }
    }
    let installed = false;
    if (this.ready) {
      this.install(this.ready.request, this.ready.plan);
      this.ready = undefined;
      installed = true;
    }
    if (this.awaiting) return;
    for (const req of this.desired.values()) {
      if (this.residents.get(req.key)?.detail === req.detail) continue;
      if (this.hooks.request && this.residents.size > 0) {
        this.awaiting = req;
        this.hooks.request(req);
      } else if (!installed) {
        this.install(req, planBlock(this.seed, req.cx, req.cz, req.detail));
      }
      break;
    }
  }

  private install(req: BlockRequest, plan: BlockPlan) {
    const previous = this.residents.get(req.key);
    const group = this.hooks.install(plan, !!req.detail);
    if (previous) this.hooks.remove(previous.group);
    this.residents.set(req.key, { group, detail: req.detail });
  }

  dispose() {
    this.closed = true;
    this.residents.forEach((c) => this.hooks.remove(c.group));
    this.residents.clear();
    this.desired.clear();
    this.footprints = [];
    this.awaiting = undefined;
    this.ready = undefined;
  }
}
