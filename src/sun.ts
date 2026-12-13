/**
 * Where the sun is over the studio (Gràcia, Barcelona) for a class.
 * `when` is read as Barcelona wall-clock time: its calendar date and hour
 * are taken as they are, whatever the visitor's own time zone is.
 * NOAA's low-precision formulas, good to a fraction of a degree.
 */
const LAT = (41.403 * Math.PI) / 180;
const LON = 2.157; // degrees east

export type Sun = { el: number; az: number }; // radians; azimuth clockwise from north

/** Day of the month of the last Sunday of month `m` (0-based). */
function lastSunday(y: number, m: number) {
  const last = new Date(Date.UTC(y, m + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

/** Hours ahead of UTC in Madrid: EU summer time runs from the last Sunday of March to the last Sunday of October, 01:00 UTC. */
function madridOffset(y: number, m: number, d: number, h: number) {
  const utcIfWinter = Date.UTC(y, m, d) + (h - 1) * 3600e3;
  const from = Date.UTC(y, 2, lastSunday(y, 2), 1);
  const to = Date.UTC(y, 9, lastSunday(y, 9), 1);
  return utcIfWinter >= from && utcIfWinter < to ? 2 : 1;
}

export const sunAt = (when: Date) =>
  sunAtHour(when.getFullYear(), when.getMonth(), when.getDate(), when.getHours() + when.getMinutes() / 60);

function sunAtHour(y: number, m: number, d: number, h: number): Sun {
  const utc = Date.UTC(y, m, d) + (h - madridOffset(y, m, d, h)) * 3600e3;
  const days = (utc - Date.UTC(y, 0, 1)) / 864e5; // fractional days since 1 Jan, UTC
  const g = ((2 * Math.PI) / 365) * (days - 0.5);
  const eqTime =
    229.18 *
    (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const minutesUtc = (days - Math.floor(days)) * 1440;
  const solarMinutes = minutesUtc + eqTime + 4 * LON;
  const ha = ((solarMinutes / 4 - 180) * Math.PI) / 180;
  const sinEl = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(ha);
  const el = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(LAT) - Math.tan(decl) * Math.cos(LAT)) + Math.PI;
  return { el, az };
}

const HORIZON = (-0.833 * Math.PI) / 180; // the sun's upper edge, with refraction

/** Sunrise and sunset for that Barcelona date, in local hours. */
export function sunTimes(day: Date) {
  const y = day.getFullYear();
  const m = day.getMonth();
  const d = day.getDate();
  const above = (h: number) => sunAtHour(y, m, d, h).el > HORIZON;
  const cross = (a: number, b: number) => {
    const startsUp = above(a);
    for (let i = 0; i < 22; i++) {
      const mid = (a + b) / 2;
      if (above(mid) === startsUp) a = mid;
      else b = mid;
    }
    return (a + b) / 2;
  };
  return { rise: cross(2, 13), set: cross(13, 23.9) };
}

export const clock = (h: number) => {
  const min = Math.round(h * 60);
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
};
