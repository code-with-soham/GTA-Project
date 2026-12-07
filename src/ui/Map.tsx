import { services } from "../game/sandbox/recovery";
import { useId } from "react";
import { CarFront, Navigation2 } from "lucide-react";
import type { GameState } from "../types";
import { parcelsFor } from "../game/world/layout";
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
export function StreetMap({
  s,
  mini = false,
}: {
  s: GameState;
  mini?: boolean;
}) {
  const id = useId().replaceAll(":", "");
  const p = s.player;
  const w = mini ? 120 : 450,
    h = mini ? 120 : 260;
  const centerX = mini ? p.x : clamp(p.x, -7500, 80),
    centerZ = mini ? p.z : Math.abs(p.z + 54) < 140 ? -54 : p.z;
  const l = centerX - w / 2,
    t = centerZ - h / 2,
    r = l + w,
    b = t + h;
  const roads: number[] = [],
    cross: number[] = [];
  for (let x = Math.floor(l / 80) * 80; x <= r + 80; x += 80)
    if (x < 125) roads.push(x);
  for (let z = Math.floor(t / 80) * 80; z <= b + 80; z += 80) cross.push(z);
  return (
    <svg
      className={mini ? "minimap" : "streetmap"}
      viewBox={[l, t, w, h].join(" ")}
      role="img"
      aria-label={mini ? "Live minimap" : "Map of Vice Horizon"}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
          <path
            d="M 8 0 L 0 0 0 8"
            fill="none"
            stroke="#abdaaa"
            opacity=".08"
            strokeWidth=".5"
          />
        </pattern>
      </defs>
      <rect x={l} y={t} width={w} height={h} fill="#313d3c" />
      <rect
        x={125}
        y={t}
        width={Math.max(0, r - 125)}
        height={h}
        fill="#2c5359"
      />
      <rect x={111} y={t} width="14" height={h} fill="#7a8068" />
      {roads.flatMap((x) =>
        cross.flatMap((z) =>
          parcelsFor(s.seed, Math.floor(x / 80), Math.floor(z / 80)).map(
            (v, i) => (
              <rect
                key={x + "-" + z + "-" + i}
                x={v.x - v.hx}
                y={v.z - v.hz}
                width={v.hx * 2}
                height={v.hz * 2}
                fill="#485652"
                stroke="#5b6860"
                strokeWidth=".6"
              />
            ),
          ),
        ),
      )}
      {roads.map((x) => (
        <path
          key={x}
          d={`M ${x} ${t} V${b}`}
          stroke="#78817a"
          strokeWidth="7"
        />
      ))}
      {cross.map((z) => (
        <path
          key={z}
          d={`M ${l} ${z} H${Math.min(111, r)}`}
          stroke="#78817a"
          strokeWidth="7"
        />
      ))}
      <rect x={l} y={t} width={w} height={h} fill={"url(#" + id + ")"} />
      {!mini && (
        <>
          <text
            x={l + 10}
            y={t + 19}
            fill="#b9c2b0"
            fontSize="6"
            letterSpacing="2"
          >
            OCEAN DRIVE
          </text>
          {r > 175 && (
            <text
              x="149"
              y={centerZ + 24}
              fill="#84b1af"
              fontStyle="italic"
              fontSize="7"
              transform={`rotate(-83 149 ${centerZ + 24})`}
            >
              Atlantic Ocean
            </text>
          )}
        </>
      )}
      {Object.entries(services).map(([kind, v]) => (
        <g key={kind} transform={`translate(${v.x},${v.z})`}>
          <circle r="4.2" fill={kind === "WASTED" ? "#bf5649" : "#4279a8"} />
          <text textAnchor="middle" y="2" fontSize="6" fill="#fff">
            {kind === "WASTED" ? "+" : "P"}
          </text>
          {!mini && (
            <text x="6" y="2" fontSize="5" fill="#fff">
              {v.name}
            </text>
          )}
        </g>
      ))}
      {!mini && (
        <g transform={`translate(${s.car.x},${s.car.z})`}>
          <circle r="4" fill="#90d5c6" />
        </g>
      )}
      <g
        transform={`translate(${p.x},${p.z}) rotate(${(-p.yaw * 180) / Math.PI})`}
      >
        <path
          d={mini ? "M0 -5 3.8 4 0 2.3 -3.8 4Z" : "M0 -6 4.8 5 0 3 -4.8 5Z"}
          fill="#ffffff"
          stroke="#182322"
          strokeWidth="1"
        />
      </g>
    </svg>
  );
}
export const MapLegend = () => (
  <div className="map-legend">
    <span>
      <Navigation2 size={14} /> Player
    </span>
    <span>
      <CarFront size={15} /> Current vehicle
    </span>
  </div>
);
