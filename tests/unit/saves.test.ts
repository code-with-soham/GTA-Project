import { describe, it, expect } from "vitest";
import { decode, encode, Saves, validate } from "../../src/persistence/saves";
import { newGame } from "../../src/config";
function memory() {
  const values = new Map<string, string>();
  const store: Storage = {
    get length() {
      return values.size;
    },
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => {
      values.set(k, v);
    },
    removeItem: (k) => {
      values.delete(k);
    },
    key: (i) => [...values.keys()][i] ?? null,
    clear: () => values.clear(),
  };
  return { values, store, slots: new Saves(() => store) };
}
describe("local save files", () => {
  it("migrates courier progress, preserving cash, position and customization", () => {
    const old = {
      ...newGame(),
      version: 1,
      mission: 3,
      money: 750,
      inventory: ["Car keys", "Sealed parcel", "Backpack worn"],
      achievements: ["First Delivery"],
    };
    const migrated = validate(old);
    expect(migrated.version).toBe(2);
    expect(migrated.money).toBe(750);
    expect(migrated.inventory).toEqual(["Car keys", "Backpack worn"]);
    expect(migrated.player).toEqual(old.player);
    expect(migrated).not.toHaveProperty("mission");
  });
  it("round trips and isolates three slots", () => {
    const { slots } = memory();
    for (const n of [1, 2, 3]) slots.write(n, newGame(n));
    expect(slots.read(2)?.state.seed).toBe(2);
    slots.clear(2);
    expect(slots.read(2)).toBeNull();
    expect(slots.read(1)?.state.seed).toBe(1);
    expect(encode(newGame()).length).toBeLessThan(250000);
  });
  it("uses the previous valid copy after corruption and preserves it on the next write", () => {
    const { slots, store } = memory();
    slots.write(1, newGame(1));
    slots.write(1, newGame(2));
    store.setItem("project-vice:save:slot-1", "broken");
    expect(slots.read(1)?.recovered).toBe(true);
    expect(slots.read(1)?.state.seed).toBe(1);
    slots.write(1, newGame(3));
    expect(
      decode(store.getItem("project-vice:save:slot-1:backup")!).state.seed,
    ).toBe(1);
  });
  it("preserves the last save when a quota failure interrupts a replacement", () => {
    const { slots, store } = memory();
    slots.write(1, newGame(7));
    store.setItem = () => {
      throw new Error("quota");
    };
    expect(() => slots.write(1, newGame(8))).toThrow();
    expect(slots.read(1)?.state.seed).toBe(7);
  });
  it("validates reads, imports, integrity and legacy payloads", () => {
    const state = newGame();
    expect(() =>
      validate({ ...state, player: { ...state.player, x: NaN } }),
    ).toThrow();
    expect(() =>
      decode(encode(state).replace("Car keys", "Lost keys")),
    ).toThrow();
    expect(() => decode("x".repeat(250001))).toThrow();
    expect(decode(JSON.stringify({ ...state, version: 0 })).state.version).toBe(
      2,
    );
  });
  it("handles blocked storage and invalid settings", () => {
    const s = new Saves(() => {
      throw Error("unavailable");
    });
    expect(s.read(1)).toBeNull();
    expect(s.settings().quality).toBe("Automatic Adaptive");
    const { slots, store } = memory();
    store.setItem(
      "project-vice:settings:v1",
      '{"volume":8,"bindings":{"back":"KeyW"}}',
    );
    expect(slots.settings().bindings.back).toBe("KeyS");
  });
});
