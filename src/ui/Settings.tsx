import { useState } from "react";
import type { Settings } from "../types";
import { defaultSettings, keyLabel, qualities } from "../config";
export function SettingsPanel({
  s,
  apply,
  initialTab = "Display",
}: {
  s: Settings;
  initialTab?: string;
  apply: (v: Settings) => void;
}) {
  const [tab, setTab] = useState(initialTab),
    [capture, setCapture] = useState<string | null>(null),
    [warning, setWarning] = useState("");
  const range = (
    title: string,
    key: "volume" | "music" | "sensitivity",
    max: number,
  ) => (
    <label className="setting">
      <span>{title}</span>
      <input
        aria-label={title}
        type="range"
        min={key === "sensitivity" ? 0.15 : 0}
        max={max}
        step=".05"
        value={s[key]}
        onChange={(e) => apply({ ...s, [key]: +e.target.value })}
      />
      <output>{Math.round(s[key] * 100)}%</output>
    </label>
  );
  return (
    <>
      <div className="tabs">
        {["Display", "Audio", "Controls"].map((t) => (
          <button
            key={t}
            className={t === tab ? "chosen" : ""}
            onClick={() => {
              setTab(t);
              setCapture(null);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Display" && (
        <>
          <label className="setting">
            <span>Rendering API on next launch</span>
            <select
              value={s.backend}
              onChange={(e) =>
                apply({ ...s, backend: e.target.value as Settings["backend"] })
              }
            >
              <option>WebGL 2</option>
              <option>WebGPU</option>
            </select>
          </label>
          <label className="setting">
            <span>Graphics quality</span>
            <select
              value={s.quality}
              onChange={(e) =>
                apply({ ...s, quality: e.target.value as Settings["quality"] })
              }
            >
              {qualities.map((q) => (
                <option key={q}>{q}</option>
              ))}
            </select>
          </label>
          <label className="setting">
            <span>Reduce interface motion</span>
            <input
              type="checkbox"
              checked={s.reducedMotion}
              onChange={(e) => apply({ ...s, reducedMotion: e.target.checked })}
            />
          </label>
        </>
      )}
      {tab === "Audio" && (
        <>
          {range("Master volume", "volume", 1)}
          {range("Music volume", "music", 1)}
          <label className="setting">
            <span>Mute all audio</span>
            <input
              type="checkbox"
              checked={s.muted}
              onChange={(e) => apply({ ...s, muted: e.target.checked })}
            />
          </label>
        </>
      )}
      {tab === "Controls" && (
        <>
          {range("Look sensitivity", "sensitivity", 2)}
          <div className="bindings">
            {Object.entries(s.bindings).map(([action, key]) => (
              <label key={action}>
                <span>{action.replace(/([A-Z])/g, " $1")}</span>
                <button
                  onClick={() => {
                    setCapture(action);
                    setWarning("");
                  }}
                  onKeyDown={(e) => {
                    if (capture !== action) return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.code === "Escape") {
                      setCapture(null);
                      return;
                    }
                    if (
                      Object.entries(s.bindings).some(
                        ([a, c]) => a !== action && c === e.code,
                      )
                    ) {
                      setWarning("That key is already assigned.");
                      return;
                    }
                    apply({
                      ...s,
                      bindings: { ...s.bindings, [action]: e.code },
                    });
                    setCapture(null);
                  }}
                >
                  {capture === action ? "Press a key" : keyLabel(key)}
                </button>
              </label>
            ))}
          </div>
          {warning && <p role="status">{warning}</p>}
          <button
            className="smallbtn"
            onClick={() => {
              apply({ ...s, bindings: { ...defaultSettings.bindings } });
              setCapture(null);
            }}
          >
            Restore default keys
          </button>
        </>
      )}
    </>
  );
}
