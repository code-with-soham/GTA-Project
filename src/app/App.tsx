import { WeaponWheel } from "../ui/WeaponWheel";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  UserRound,
  BriefcaseBusiness,
  Terminal,
  ChevronRight,
  Disc3,
  Keyboard,
  Headphones,
  FolderOpen,
  HardDrive,
  Map as MapIcon,
  MapPin,
  Play,
  RadioTower,
  Settings2,
  Sun,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import type { Game } from "../engine/Game";
import type { GameAction, GameState, Settings } from "../types";
import { saves } from "../persistence/saves";
import { clockLabel, newGame } from "../config";
import { cheats, type Cheat } from "../game/sandbox/cheats";
import { useLive } from "../ui/store";
import { Hud } from "../ui/Hud";
import { StreetMap, MapLegend } from "../ui/Map";
import { Radio } from "../ui/Radio";
import { SettingsPanel } from "../ui/Settings";
import { SavePanel } from "../ui/Saves";
type Screen =
  | "home"
  | "play"
  | "pause"
  | "map"
  | "character"
  | "cheats"
  | "controls"
  | "audio"
  | "settings"
  | "saves"
  | "weapons"
  | "inventory"
  | "phone"
  | "loading";
const titles: Record<string, string> = {
  pause: "Game paused",
  map: "World map",
  character: "Character customization",
  cheats: "Cheat codes",
  controls: "Controls",
  audio: "Audio settings",
  settings: "Settings",
  saves: "Saved games",
  inventory: "Inventory",
  weapons: "Weapon wheel",
  phone: "Smartphone",
};
const Brand = () => (
  <div className="brand">
    <svg viewBox="0 0 53 39" aria-hidden>
      <path
        d="M1 6h9l12 25-5 6zM14 6h9l5 11L40 1h11L27 34z"
        fill="currentColor"
      />
    </svg>
    <b>
      PROJECT <em>VICE</em>
    </b>
  </div>
);
export default function App() {
  const initialSave = useRef<ReturnType<typeof saves.read>>(null),
    initialSlot = useRef(1),
    init = useRef(false);
  if (!init.current) {
    const latest = [1, 2, 3]
      .map((n) => ({ n, v: saves.read(n) }))
      .filter((x) => x.v)
      .sort((a, b) => b.v!.date.localeCompare(a.v!.date))[0];
    if (latest) {
      initialSave.current = latest.v;
      initialSlot.current = latest.n;
    }
    init.current = true;
  }
  const [screen, setScreen] = useState<Screen>("home"),
    [scene, setScene] = useState<GameState>(
      () => initialSave.current?.state ?? newGame(),
    ),
    [slot, setSlot] = useState(initialSlot.current),
    [settings, setSettings] = useState<Settings>(() => saves.settings()),
    [toast, setToast] = useState(""),
    [hasSave, setHasSave] = useState(!!initialSave.current);
  const host = useRef<HTMLDivElement>(null),
    game = useRef<Game | null>(null),
    screenRef = useRef<Screen>("home"),
    slotRef = useRef(slot),
    options = useRef(settings),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    busy = useRef(false),
    mounted = useRef(true),
    modal = useRef<HTMLElement>(null),
    playButton = useRef<HTMLButtonElement>(null);
  const notify = useCallback((s: string) => {
    setToast(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3700);
  }, []);
  const go = useCallback((s: Screen) => {
    screenRef.current = s;
    setScreen(s);
  }, []);
  const storeSlot = (n: number) => {
    slotRef.current = n;
    setSlot(n);
  };
  const save = useCallback(
    (n: number, loud = true) => {
      if (!game.current || game.current.recovering) return;
      if (game.current.experimenting) {
        if (loud) notify("Cheat session · reset cheats to resume saving.");
        return;
      }
      try {
        saves.write(n, game.current.snapshot());
        initialSave.current = saves.read(n);
        storeSlot(n);
        setHasSave(true);
        if (loud) notify("Game saved to slot 0" + n + ".");
      } catch {
        notify(
          "Browser storage is unavailable or full. Your live session is still open.",
        );
      }
    },
    [notify],
  );
  const show = useCallback(
    (s: Screen) => {
      if (busy.current) return;
      game.current?.pause(true);
      if (game.current) setScene(game.current.snapshot());
      go(s);
    },
    [go],
  );
  const back = useCallback(() => {
    if (busy.current) return;
    if (game.current) {
      go("play");
      game.current.pause(false);
    } else {
      initialSave.current = saves.read(slotRef.current);
      setHasSave(!!initialSave.current);
      if (initialSave.current) setScene(initialSave.current.state);
      go("home");
    }
  }, [go]);
  function apply(s: Settings) {
    options.current = s;
    setSettings(s);
    game.current?.applySettings(s);
    try {
      saves.preferences(s);
    } catch {
      notify("Settings applied for this session.");
    }
  }
  function action(a: GameAction) {
    if (a === "save") save(slotRef.current);
    else if (a === "load") {
      const v = saves.read(slotRef.current);
      if (v) {
        game.current?.restore(v.state);
        notify("Quick save loaded.");
      } else notify("This slot is empty.");
    } else if (a !== "interact") show(a);
  }
  async function launch(state: GameState, n: number) {
    if (busy.current || !host.current) return;
    busy.current = true;
    go("loading");
    setToast("");
    storeSlot(n);
    try {
      if (game.current) game.current.restore(state);
      else {
        const { Game } = await import("../engine/Game");
        const created = await Game.create(
          host.current,
          state,
          options.current,
          {
            onTick: (s, telemetry) => {
              useLive.setState({ state: s, telemetry });
            },
            onNotify: notify,
            onRecovery: () => save(slotRef.current, false),
            onAction: action,
          },
        );
        if (!mounted.current) {
          created.dispose();
          return;
        }
        game.current = created;
      }
      go("play");
      game.current.pause(false);
      if (!saves.read(n)) save(n, false);
    } catch (e) {
      go("home");
      notify(
        "Could not start the city. " +
          (e instanceof Error
            ? e.message
            : "Check hardware acceleration in Chrome."),
      );
    } finally {
      busy.current = false;
    }
  }
  const pendingBackpack = useRef<boolean | undefined>(undefined);
  function customized(s: GameState) {
    return pendingBackpack.current === undefined
      ? s
      : {
          ...s,
          inventory: [
            ...s.inventory.filter((i) => i !== "Backpack worn"),
            ...(pendingBackpack.current ? ["Backpack worn"] : []),
          ],
        };
  }
  function freshGame() {
    const free = [1, 2, 3].find((n) => !saves.read(n));
    if (free) void launch(customized(newGame()), free);
    else show("saves");
  }
  async function useCode(c: Cheat) {
    if (!game.current) {
      await launch(
        customized(saves.read(slotRef.current)?.state ?? newGame()),
        slotRef.current,
      );
    }
    game.current?.cheat(c);
    if (game.current) {
      go("play");
      game.current.pause(false);
    }
  }
  function start() {
    const saved = saves.read(slotRef.current);
    void launch(customized(saved?.state ?? newGame()), slotRef.current);
  }
  function mainMenu() {
    save(slotRef.current, false);
    if (game.current?.experimenting) game.current.resetCheats();
    if (game.current) setScene(game.current.snapshot());
    game.current?.dispose();
    game.current = null;
    go("home");
  }
  useEffect(() => {
    mounted.current = true;
    const timerId = setInterval(() => {
      if (screenRef.current === "play") save(slotRef.current, false);
    }, 30000);
    const departing = () => save(slotRef.current, false);
    window.addEventListener("pagehide", departing);
    return () => {
      mounted.current = false;
      clearInterval(timerId);
      window.removeEventListener("pagehide", departing);
      clearTimeout(timer.current);
      game.current?.dispose();
    };
  }, [save]);
  useEffect(() => {
    if (location.search.includes("benchmark=1")) {
      const root = window as unknown as { viceMetrics?: () => unknown };
      root.viceMetrics = () => game.current?.metrics();
      return () => {
        delete root.viceMetrics;
      };
    }
  }, []);
  useEffect(() => {
    if (modal.current) modal.current.focus();
    const handle = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        screenRef.current === "loading" ||
        screenRef.current === "play"
      )
        return;
      if (e.key === "Escape" && screenRef.current !== "home") {
        e.preventDefault();
        back();
        return;
      }
      if ((e.target as HTMLElement)?.matches("input,select,textarea")) return;
      if (
        screenRef.current === "home" &&
        e.key === "Enter" &&
        !(e.target as HTMLElement)?.closest("button")
      ) {
        e.preventDefault();
        playButton.current?.click();
      }
      if (
        ["ArrowDown", "ArrowUp"].includes(e.key) &&
        screenRef.current === "home"
      ) {
        const items = [
          ...document.querySelectorAll<HTMLButtonElement>(
            ".launch-actions button",
          ),
        ];
        const idx = items.indexOf(document.activeElement as HTMLButtonElement);
        items[
          (idx + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length
        ]?.focus();
        e.preventDefault();
      }
      if (modal.current && e.key === "Tab") {
        const items = Array.from(
          modal.current.querySelectorAll<HTMLElement>(
            'button:not(:disabled), select, input:not([hidden]), [tabindex="0"]',
          ),
        );
        if (!items.length) return;
        const first = items[0],
          last = items.at(-1);
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === modal.current)
        ) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [screen, back]);
  const isMenu = screen === "home",
    isPanel = !!titles[screen],
    state = scene,
    day = Math.floor(state.playedSeconds / 2769) + 1;
  const homeData = game.current ? scene : (initialSave.current?.state ?? scene);
  return (
    <div className={"app " + (settings.reducedMotion ? "reduce-motion" : "")}>
      <div
        ref={host}
        className="world-host"
        style={{
          visibility:
            game.current || screen === "loading" ? "visible" : "hidden",
        }}
      />
      {(!game.current || isMenu || screen === "loading") && (
        <div className="keyart" />
      )}
      {isMenu && (
        <>
          <header className="menu-header">
            <Brand />
            <nav aria-label="Main navigation">
              <button className="active" onClick={() => go("home")}>
                Play
              </button>
              <button onClick={() => show("map")}>World map</button>
              <button onClick={() => show("character")}>Character</button>
              <button onClick={() => show("cheats")}>Cheat codes</button>
            </nav>
            <div className="header-status">
              <span className="status-dot" /> LOCAL SESSION <i />
              <button
                aria-label={settings.muted ? "Unmute audio" : "Mute audio"}
                onClick={() => apply({ ...settings, muted: !settings.muted })}
              >
                {settings.muted ? <VolumeX /> : <Volume2 />}
              </button>
            </div>
          </header>
          <main className="hero">
            <div className="sandbox-label">
              <span /> SANDBOX MODE
            </div>
            <h1>
              <span>PROJECT</span>
              <em>VICE</em>
            </h1>
            <div className="hero-location">
              <MapPin size={14} /> VICE HORIZON <b /> <span>OPEN WORLD</span>
            </div>
            <div className="launch-actions">
              <button ref={playButton} className="start-button" onClick={start}>
                <Play size={17} fill="currentColor" />
                Play Free Roam
                <ArrowRight className="action-arrow" size={20} />
              </button>
              {hasSave && (
                <button className="menu-button" onClick={start}>
                  <Play size={17} /> Continue Game <ChevronRight size={16} />
                </button>
              )}
              <div className="menu-pair">
                <button className="menu-button" onClick={freshGame}>
                  <Disc3 size={16} />
                  New Game
                </button>
                <button className="menu-button" onClick={() => show("saves")}>
                  <FolderOpen size={18} /> Load Game
                </button>
              </div>
              <button className="menu-button" onClick={() => show("settings")}>
                <Settings2 size={18} /> Graphics settings{" "}
                <ChevronRight size={16} />
              </button>
              <div className="menu-pair">
                <button
                  className="menu-button"
                  onClick={() => show("controls")}
                >
                  <Keyboard size={15} />
                  Controls
                </button>
                <button className="menu-button" onClick={() => show("audio")}>
                  <Headphones size={15} />
                  Audio settings
                </button>
              </div>
            </div>
          </main>
          <div className="world-stamp">
            <MapPin size={13} />
            <span>OCEAN DRIVE</span>
            <b /> <Sun size={14} />
            <span>{clockLabel(homeData.minutes)}</span>
          </div>
          <div className="home-radio">
            <Radio
              muted={settings.muted}
              volume={settings.volume * settings.music}
            />
          </div>
          <footer className="menu-footer">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> Navigate
            </span>
            <span>
              <kbd>Enter</kbd> Select
            </span>
            <div className="footer-build">
              <span className="build-cross">✛</span> PROJECT VICE <b>/</b> BUILD
              0.2.0
            </div>
          </footer>
        </>
      )}
      {screen === "loading" && (
        <div className="loading">
          <div className="loader-line" />
          <span className="tiny">VICE HORIZON</span>
          <h2>Entering the city</h2>
          <p>Loading the district and character…</p>
        </div>
      )}
      {screen === "play" && <Hud settings={settings} open={show} />}
      {isPanel && (
        <div className="scrim">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="panel-title"
            tabIndex={-1}
            ref={modal}
            className={"panel panel-" + screen}
          >
            <div className="panel-heading">
              <div>
                <span className="tiny">
                  <span className="small-rule" /> PROJECT VICE
                </span>
                <h2 id="panel-title">{titles[screen]}</h2>
              </div>
              <button
                className="iconbutton"
                aria-label="Close menu"
                onClick={back}
              >
                <X size={20} />
              </button>
            </div>
            {screen === "pause" && (
              <>
                <div className="session-row">
                  <MapPin size={15} /> Ocean Drive{" "}
                  <span>
                    Day {day} · {clockLabel(state.minutes)}
                  </span>
                </div>
                <div className="pause-list">
                  <button className="start-button" onClick={back}>
                    <Play size={16} fill="currentColor" /> Resume game{" "}
                    <ArrowRight size={17} />
                  </button>
                  {(
                    [
                      ["map", "World map", MapIcon],
                      ["character", "Character customization", UserRound],
                      ["cheats", "Cheat codes", Terminal],
                      ["inventory", "Inventory", BriefcaseBusiness],
                      ["saves", "Save & load", HardDrive],
                      ["settings", "Settings", Settings2],
                    ] as const
                  ).map(([s, n, I]) => (
                    <button key={s} onClick={() => show(s)}>
                      <I size={16} />
                      {n}
                      <ChevronRight size={15} />
                    </button>
                  ))}
                  <button onClick={mainMenu}>
                    Return to main menu <ArrowUpRight size={16} />
                  </button>
                </div>
              </>
            )}
            {screen === "map" && (
              <>
                <div className="session-row">
                  <MapPin size={15} /> Vice Horizon <span>Ocean Drive</span>
                </div>
                <StreetMap s={state} />
                <MapLegend />
              </>
            )}
            {screen === "weapons" && (
              <WeaponWheel
                armory={scene.armory}
                choose={(id) => {
                  game.current?.equip(id);
                  back();
                }}
              />
            )}
            {screen === "cheats" && (
              <>
                <p>
                  Cheats run in a temporary session. Reset them to return to
                  your saved game.
                </p>
                <form
                  className="cheat-entry"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const code = String(
                      new FormData(event.currentTarget).get("code") ?? "",
                    )
                      .trim()
                      .toUpperCase();
                    if (Object.prototype.hasOwnProperty.call(cheats, code))
                      void useCode(code as Cheat);
                    else notify("Unknown cheat code.");
                  }}
                >
                  <input
                    name="code"
                    aria-label="Cheat code"
                    placeholder="Enter a code"
                    maxLength={32}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button className="smallbtn" type="submit">
                    Activate
                  </button>
                </form>
                <div className="code-list">
                  {Object.entries(cheats).map(([c, label]) => (
                    <button key={c} onClick={() => void useCode(c as Cheat)}>
                      <strong>{c}</strong>
                      <small>{label}</small>
                    </button>
                  ))}
                </div>
                {game.current?.experimenting && (
                  <button
                    className="smallbtn"
                    onClick={() => {
                      game.current?.resetCheats();
                      back();
                    }}
                  >
                    Reset cheat session
                  </button>
                )}
              </>
            )}
            {screen === "saves" && (
              <SavePanel
                active={!!game.current}
                slot={slot}
                fresh={(n) => void launch(customized(newGame()), n)}
                load={(s, n) => void launch(s, n)}
                save={save}
                onCurrentDeleted={() => {
                  game.current?.dispose();
                  game.current = null;
                  initialSave.current = null;
                  setHasSave(false);
                  setScene(newGame());
                  go("home");
                }}
                notify={notify}
              />
            )}
            {["settings", "controls", "audio"].includes(screen) && (
              <SettingsPanel
                initialTab={
                  screen === "controls"
                    ? "Controls"
                    : screen === "audio"
                      ? "Audio"
                      : "Display"
                }
                s={settings}
                apply={apply}
              />
            )}
            {(screen === "inventory" || screen === "character") && (
              <>
                <div className="session-row">
                  <Wallet size={16} /> Cash <span>${state.money}</span>
                </div>
                {state.inventory
                  .filter((x) => x !== "Backpack worn")
                  .map((v) => (
                    <div className="setting" key={v}>
                      <BriefcaseBusiness size={16} />
                      {v}
                    </div>
                  ))}
                <label className="setting">
                  Wear backpack
                  <input
                    type="checkbox"
                    checked={state.inventory.includes("Backpack worn")}
                    onChange={(e) => {
                      const inventory = e.target.checked
                        ? [...state.inventory, "Backpack worn"]
                        : state.inventory.filter((i) => i !== "Backpack worn");
                      if (!game.current)
                        pendingBackpack.current = e.target.checked;
                      game.current?.patchProgress({ inventory });
                      setScene({ ...state, inventory });
                    }}
                  />
                </label>
              </>
            )}
            {screen === "phone" && (
              <>
                <div className="session-row">
                  <RadioTower size={15} /> Horizon Mobile{" "}
                  <span>{clockLabel(state.minutes)}</span>
                </div>
                <div className="reward">
                  <MapPin size={15} /> Location <b>Vice Horizon</b>
                </div>
                <div className="reward">
                  <Wallet size={16} /> Bank balance <b>${state.bank}</b>
                </div>
                <button className="smallbtn" onClick={() => show("map")}>
                  <MapIcon size={16} /> Open GPS
                </button>
              </>
            )}
          </section>
        </div>
      )}
      {toast && (
        <div role="status" className="toast">
          <Disc3 size={15} />
          {toast}
        </div>
      )}
    </div>
  );
}
