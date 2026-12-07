import { planBlock } from "../game/world/blockPlan";

self.onmessage = ({
  data,
}: MessageEvent<{
  key: string;
  seed: number;
  cx: number;
  cz: number;
  detail: number;
  epoch: number;
}>) => {
  const plan = planBlock(data.seed, data.cx, data.cz, data.detail);
  const transfer = Object.values(plan.batches).map(
    (buffer) => buffer.buffer as ArrayBuffer,
  );
  self.postMessage({ key: data.key, epoch: data.epoch, plan }, { transfer });
};
