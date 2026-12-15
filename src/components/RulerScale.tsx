import type { MouseEvent } from "react";
import type { Messages } from "@/i18n/dictionary";
import { iso, MAX_START, MIN_START, parts, type calendarText, type Cycle, type Day, type Span } from "@/lib/cycle";
import { center, rect, weight } from "@/lib/ruler";
import styles from "./ruler.module.css";

export type DisplayProps = {
  t: Messages["calculator"];
  calendar: ReturnType<typeof calendarText>;
  cycle: Cycle;
};

type LiveProps = DisplayProps & {
  step: number;
  today: Day;
  position: number | null;
  selectDay: (event: MouseEvent<HTMLButtonElement>, day: Day) => void;
};

export function RulerScale({ calendar, t, cycle, step, today, position, selectDay }: LiveProps) {
  const { dateText, dayNumber, month } = calendar;
  const { start: origin, end } = cycle.months;
  const selected = cycle.period.start;
  const x = (day: Day) => center(day, origin, step);
  function bandStyle(span: Span) {
    return rect(span, origin, step);
  }

  return (
    <>
      <div className={styles.strip} aria-hidden="true">
        {cycle.bands.map(band => (
          <i key={band.start} data-band={band.phase} style={bandStyle(band)} />
        ))}
      </div>
      <div className={styles.dates} role="group" aria-label={t.start}>
        {Array.from({ length: end - origin }, (_, i) => {
          const day = origin + i;
          const { date } = parts(day);
          const active = day === selected;
          const ovulation = day === cycle.ovulation;
          const base = active || ovulation ? 56 : date % 5 === 0 || date === 1 ? 24 : 16;
          const extra = position === null ? 0 : weight(day - position) * (active ? 8 : 22);
          return (
            <button key={day} type="button" className={styles.day} style={{ width: step }}
              data-day={iso(day)} data-active={active} data-ovulation={ovulation}
              data-highlighted={(day >= cycle.fertile.start && day < cycle.fertile.end)
                || (day >= selected && day < cycle.period.end)}
              aria-label={day === today ? `${dateText(day, true)}, ${t.today}` : dateText(day, true)}
              aria-pressed={active} tabIndex={-1}
              aria-current={day === today ? "date" : undefined}
              disabled={day < MIN_START || day > MAX_START}
              onClick={event => selectDay(event, day)}>
              {date === 1 && i > 0 && <span className={styles.month}>{month(day)}</span>}
              <i style={{ height: base, transform: `scaleY(${1 + extra / base})` }} />
              <span>{dayNumber(date)}</span>
            </button>
          );
        })}
      </div>
      <time className={styles.ovulation} dateTime={iso(cycle.ovulation)} style={{ left: x(cycle.ovulation) }}>
        <span>{t.ovulation}</span>{dateText(cycle.ovulation)}
      </time>
      <div className={styles.bracket} style={bandStyle(cycle.fertile)}>
        {step < 22 ? t.bracketShort : t.bracket}
      </div>
    </>
  );
}

export function Formula({ t }: Pick<DisplayProps, "t">) {
  return (
    <div className={styles.formula}>
      <span>{t.formula}</span>
      <span>{t.window}<b>{t.offset}</b>{t.total}</span>
    </div>
  );
}
