import type { ReactNode } from "react";
import type { Copy } from "./copy";
import { INSTRUCTORS, SPRINGS, TEAM, TYPES, type Lang, type Session, type TypeId, type Who } from "./data";

export type Next = { session: Session; label: string } | null;

type Base = { t: Copy; lang: Lang };

function Head({ id, kicker, title, children }: { id: string; kicker: string; title: string; children?: ReactNode }) {
  return (
    <header className="block-head">
      <p className="kicker">{kicker}</p>
      <h2 id={id}>{title}</h2>
      {children && <div className="block-intro">{children}</div>}
    </header>
  );
}

/** Springs drawn as tiny coils, in the reformer's own colour code. */
function Springs({ id, t }: { id: TypeId; t: Copy }) {
  const list = SPRINGS[id];
  return (
    <p className="springs">
      {list.map((s, i) => (
        <i key={i} className={`spring s-${s}`} aria-hidden="true" />
      ))}
      <span className="sr">{t.classes.load(list.map((s) => t.classes.springs[s]).join(", "))}</span>
    </p>
  );
}

export function Classes({ t, lang, nextOfType, onBook }: Base & { nextOfType: (id: TypeId) => Next; onBook: (s: Session) => void }) {
  return (
    <section id="clases" className="block" aria-labelledby="clases-title">
      <Head id="clases-title" kicker={t.classes.kicker} title={t.classes.title}>
        <p>{t.classes.intro}</p>
      </Head>
      <ul className="types">
        {(Object.keys(TYPES) as TypeId[]).map((id) => {
          const ty = TYPES[id];
          const item = t.classes.items[id];
          const next = nextOfType(id);
          return (
            <li key={id} className="type">
              <p className="type-meta">
                <span className={`lvl lvl-${ty.level}`}>{t.levels[ty.level]}</span>
                <span>{t.min(ty.minutes)}</span>
              </p>
              <h3>{ty.name[lang]}</h3>
              <p className="type-for">{item.for}</p>
              <p className="type-text">{item.text}</p>
              <Springs id={id} t={t} />
              <div className="type-foot">
                <span className="type-next">{next ? t.next(next.label) : t.noneThisWeek}</span>
                {next && (
                  <button type="button" className="text-btn" aria-label={t.classes.book(ty.name[lang])} onClick={() => onBook(next.session)}>
                    {t.book} <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="springs-legend">
        <span className="legend-coils" aria-hidden="true">
          {(["red", "green", "blue", "yellow"] as const).map((s) => (
            <i key={s} className={`spring s-${s}`} />
          ))}
        </span>
        {t.classes.legend}
      </p>
    </section>
  );
}

export function Prices({ t, onFirst }: Base & { onFirst: () => void }) {
  return (
    <section id="precios" className="block" aria-labelledby="precios-title">
      <Head id="precios-title" kicker={t.prices.kicker} title={t.prices.title} />
      <div className="prices">
        <article className="first">
          <p className="price-label">{t.prices.firstLabel}</p>
          <p className="price-big">
            15<span> €</span>
          </p>
          <p className="first-text">{t.prices.firstText}</p>
          <button type="button" className="btn" onClick={onFirst}>
            {t.prices.firstCta}
          </button>
        </article>
        <ul className="plans">
          {t.prices.plans.map((p) => (
            <li key={p.name} className="plan">
              <p className="price-label">{p.name}</p>
              <p className="price-num">
                {p.price}
                <span> €</span>
              </p>
              <p className="price-note">{p.note}</p>
            </li>
          ))}
        </ul>
      </div>
      <p className="prices-inc">{t.prices.includes}</p>
    </section>
  );
}

export function Team({ t, lang, nextWith, onBook }: Base & { nextWith: (who: Who) => Next; onBook: (s: Session) => void }) {
  return (
    <section id="equipo" className="block" aria-labelledby="equipo-title">
      <Head id="equipo-title" kicker={t.team.kicker} title={t.team.title} />
      <ul className="team">
        {TEAM.map((m, i) => {
          const name = INSTRUCTORS[m.id];
          const p = t.team.people[m.id];
          const next = nextWith(m.id);
          return (
            <li key={m.id} className={`person tone-${i}`}>
              <div className="mono" aria-hidden="true">
                <span>{name[0]}</span>
              </div>
              <div className="person-body">
                <h3>{name}</h3>
                <p className="role">{p.role}</p>
                <p className="bio">{p.bio}</p>
                <p className="teaches">
                  {t.team.teaches}: {m.classes.map((c) => TYPES[c].name[lang]).join(" · ")}
                </p>
                {next && (
                  <button type="button" className="btn ghost small" onClick={() => onBook(next.session)}>
                    {t.team.book(name)} · {next.label}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Studio({ t }: Base) {
  return (
    <section id="estudio" className="block studio" aria-labelledby="estudio-title">
      <div>
        <Head id="estudio-title" kicker={t.studio.kicker} title={t.studio.title}>
          <p>{t.studio.text}</p>
        </Head>
        <ul className="checks">
          {t.studio.list.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      <div className="steps">
        <h3>{t.studio.stepsTitle}</h3>
        <ol>
          {t.studio.steps.map(([a, b], i) => (
            <li key={a}>
              <span className="step-n" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <strong>{a}</strong>
                <p>{b}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** An illustrated map of the streets around the studio, not to scale. */
function GraciaMap({ t }: { t: Copy }) {
  const m = t.where.map;
  return (
    <svg className="gmap" viewBox="0 0 520 400" role="img" aria-label={t.where.mapAria}>
      <rect width="520" height="400" rx="26" fill="#e3dacb" />
      <g stroke="#f6f1e8" strokeLinecap="round" fill="none">
        <path d="M-10 44 L530 30" strokeWidth="8" />
        <path d="M-10 128 L530 116" strokeWidth="11" />
        <path d="M-10 214 L530 206" strokeWidth="8" />
        <path d="M-10 300 L530 292" strokeWidth="8" />
        <path d="M-10 372 L530 364" strokeWidth="15" />
        <path d="M112 -10 L136 410" strokeWidth="17" />
        <path d="M222 -10 L236 410" strokeWidth="8" />
        <path d="M326 -10 L340 410" strokeWidth="11" />
        <path d="M432 -10 L444 410" strokeWidth="8" />
      </g>
      {/* Plaça del Sol */}
      <rect x="150" y="226" width="64" height="56" rx="6" fill="#f6f1e8" />
      {[
        [162, 238],
        [200, 240],
        [170, 270],
        [204, 268],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill="#a9b89a" />
      ))}
      <text x="182" y="302" className="gmap-small" textAnchor="middle">
        {m.sun}
      </text>
      {/* street names */}
      <text className="gmap-street" transform="translate(104 300) rotate(-86.7)">
        {m.main}
      </text>
      <text className="gmap-street" transform="translate(350 330) rotate(-87.5)">
        {m.verdi}
      </text>
      <text className="gmap-street" x="380" y="108">
        {m.asturies}
      </text>
      {/* walk from the metro */}
      <path className="gmap-walk" d="M128 126 L330 118 L333 160" />
      {/* metro stops */}
      <g transform="translate(116 118)">
        <rect x="-15" y="-11" width="30" height="22" rx="6" fill="#2f9e44" />
        <text y="4.5" textAnchor="middle" className="gmap-line">
          L3
        </text>
      </g>
      <text x="56" y="100" className="gmap-small">
        Fontana
      </text>
      <g transform="translate(486 248)">
        <rect x="-15" y="-11" width="30" height="22" rx="6" fill="#f2c200" />
        <text y="4.5" textAnchor="middle" className="gmap-line dark">
          L4
        </text>
      </g>
      <text x="486" y="278" className="gmap-small" textAnchor="middle">
        Joanic
      </text>
      {/* the studio */}
      <g transform="translate(333 162)">
        <circle className="gmap-pulse" r="20" fill="#ec9358" opacity="0.25" />
        <circle r="10" fill="#ec9358" stroke="#fff" strokeWidth="3" />
        <rect x="16" y="-16" width="74" height="30" rx="15" fill="#2a211c" />
        <text x="53" y="4" textAnchor="middle" className="gmap-pin">
          {m.studio}
        </text>
      </g>
    </svg>
  );
}

export function Where({ t }: Base) {
  return (
    <section id="donde" className="block where" aria-labelledby="donde-title">
      <div className="where-head">
        <Head id="donde-title" kicker={t.where.kicker} title={t.where.title} />
        <p className="addr">{t.where.address}</p>
        <ul className="metro">
          {t.where.metro.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      <GraciaMap t={t} />
      <div className="where-more">
        <h3 className="hours-title">{t.where.hoursTitle}</h3>
        <dl className="hours">
          {t.where.hours.map(([d, h]) => (
            <div key={d}>
              <dt>{d}</dt>
              <dd>{h}</dd>
            </div>
          ))}
        </dl>
        <a className="btn ghost" href="mailto:hola@nucleo.example">
          {t.where.mail}
        </a>
      </div>
    </section>
  );
}

export function Faq({ t }: Base) {
  return (
    <section id="dudas" className="block faq" aria-labelledby="dudas-title">
      <Head id="dudas-title" kicker={t.faq.kicker} title={t.faq.title} />
      <div className="faq-list">
        {t.faq.items.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Final({ t, onGo }: Base & { onGo: () => void }) {
  return (
    <section className="final" aria-labelledby="final-title">
      <h2 id="final-title">{t.final.title}</h2>
      <p>{t.final.text}</p>
      <button type="button" className="btn apricot" onClick={onGo}>
        {t.final.cta}
      </button>
    </section>
  );
}
