import { weaponById } from "../game/combat/armory";
import { vehicles } from "../game/vehicles/registry";
import {
  CarFront,
  Star,
  Heart,
  MapPin,
  Pause,
  Shield,
  Zap,
} from "lucide-react";
import { useLive } from "./store";
import { StreetMap } from "./Map";
import { clockLabel, keyLabel } from "../config";
import type { Settings } from "../types";
export function Hud({
  settings,
  open,
}: {
  settings: Settings;
  open: (v: "pause" | "map") => void;
}) {
  const { state: s, telemetry: t } = useLive(),
    b = settings.bindings;
  const weapon = weaponById.get(s.armory.selected)!;
  return (
    <div className="hud">
      {t.outcome && (
        <div className="outcome" role="status">
          <strong>{t.outcome}</strong>
          <span>
            {t.outcome === "WASTED" ? "Ocean Hospital" : "Harbor Police"}
          </span>
        </div>
      )}
      {!t.outcome && (t.hurt || s.player.health <= 25) && (
        <div className="damage-edge" />
      )}
      <div className="heat" aria-label={s.wanted + " wanted stars"}>
        {s.wanted > 0 && <small>{t.response}</small>}
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            size={17}
            fill={n <= s.wanted ? "currentColor" : "none"}
            opacity={n <= s.wanted ? 1 : 0.48}
          />
        ))}
      </div>
      <div className="hudtop">
        <span>{clockLabel(s.minutes)}</span>
        <b>${s.money.toLocaleString()}</b>
        <button aria-label="Pause game" onClick={() => open("pause")}>
          <Pause size={17} />
        </button>
      </div>
      {!s.inCar && (
        <div className="weapon-hud">
          <kbd>{keyLabel(b.weapons)}</kbd> {weapon.name}
          {weapon.capacity > 0 && (
            <small>
              {t.reloading
                ? "Reloading"
                : s.armory.ammo[weapon.id].loaded +
                  " / " +
                  s.armory.ammo[weapon.id].reserve}
            </small>
          )}
        </div>
      )}
      {!s.inCar && (t.aiming || t.hit) && (
        <div
          className={"reticle" + (t.hit ? " hit" : "")}
          aria-label={t.hit ? "Hit confirmed" : "Aim reticle"}
        >
          {t.hit ? "×" : "+"}
        </div>
      )}
      {t.defeated && <small className="down-feedback">Down</small>}
      <div className="compass">
        {
          ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
            Math.round(t.heading / 45) % 8
          ]
        }{" "}
        <i /> {Math.round(t.heading)}°
      </div>
      <div className="hud-map">
        <button
          className="radar"
          aria-label="Open world map"
          onClick={() => open("map")}
        >
          <StreetMap s={s} mini />
          <em>N</em>
        </button>
        <div className="vitals">
          {(
            [
              [Heart, s.player.health],
              [Shield, s.player.armor],
              [Zap, s.player.stamina],
            ] as const
          ).map(([Icon, v], i) => (
            <span
              key={i}
              aria-label={
                ["Health", "Armor", "Stamina"][i] + " " + Math.round(v)
              }
            >
              <Icon size={10} />
              <i>
                <b style={{ width: v + "%" }} />
              </i>
            </span>
          ))}
        </div>
        <span className="hud-street">
          <MapPin size={12} /> Ocean Drive
        </span>
      </div>
      <div className="hud-help">
        {s.inCar ? (
          <>
            <kbd>{keyLabel(b.vehicle)}</kbd> Exit vehicle
          </>
        ) : t.nearCar ? (
          <>
            <kbd>{keyLabel(b.vehicle)}</kbd>{" "}
            {t.occupied ? "Take vehicle" : "Enter car"} · {t.nearbyName}
          </>
        ) : (
          <>
            <kbd>
              {keyLabel(b.forward)} {keyLabel(b.left)} {keyLabel(b.back)}{" "}
              {keyLabel(b.right)}
            </kbd>{" "}
            Move <i /> Click to look
          </>
        )}
      </div>
      {s.inCar && (
        <div className="speedo">
          <CarFront size={17} />
          <strong>{Math.round(t.speed)}</strong>
          <small>
            KM/H · {vehicles[s.car.kind].name} · {Math.ceil(s.car.health)}%
            condition
          </small>
        </div>
      )}
    </div>
  );
}
