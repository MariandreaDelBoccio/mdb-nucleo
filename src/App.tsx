import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { copy } from "./copy";
import { nextDays, sessionsFor, SPOTS, type Lang, type Session, type TypeId, type Who } from "./data";
import { downloadIcs } from "./ics";
import type { Spot } from "./room";
import { RoomView } from "./RoomView";
import { SeatMap, whereOf } from "./SeatMap";
import { Classes, Faq, Final, Prices, Studio, Team, Where, type Next } from "./Sections";

type Booking = { key: string; spot: number; name: string };

const firstOpen = (list: Session[]) =>
  list.find((s) => !s.closed && !s.full) ?? list.find((s) => !s.closed) ?? list[0];

function useReducedMotion() {
  const q = "(prefers-reduced-motion: reduce)";
  const [r, setR] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setR(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return r;
}

export function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem("nucleo-lang");
    if (saved === "es" || saved === "en") return saved;
    return navigator.language.toLowerCase().startsWith("es") ? "es" : "en";
  });
  useEffect(() => {
    localStorage.setItem("nucleo-lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);
  const t = copy[lang];
  const reduced = useReducedMotion();

  const now = useMemo(() => new Date(), []);
  const days = useMemo(() => nextDays(7, now), [now]);
  const byDay = useMemo(() => days.map((d, i) => sessionsFor(d, i, now)), [days, now]);
  const startDay = Math.max(
    0,
    byDay.findIndex((list) => list.some((s) => !s.closed && !s.full)),
  );

  const [dayIdx, setDayIdx] = useState(startDay);
  const [key, setKey] = useState(() => firstOpen(byDay[startDay])?.key ?? "");
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [waitlist, setWaitlist] = useState<Record<string, boolean>>({});
  const [step, setStep] = useState<"pick" | "form">("pick");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [status, setStatus] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);

  const sessions = byDay[dayIdx];
  const session = sessions.find((s) => s.key === key) ?? null;
  const mine = session ? (bookings.find((b) => b.key === session.key) ?? null) : null;
  const spots = useMemo<Spot[]>(
    () =>
      Array.from({ length: SPOTS }, (_, i) =>
        session?.taken.includes(i) ? "taken" : mine?.spot === i ? "mine" : "free",
      ),
    [session, mine],
  );
  const picked = session && !mine ? (picks[session.key] ?? null) : null;
  const selected = picked !== null && spots[picked] === "free" ? picked : null;

  useEffect(() => {
    if (step === "form") nameInput.current?.focus();
  }, [step]);

  const chooseDay = (i: number) => {
    setDayIdx(i);
    setKey(firstOpen(byDay[i])?.key ?? "");
    setStep("pick");
    setStatus("");
  };
  const chooseClass = (s: Session) => {
    setKey(s.key);
    setStep("pick");
    setStatus("");
  };
  const pickSpot = (i: number) => {
    if (!session || session.closed || mine) return;
    if (spots[i] !== "free") {
      setStatus(t.takenMsg(i + 1));
      return;
    }
    setPicks((p) => ({ ...p, [session.key]: i }));
    setStatus("");
    setStep("pick");
  };
  const confirm = (e: FormEvent) => {
    e.preventDefault();
    const errs: { name?: string; email?: string } = {};
    if (!name.trim()) errs.name = t.form.errName;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = t.form.errEmail;
    setErrors(errs);
    if (errs.name || errs.email || !session || selected === null) return;
    setBookings((b) => [...b, { key: session.key, spot: selected, name: name.trim() }]);
    setStep("pick");
  };
  const cancel = () => {
    if (!session) return;
    setBookings((b) => b.filter((x) => x.key !== session.key));
    setPicks((p) => {
      const n = { ...p };
      delete n[session.key];
      return n;
    });
  };

  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.locale, o);
  const dayName = (d: Date, i: number) =>
    i === 0 ? t.today : fmt({ weekday: "short" }).format(d).replace(".", "");
  const longDay = (d: Date) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(d);
  const freeCount = (s: Session) =>
    SPOTS - s.taken.length - (bookings.some((b) => b.key === s.key) ? 1 : 0);

  // the sections below the booking point back at real sessions of this week
  const findNext = (pred: (s: Session) => boolean): Next => {
    for (let i = 0; i < byDay.length; i++) {
      const s = byDay[i].find((x) => !x.closed && freeCount(x) > 0 && pred(x));
      if (s) {
        const d = dayName(days[i], i);
        return { session: s, label: `${d.charAt(0).toUpperCase()}${d.slice(1)} ${s.time}` };
      }
    }
    return null;
  };
  const nextOfType = (id: TypeId) => findNext((s) => s.typeId === id);
  const nextWith = (who: Who) => findNext((s) => s.whoId === who);
  const toBooking = () => {
    // wait a frame so the new selection is on screen
    requestAnimationFrame(() => {
      const behavior = reduced ? "auto" : "smooth";
      const cls = document.querySelector<HTMLButtonElement>('.cls[aria-pressed="true"]');
      // stacked layout: land on the chosen class, with the room right below it
      if (cls && window.matchMedia("(max-width: 980px)").matches) cls.scrollIntoView({ behavior, block: "start" });
      else document.getElementById("reserva")?.scrollIntoView({ behavior, block: "start" });
      cls?.focus({ preventScroll: true });
    });
  };
  const book = (s: Session) => {
    const i = byDay.findIndex((list) => list.some((x) => x.key === s.key));
    if (i < 0) return;
    setDayIdx(i);
    setKey(s.key);
    setStep("pick");
    setStatus("");
    toBooking();
  };
  const bookFirst = () => {
    const n = nextOfType("esencial") ?? findNext(() => true);
    if (n) book(n.session);
    else toBooking();
  };

  const summary = () => {
    if (!session) return <p className="sum-text">{t.noClasses}</p>;
    const head = (
      <>
        <p className="sum-kicker">{t.sum.title}</p>
        <h2 className="sum-class">
          {session.type.name[lang]} <span>{t.withWho(session.who)}</span>
        </h2>
        <p className="sum-when">
          {longDay(session.start)} · {session.time} · {t.min(session.type.minutes)}
        </p>
      </>
    );
    if (mine) {
      return (
        <>
          <p className="sum-kicker ok">
            <span aria-hidden="true">✓</span> {t.done.title}
          </p>
          <h2 className="sum-class">
            {t.done.text(session.type.name[lang], longDay(session.start), session.time, mine.spot + 1)}
          </h2>
          <div className="sum-row">
            <button
              type="button"
              className="btn"
              onClick={() =>
                downloadIcs({
                  title: `${session.type.name[lang]} · núcleo (reformer ${mine.spot + 1})`,
                  start: session.start,
                  minutes: session.type.minutes,
                  location: t.ics.location,
                  description: t.ics.desc,
                })
              }
            >
              {t.done.cal}
            </button>
            <button type="button" className="btn ghost" onClick={cancel}>
              {t.done.cancel}
            </button>
          </div>
          <p className="sum-note">{t.done.note}</p>
        </>
      );
    }
    if (session.closed) {
      return (
        <>
          {head}
          <p className="sum-text strong">{t.closedTitle}</p>
          <p className="sum-text">{t.closedText}</p>
        </>
      );
    }
    if (session.full) {
      const on = Boolean(waitlist[session.key]);
      return (
        <>
          {head}
          <p className="sum-text strong">{t.fullTitle}</p>
          <p className="sum-text">{t.fullText}</p>
          <button
            type="button"
            className={`btn ${on ? "ghost" : ""}`}
            aria-pressed={on}
            onClick={() => setWaitlist((w) => ({ ...w, [session.key]: !on }))}
          >
            {on ? `✓ ${t.waitOn}` : t.waitCta}
          </button>
        </>
      );
    }
    if (step === "form" && selected !== null) {
      return (
        <form onSubmit={confirm} noValidate className="sum-form">
          <p className="sum-kicker">{t.sum.reformer(selected + 1, whereOf(selected, t))}</p>
          <h2 className="sum-class">{t.form.title}</h2>
          <label className="in">
            <span>{t.form.name}</span>
            <input
              ref={nameInput}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "err-name" : undefined}
            />
            {errors.name && <small id="err-name">{errors.name}</small>}
          </label>
          <label className="in">
            <span>{t.form.email}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "err-email" : undefined}
            />
            {errors.email && <small id="err-email">{errors.email}</small>}
          </label>
          <div className="sum-row">
            <button type="button" className="btn ghost" onClick={() => setStep("pick")}>
              {t.form.back}
            </button>
            <button type="submit" className="btn">
              {t.form.confirm}
            </button>
          </div>
          <p className="sum-note">{t.sum.first}</p>
        </form>
      );
    }
    return (
      <>
        {head}
        <p className={`sum-spot ${selected === null ? "muted" : ""}`}>
          {selected === null ? t.sum.pickFirst : t.sum.reformer(selected + 1, whereOf(selected, t))}
        </p>
        <button type="button" className="btn wide" disabled={selected === null} onClick={() => setStep("form")}>
          {selected === null ? t.ctaNone : t.cta(selected + 1)}
        </button>
        <p className="sum-note">{t.sum.price}</p>
      </>
    );
  };

  return (
    <>
      <header className="top">
        <a className="brand" href="#reserva" aria-label="núcleo">
          <i aria-hidden="true" />
          núcleo
        </a>
        <nav className="top-nav" aria-label={t.navLabel}>
          <a href="#clases">{t.nav.classes}</a>
          <a href="#precios">{t.nav.prices}</a>
          <a href="#equipo">{t.nav.team}</a>
          <a href="#estudio">{t.nav.studio}</a>
          <a href="#donde">{t.nav.where}</a>
        </nav>
        <div className="top-right">
          <div className="lang" role="group" aria-label={t.langLabel}>
            {(["es", "en"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <a className="btn small" href="#reserva">
            {t.book}
          </a>
        </div>
      </header>

      <main id="reserva" className="book">
        <section className="book-left">
          <div>
            <p className="kicker">{t.place}</p>
            <h1>{t.h1}</h1>
            <p className="lede">{t.lede}</p>
          </div>

          <div className="field">
            <h2 className="label">{t.dayLabel}</h2>
            <div className="days" role="group" aria-label={t.dayLabel}>
              {days.map((d, i) => (
                <button
                  key={d.toISOString()}
                  type="button"
                  className="day"
                  aria-pressed={i === dayIdx}
                  aria-label={longDay(d)}
                  onClick={() => chooseDay(i)}
                >
                  <small>{dayName(d, i)}</small>
                  <b>{d.getDate()}</b>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <h2 className="label">{t.classLabel}</h2>
            {sessions.length === 0 ? (
              <p className="empty">{t.noClasses}</p>
            ) : (
              <ul className="classes">
                {sessions.map((s) => {
                  const free = freeCount(s);
                  const state = s.closed ? "closed" : free <= 0 ? "full" : free <= 2 ? "low" : "ok";
                  return (
                    <li key={s.key}>
                      <button
                        type="button"
                        className="cls"
                        aria-pressed={s.key === key}
                        disabled={s.closed}
                        onClick={() => chooseClass(s)}
                      >
                        <span className="cls-time">{s.time}</span>
                        <span className="cls-body">
                          <span className="cls-name">{s.type.name[lang]}</span>
                          <span className="cls-meta">
                            {t.levels[s.type.level]} · {t.min(s.type.minutes)} · {t.withWho(s.who)}
                          </span>
                        </span>
                        <span className={`cls-spots ${state}`}>
                          <i aria-hidden="true" />
                          {s.closed ? t.closed : free <= 0 ? t.full : t.free(free)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section className="book-right" aria-label={t.map.label}>
          {session && (
            <RoomView
              when={session.start}
              time={session.time}
              spots={spots}
              selected={selected}
              onPick={pickSpot}
              reduced={reduced}
              t={t}
            />
          )}
          <div className="book-bottom">
            {session && (
              <SeatMap
                spots={spots}
                selected={selected}
                onPick={pickSpot}
                disabled={session.closed || Boolean(mine)}
                coach={session.who}
                t={t}
              />
            )}
            <div className="sum" aria-live="polite">
              {summary()}
            </div>
          </div>
          <p className="status" role="status">
            {status}
          </p>
        </section>
      </main>

      <ul className="facts">
        {t.facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <Classes t={t} lang={lang} nextOfType={nextOfType} onBook={book} />
      <Prices t={t} lang={lang} onFirst={bookFirst} />
      <Team t={t} lang={lang} nextWith={nextWith} onBook={book} />
      <Studio t={t} lang={lang} />
      <Where t={t} lang={lang} />
      <Faq t={t} lang={lang} />
      <Final t={t} lang={lang} onGo={toBooking} />
      <footer className="foot">
        <div className="foot-brand">
          <span className="brand">
            <i aria-hidden="true" />
            núcleo
          </span>
          <p>{t.where.address}</p>
        </div>
        <p className="foot-note">{t.foot}</p>
      </footer>
    </>
  );
}
