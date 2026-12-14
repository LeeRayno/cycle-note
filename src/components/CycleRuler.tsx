import { useState } from "react";
import { ChevronLeft, ChevronRight, MoveHorizontal } from "lucide-react";
import { iso, MAX_START, MIN_START, parts, type calendarText, type Cycle, type Day } from "@/lib/cycle";
import type { Messages } from "@/i18n/dictionary";
import { center, rect, weight } from "@/lib/ruler";
import { useRulerDrag } from "@/hooks/useRulerDrag";
import styles from "./ruler.module.css";

type Props = {
  t: Messages["calculator"];
  calendar: ReturnType<typeof calendarText>;
  cycle: Cycle;
  resetId: number;
  onPreview: (value: Day | null) => void;
  onCommit: (value: Day) => void;
};

export default function CycleRuler({ calendar, t, cycle, ...options }: Props) {
  const { dateText, monthText, month, dayNumber } = calendar;
  const { start: origin, end } = cycle.months;
  const selected = cycle.period.start;
  const { viewport, bindings, panBindings, scrollable, dragging, position, step, selectDay } = useRulerDrag({
    selected, origin, end, range: cycle.window, fertile: cycle.fertile, ...options,
  });
  const [nearOvulation, setNearOvulation] = useState(false);
  const ovulationX = center(cycle.ovulation, origin, step);
  const selectedX = center(selected, origin, step);

  function jumpToMarker() {
    const view = viewport.current!;
    const middle = (cycle.fertile.start - origin + 5) * step;
    view.scrollTo({ left: (nearOvulation ? selectedX : middle) - view.clientWidth / 2 });
  }

  return (
    <div className={styles.ruler} data-dragging={dragging} data-compact={step < 22} data-dense={step < 17}>
      <div className={styles.heading}>
        <h2>{monthText(cycle.months)}</h2>
        <span id="hint"><MoveHorizontal size={17} />{scrollable && t.browse}{t.adjust}</span>
        <button className={styles.jump} disabled={dragging} onClick={jumpToMarker}>
          {nearOvulation ? t.showPeriod : t.showOvulation}
        </button>
      </div>
      <div className={styles.viewport} ref={viewport} role="region" aria-label={t.ruler} tabIndex={0}
        {...panBindings} data-scrollable={scrollable}
        onScroll={({ currentTarget: view }) => {
          if (!dragging) setNearOvulation(view.scrollLeft + view.clientWidth / 2 < (ovulationX + selectedX) / 2);
        }}>
        <div className={styles.rail}>
          <div className={styles.track} style={{ width: (end - origin) * step }}>
            <div className={styles.strip} aria-hidden="true">
              {cycle.bands.map(band => (
                <i key={band.start} data-band={band.phase} style={rect(band, origin, step)} />
              ))}
            </div>
            <div className={styles.dates} role="group" aria-label={t.start}>
              {Array.from({ length: end - origin }, (_, i) => {
                const day = origin + i;
                const { date } = parts(day);
                const active = day === selected;
                const ovulation = day === cycle.ovulation;
                const highlighted = (day >= cycle.fertile.start && day < cycle.fertile.end)
                  || (day >= selected && day < cycle.period.end);
                const base = active || ovulation ? 56 : date % 5 === 0 || date === 1 ? 24 : 16;
                const extra = position === null ? 0 : weight(day - position) * (active ? 8 : 22);
                const boundary = date === 1 && day !== origin;
                return (
                  <button key={day} type="button" className={styles.day} data-day={iso(day)}
                    data-active={active} data-ovulation={ovulation} data-highlighted={highlighted}
                    aria-label={dateText(day, true)} aria-pressed={active} tabIndex={-1}
                    disabled={day < MIN_START || day > MAX_START}
                    onClick={event => selectDay(event, day)} style={{ width: step }}>
                    {boundary && <span className={styles.month}>{month(day)}</span>}
                    <i style={{ height: base, transform: `scaleY(${1 + extra / base})` }} />
                    <span>{dayNumber(date)}</span>
                  </button>
                );
              })}
            </div>
            <time className={styles.ovulation} dateTime={iso(cycle.ovulation)} style={{ left: ovulationX }}>
              <span>{t.ovulation}</span>{dateText(cycle.ovulation)}
            </time>
            <div className={styles.marker}
              style={{ left: selectedX, transform: `translateX(${((position ?? selected) - selected) * step}px)` }}>
              <button className={styles.arrow} aria-label={t.earlier}
                disabled={dragging || selected === MIN_START} onClick={() => options.onCommit(selected - 1)}>
                <ChevronLeft size={17} />
              </button>
              <button {...bindings} role="slider" aria-label={t.start} aria-describedby="hint"
                aria-valuemin={MIN_START} aria-valuemax={MAX_START}
                aria-valuenow={selected} aria-valuetext={dateText(selected, true)}
                className={styles.handle}
                onKeyDown={event => {
                  if (dragging) return;
                  const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[event.key];
                  if (delta) {
                    event.preventDefault();
                    options.onCommit(selected + delta);
                  }
                }}>
                {dateText(selected)}
              </button>
              <button className={styles.arrow} aria-label={t.later}
                disabled={dragging || selected === MAX_START} onClick={() => options.onCommit(selected + 1)}>
                <ChevronRight size={17} />
              </button>
            </div>
            <div className={styles.bracket} style={rect(cycle.fertile, origin, step)}>
              {step < 22 ? t.bracketShort : t.bracket}
            </div>
          </div>
        </div>
      </div>
      <div className={styles.formula}>
        <span>{t.formula}</span>
        <span>{t.window}<b>{t.offset}</b>{t.total}</span>
      </div>
    </div>
  );
}
