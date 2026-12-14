"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Droplet, Flower2,
  Leaf, LockKeyhole, Minus, Plus, RotateCcw, Timer, TriangleAlert,
} from "lucide-react";
import {
  calculate, calendarText, defaultStart, DEFAULT_LENGTH, iso, MAX_START,
  MIN_START, parseDay, type Day,
} from "@/lib/cycle";
import type { CalculatorProps } from "@/i18n/dictionary";
import CycleRuler from "./CycleRuler";
import styles from "./calculator.module.css";

const subscribe = () => () => {};

export default function CycleCalculator({ locale, t }: CalculatorProps) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <section className={styles.panel} aria-label={t.region}>
      {mounted ? <Calculator locale={locale} t={t} /> : <div className={styles.placeholder} aria-busy="true">
        <noscript>{t.noScript}</noscript>
      </div>}
    </section>
  );
}

function Calculator({ locale, t }: CalculatorProps) {
  const calendar = useMemo(() => calendarText(locale), [locale]);
  const { dateText, rangeText, duration } = calendar;
  const [start, setStart] = useState<Day>(() => defaultStart());
  const [length, setLength] = useState(DEFAULT_LENGTH);
  const [draft, setDraft] = useState<Day | null>(null);
  const [example, setExample] = useState(true);
  const [error, setError] = useState(false);
  const [resetId, setResetId] = useState(0);
  const shown = draft ?? start;
  const committed = calculate(start, length);
  const cycle = draft === null ? committed : calculate(shown, length);
  const dragging = draft !== null;

  function commit(value: Day) {
    if (value < MIN_START || value > MAX_START) return;
    setStart(value);
    setDraft(null);
    setExample(false);
    setError(false);
  }

  function reset() {
    setStart(defaultStart());
    setLength(DEFAULT_LENGTH);
    setExample(true);
    setError(false);
    setResetId(id => id + 1);
  }

  const summaries = [
    { label: t.period, phase: "period", icon: Droplet, value: rangeText(cycle.period) },
    { label: t.fertile, phase: "fertile", icon: Flower2, value: rangeText(cycle.fertile) },
    { label: t.other, phase: "other", icon: Leaf, value: cycle.other.map(rangeText).join(t.separator) },
  ];

  return (
    <>
      <fieldset className={styles.controls} disabled={dragging}>
        <div className={styles.field}>
          <div className={styles.label}>
            <CalendarDays />{t.start}
            {example && !dragging && length === DEFAULT_LENGTH && <small>{t.example}</small>}
          </div>
          <div className={styles.stepper}>
            <button aria-label={t.previous} disabled={start === MIN_START} onClick={() => commit(start - 1)}><ChevronLeft /></button>
            <label className={styles.picker}>
              {dateText(shown, true)} <ChevronDown size={15} />
              <input type="date" aria-label={t.choose} value={iso(shown)}
                autoComplete="off" min={iso(MIN_START)} max={iso(MAX_START)}
                onClick={event => {
                  const input = event.currentTarget;
                  if (!input.showPicker) return;
                  try {
                    input.showPicker();
                    event.preventDefault();
                  } catch {
                    // Embedded browsers can block showPicker; allow the native click.
                  }
                }}
                onChange={event => {
                  const value = parseDay(event.target.value);
                  if (value === null) setError(true);
                  else commit(value);
                }} />
            </label>
            <button aria-label={t.next} disabled={start === MAX_START} onClick={() => commit(start + 1)}><ChevronRight /></button>
          </div>
        </div>
        <div className={styles.field}>
          <div className={styles.label}><Timer />{t.length}</div>
          <div className={styles.stepper}>
            <button aria-label={t.decrease} disabled={length === 1} onClick={() => setLength(length - 1)}><Minus /></button>
              <span>{duration(length)}</span>
            <button aria-label={t.increase} disabled={length === 10} onClick={() => setLength(length + 1)}><Plus /></button>
          </div>
        </div>
        <div className={styles.field}>
          <div className={styles.label}><LockKeyhole />{t.ovulation}</div>
          <div className={styles.fixed}>{dateText(cycle.ovulation)}</div>
        </div>
        <button className={styles.reset} onClick={reset}><RotateCcw size={16} />{t.reset}</button>
      </fieldset>
      {error && <p className={styles.error} role="alert">{t.invalid}</p>}
      <CycleRuler calendar={calendar} t={t} cycle={cycle} onPreview={setDraft} onCommit={commit} resetId={resetId} />
      <dl className={styles.results}>
        {summaries.map(({ label, phase, icon: Icon, value }) => (
          <div key={phase} className={styles.result} data-phase={phase}>
            <dt><i><Icon size={21} /></i>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.legend}>
        <strong><TriangleAlert size={15} />{t.risk}</strong>
        <span>{t.outside}</span>
      </div>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {t.start}: {dateText(start, true)}; {t.period}: {rangeText(committed.period)};
        {t.ovulation}: {dateText(committed.ovulation, true)}; {t.fertile}: {rangeText(committed.fertile)}
      </span>
    </>
  );
}
