import { useState } from "react";
import { ChevronLeft, ChevronRight, MoveHorizontal } from "lucide-react";
import { MAX_START, MIN_START, type Day } from "@/lib/cycle";
import { center } from "@/lib/ruler";
import { useRulerDrag } from "@/hooks/useRulerDrag";
import { Formula, RulerScale, type DisplayProps } from "./RulerScale";
import styles from "./ruler.module.css";

type Props = DisplayProps & {
  today: Day;
  resetId: number;
  onPreview: (value: Day | null) => void;
  onCommit: (value: Day) => void;
};

export default function CycleRuler({ calendar, t, cycle, today, ...options }: Props) {
  const { dateText, monthText } = calendar;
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
            <RulerScale calendar={calendar} t={t} cycle={cycle} step={step} today={today}
              position={position} selectDay={selectDay} />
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
          </div>
        </div>
      </div>
      <Formula t={t} />
    </div>
  );
}
