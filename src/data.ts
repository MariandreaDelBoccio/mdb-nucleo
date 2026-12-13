export type Lang = "es" | "en";
export type Level = "intro" | "mid" | "adv" | "all";

export type ClassType = {
  id: string;
  name: Record<Lang, string>;
  level: Level;
  minutes: number;
};

export const TYPES = {
  esencial: { id: "esencial", name: { es: "Reformer Esencial", en: "Reformer Essentials" }, level: "intro", minutes: 50 },
  flow: { id: "flow", name: { es: "Reformer Flow", en: "Reformer Flow" }, level: "mid", minutes: 50 },
  fuerza: { id: "fuerza", name: { es: "Reformer Fuerza", en: "Reformer Strength" }, level: "adv", minutes: 50 },
  express: { id: "express", name: { es: "Express 30", en: "Express 30" }, level: "all", minutes: 30 },
  espalda: { id: "espalda", name: { es: "Espalda sana", en: "Healthy Back" }, level: "all", minutes: 50 },
} satisfies Record<string, ClassType>;

export const INSTRUCTORS = { laia: "Laia", marta: "Marta", nil: "Nil" } as const;

export type TypeId = keyof typeof TYPES;
export type Who = keyof typeof INSTRUCTORS;

/** Spring load per class, read like the springs on a reformer: red heavy, green medium, blue light, yellow lighter. */
export type Spring = "red" | "green" | "blue" | "yellow";
export const SPRINGS: Record<TypeId, Spring[]> = {
  esencial: ["blue", "green"],
  flow: ["green", "green", "blue"],
  fuerza: ["red", "red", "green"],
  express: ["green", "blue"],
  espalda: ["yellow", "blue"],
};

export const TEAM: { id: Who; classes: TypeId[] }[] = [
  { id: "laia", classes: ["esencial", "espalda", "flow"] },
  { id: "marta", classes: ["flow", "esencial", "express"] },
  { id: "nil", classes: ["fuerza", "express"] },
];
type Slot = [time: string, type: TypeId, who: Who];

/** Weekly timetable, indexed like Date.getDay(): 0 = Sunday. */
const WEEK: Slot[][] = [
  [["10:00", "espalda", "laia"]],
  [["07:30", "esencial", "laia"], ["09:00", "flow", "marta"], ["13:30", "express", "nil"], ["18:30", "fuerza", "nil"], ["20:00", "flow", "laia"]],
  [["07:30", "flow", "marta"], ["10:00", "espalda", "laia"], ["13:30", "express", "nil"], ["18:30", "esencial", "marta"], ["20:00", "fuerza", "nil"]],
  [["07:30", "esencial", "laia"], ["09:00", "fuerza", "nil"], ["13:30", "express", "marta"], ["18:30", "flow", "laia"], ["20:00", "esencial", "marta"]],
  [["07:30", "flow", "marta"], ["10:00", "espalda", "laia"], ["13:30", "express", "nil"], ["18:30", "fuerza", "nil"], ["20:00", "flow", "laia"]],
  [["07:30", "fuerza", "nil"], ["09:00", "esencial", "laia"], ["13:30", "express", "marta"], ["18:30", "flow", "laia"]],
  [["09:30", "flow", "marta"], ["11:00", "esencial", "laia"]],
];

export const SPOTS = 10;
export const PER_ROW = 5;

export type Session = {
  key: string;
  start: Date;
  time: string;
  hour: number;
  type: ClassType;
  typeId: TypeId;
  whoId: Who;
  who: string;
  taken: number[];
  closed: boolean;
  full: boolean;
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function nextDays(n: number, from: Date) {
  return Array.from({ length: n }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i));
}

/**
 * Sessions for a day. Occupancy is synthetic but stable: the same class
 * always shows the same taken reformers. Evenings fill up, later days less so.
 */
export function sessionsFor(day: Date, offset: number, now: Date): Session[] {
  return WEEK[day.getDay()].map(([time, typeId, who]) => {
    const [hh, mm] = time.split(":").map(Number);
    const hour = hh + mm / 60;
    const key = `${iso(day)}T${time}`;
    const r = rng(hash(key));
    const demand = hour >= 18 && hour < 20 ? 0.95 : hour >= 20 ? 0.72 : hour < 8 ? 0.66 : 0.46;
    const fill = Math.max(0.1, Math.min(1, demand - offset * 0.06 + (r() - 0.5) * 0.36));
    const count = Math.round(fill * SPOTS);
    const order = Array.from({ length: SPOTS }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const taken = order.slice(0, count).sort((a, b) => a - b);
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hh, mm);
    return {
      key,
      start,
      time,
      hour,
      type: TYPES[typeId],
      typeId,
      whoId: who,
      who: INSTRUCTORS[who],
      taken,
      closed: start.getTime() - now.getTime() < 15 * 60 * 1000,
      full: count >= SPOTS,
    };
  });
}

export const rowOf = (i: number) => (i < PER_ROW ? 0 : 1);
export const colOf = (i: number) => i % PER_ROW;
