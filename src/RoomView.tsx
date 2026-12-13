import { useEffect, useRef, useState } from "react";
import type { Copy, SpotState } from "./copy";
import type { RoomApi, Spot } from "./room";
import { clock, sunTimes } from "./sun";

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function SunMoon({ night }: { night: boolean }) {
  return night ? (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="currentColor" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={12 + Math.cos(a) * 7.5}
            y1={12 + Math.sin(a) * 7.5}
            x2={12 + Math.cos(a) * 10}
            y2={12 + Math.sin(a) * 10}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

export function RoomView({
  when,
  time,
  spots,
  selected,
  onPick,
  reduced,
  t,
}: {
  when: Date;
  time: string;
  spots: Spot[];
  selected: number | null;
  onPick: (i: number) => void;
  reduced: boolean;
  t: Copy;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const api = useRef<RoomApi | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const latest = useRef({ when, spots, selected });
  latest.current = { when, spots, selected };
  const [hover, setHover] = useState<number | null>(null);
  const [failed, setFailed] = useState(() => !hasWebGL());

  useEffect(() => {
    if (failed) return;
    let dead = false;
    (async () => {
      try {
        await document.fonts.load("600 76px 'Bricolage Grotesque'").catch(() => undefined);
        const { startRoom } = await import("./room");
        if (dead || !canvas.current || !host.current || !tip.current || !pin.current) return;
        const r = startRoom(canvas.current, host.current, {
          reduced,
          compact: () => window.matchMedia("(max-width: 760px)").matches,
          tip: tip.current,
          pin: pin.current,
          onPick: (i) => pickRef.current(i),
          onHover: setHover,
        });
        r.setTime(latest.current.when, true);
        r.setSpots(latest.current.spots);
        r.setSelected(latest.current.selected);
        api.current = r;
      } catch {
        setFailed(true);
      }
    })();
    return () => {
      dead = true;
      api.current?.destroy();
      api.current = null;
    };
  }, [reduced, failed]);

  const stamp = when.getTime();
  useEffect(() => api.current?.setTime(new Date(stamp)), [stamp]);
  useEffect(() => api.current?.setSpots(spots), [spots]);
  useEffect(() => api.current?.setSelected(selected), [selected]);

  if (failed) return null;

  // the room is lit by the real sun; say so, with the hour that matters for this class
  const sun = sunTimes(when);
  const h = when.getHours() + when.getMinutes() / 60;
  const night = h < sun.rise || h >= sun.set;
  const sunLine = h < sun.rise ? t.sunrise(clock(sun.rise)) : h < sun.set ? t.sunset(clock(sun.set)) : t.sunsetPast(clock(sun.set));

  const hoverState: SpotState | null = hover === null ? null : selected === hover ? "pick" : spots[hover];

  return (
    <div className="room" ref={host}>
      <canvas ref={canvas} className="room-canvas" role="img" aria-label={t.roomAria} />
      <p className="room-hour">
        <SunMoon night={night} />
        <span>
          {t.roomHour(time)}
          <small>{sunLine}</small>
        </span>
      </p>
      <div ref={tip} className={`room-tip ${hover !== null ? "on" : ""}`} aria-hidden="true">
        {hover !== null && hoverState && t.tip(hover + 1, hoverState)}
      </div>
      <div ref={pin} className={`room-pin ${selected !== null ? "on" : ""}`} aria-hidden="true">
        {t.yours}
      </div>
      <ul className="room-legend" aria-hidden="true">
        <li>
          <i className="lg-free" />
          {t.legend.free}
        </li>
        <li>
          <i className="lg-taken" />
          {t.legend.taken}
        </li>
        <li>
          <i className="lg-pick" />
          {t.legend.pick}
        </li>
      </ul>
    </div>
  );
}
