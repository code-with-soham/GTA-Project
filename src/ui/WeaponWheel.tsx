import { useState } from "react";
import {
  Hand,
  Club,
  Hexagon,
  Aperture,
  Layers,
  SlidersHorizontal,
  ArrowUpRight,
  Crosshair,
  Disc3,
  Sparkles,
} from "lucide-react";
import {
  classes,
  weaponById,
  weapons,
  type Armory,
} from "../game/combat/armory";
const marks = [
  Hand,
  Club,
  Hexagon,
  Aperture,
  Layers,
  SlidersHorizontal,
  ArrowUpRight,
  Crosshair,
  Disc3,
  Sparkles,
];
export function WeaponWheel({
  armory,
  choose,
}: {
  armory: Armory;
  choose: (id: string) => void;
}) {
  const current = weaponById.get(armory.selected)!;
  const [group, setGroup] = useState(current.group);
  return (
    <div className="wheel-layout">
      <div className="weapon-ring" aria-label="Weapon categories">
        <div className="wheel-center">
          <small>EQUIPPED</small>
          <strong>{current.name}</strong>
        </div>
        {classes.map((c, i) => {
          const theta = (2 * Math.PI * i) / classes.length;
          const Icon = marks[i];
          return (
            <button
              key={c}
              title={c}
              aria-label={c}
              aria-pressed={i === group}
              onClick={() => setGroup(i)}
              style={{
                left: 50 + 39 * Math.sin(theta) + "%",
                top: 50 - 39 * Math.cos(theta) + "%",
              }}
            >
              <Icon size={20} />
              <span>{c}</span>
            </button>
          );
        })}
      </div>
      <div className="weapon-choices">
        <h3>{classes[group]}</h3>
        {weapons
          .filter((w) => w.group === group)
          .map((w) => (
            <button key={w.id} onClick={() => choose(w.id)}>
              <strong>{w.name}</strong>
              <small>
                {w.capacity
                  ? armory.ammo[w.id].loaded + " / " + armory.ammo[w.id].reserve
                  : "Close range"}
              </small>
            </button>
          ))}
      </div>
    </div>
  );
}
