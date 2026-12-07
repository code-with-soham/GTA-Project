import { useRef, useState } from "react";
import { Download, Upload, Trash2, Save, FolderOpen, Plus } from "lucide-react";
import { saves, encode, decode } from "../persistence/saves";
import type { GameState } from "../types";
export function SavePanel({
  active,
  slot,
  load,
  fresh,
  save,
  onCurrentDeleted,
  notify,
}: {
  active: boolean;
  slot: number;
  load: (s: GameState, n: number) => void;
  fresh: (n: number) => void;
  save: (n: number) => void;
  onCurrentDeleted: () => void;
  notify: (s: string) => void;
}) {
  const [, refresh] = useState(0),
    [target, setTarget] = useState(slot),
    upload = useRef<HTMLInputElement>(null);
  const update = () => refresh((n) => n + 1);
  function remove(n: number) {
    const current = active && n === slot;
    const question = current
      ? "End this session and delete slot " + n + " and its backup?"
      : "Delete slot " + n + " and its backup?";
    if (!confirm(question)) return;
    try {
      saves.clear(n);
      if (current) onCurrentDeleted();
      else update();
      notify("Slot deleted.");
    } catch {
      notify("Browser storage is unavailable.");
    }
  }
  return (
    <>
      <div className="slot-list">
        {[1, 2, 3].map((n) => {
          const v = saves.read(n);
          return (
            <div className="slot" key={n}>
              <div className="slot-icon">{v ? <FolderOpen /> : <Plus />}</div>
              <div className="slot-copy">
                <small>
                  SLOT 0{n}
                  {active && n === slot ? " · CURRENT" : ""}
                </small>
                <strong>
                  {v ? "Vice Horizon · Free roam" : "Empty slot"}
                </strong>
                <small>
                  {v
                    ? (v.recovered ? "Recovered backup · " : "") +
                      new Date(v.date).toLocaleString()
                    : "Available for a new game"}
                </small>
              </div>
              <div className="slot-actions">
                {v ? (
                  <button onClick={() => load(v.state, n)}>Load</button>
                ) : (
                  <button onClick={() => fresh(n)}>New game</button>
                )}
                {active && (
                  <button
                    aria-label={"Save to slot " + n}
                    onClick={() => {
                      if (
                        !v ||
                        n === slot ||
                        confirm("Replace the save in slot " + n + "?")
                      ) {
                        save(n);
                        update();
                      }
                    }}
                  >
                    <Save size={15} />
                  </button>
                )}
                {v && (
                  <button
                    aria-label={"Delete slot " + n}
                    onClick={() => remove(n)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="transfer">
        <label>
          Transfer{" "}
          <select
            aria-label="Transfer slot"
            value={target}
            onChange={(e) => setTarget(+e.target.value)}
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                Slot 0{n}
              </option>
            ))}
          </select>
        </label>
        <button
          className="smallbtn"
          disabled={!saves.read(target)}
          onClick={() => {
            const s = saves.read(target);
            if (!s) return;
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([encode(s.state)], { type: "application/json" }),
            );
            a.download = "vice-slot-" + target + ".json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 500);
          }}
        >
          <Download size={14} /> Export
        </button>
        <button className="smallbtn" onClick={() => upload.current?.click()}>
          <Upload size={14} /> Import
        </button>
      </div>
      <input
        hidden
        type="file"
        accept=".json,application/json"
        ref={upload}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            if (file.size > 250000) throw Error("File exceeds 250 KB.");
            const v = decode(await file.text());
            if (
              saves.read(target) &&
              !confirm(
                active && slot === target
                  ? "Replace this session and its save with the imported game?"
                  : "Replace slot " + target + " with this import?",
              )
            )
              return;
            saves.write(target, v.state);
            if (active && slot === target) {
              load(v.state, target);
              return;
            }
            update();
            notify("Save imported. Select Load to play.");
          } catch (err) {
            notify(err instanceof Error ? err.message : "Import failed.");
          }
        }}
      />
    </>
  );
}
