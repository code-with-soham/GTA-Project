import { describe, expect, it } from "vitest";
import { PedestrianContacts } from "../../src/game/vehicles/pedestrianContacts";

const car = { width: 2, length: 4 };
const at = (x: number, z: number, yaw = 0) => ({ x, y: 0, z, yaw });
const actor = (index: number, x: number, z: number, health = 100, y = 0) => ({
  index, health, position: { x, y, z },
});

describe("arcade vehicle pedestrian contact", () => {
  it("detects a swept crossing without hitting actors outside the footprint", () => {
    const contacts = new PedestrianContacts();
    expect(contacts.update(at(0, 5), at(0, -5), car, [
      actor(1, 0, 0), actor(2, 3, 0), actor(3, 0, 0, 0), actor(4, 0, 0, 100, 3),
    ], 10)).toEqual([1]);
  });
  it("does not repeat an ongoing overlap and allows a new contact after separation", () => {
    const contacts = new PedestrianContacts();
    const targets = [actor(1, 0, 0)];
    expect(contacts.update(at(0, 5), at(0, 1), car, targets, 4)).toEqual([1]);
    expect(contacts.update(at(0, 1), at(0, 0), car, targets, 4)).toEqual([]);
    expect(contacts.update(at(0, 0), at(0, -5), car, targets, 4)).toEqual([]);
    expect(contacts.update(at(0, -5), at(0, -1), car, targets, 4)).toEqual([1]);
  });
  it("handles a rotated vehicle and ignores stationary overlap", () => {
    const contacts = new PedestrianContacts();
    expect(contacts.update(at(5, 0, Math.PI / 2), at(-5, 0, Math.PI / 2), car,
      [actor(1, 0, 0), actor(2, 0, 3)], 10)).toEqual([1]);
    contacts.reset();
    expect(contacts.update(at(0, 0), at(0, 0), car, [actor(1, 0, 0)], 0)).toEqual([]);
  });
});
