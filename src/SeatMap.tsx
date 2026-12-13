import type { Copy } from "./copy";
import { colOf, rowOf } from "./data";
import type { Spot } from "./room";

export const whereOf = (i: number, t: Copy) => {
  const col = t.cols[colOf(i)];
  return col ? `${t.rows[rowOf(i)]}, ${col}` : t.rows[rowOf(i)];
};

/** The same room as a plain map: works without WebGL, with a keyboard and with a screen reader. */
export function SeatMap({
  spots,
  selected,
  onPick,
  disabled,
  coach,
  t,
}: {
  coach: string;
  spots: Spot[];
  selected: number | null;
  onPick: (i: number) => void;
  disabled: boolean;
  t: Copy;
}) {
  return (
    <div className="map" role="group" aria-label={t.map.label}>
      <div className="map-window" aria-hidden="true">
        {t.map.window}
      </div>
      <div className="map-grid">
        {spots.map((s, i) => {
          const pick = selected === i;
          const state = pick ? "pick" : s;
          return (
            <button
              key={i}
              type="button"
              className={`map-spot is-${state}`}
              aria-pressed={pick}
              aria-disabled={disabled || s !== "free"}
              aria-label={t.spotAria(i + 1, whereOf(i, t), t.states[state])}
              onClick={() => onPick(i)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="map-coach" aria-hidden="true">
        {t.map.coach(coach)}
      </div>
    </div>
  );
}
