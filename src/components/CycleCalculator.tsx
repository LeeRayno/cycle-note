"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays, ChevronDown, ChevronLeft, ChevronRight,
  LockKeyhole, Minus, Plus, RotateCcw, Timer,
} from "lucide-react";
import {
  calculate, calendarText, defaultStart, DEFAULT_LENGTH, iso, MAX_START,
  MIN_START, parseDay, type Day,
} from "@/lib/cycle";
import type { CalculatorProps } from "@/i18n/dictionary";
import CycleResults from "./CycleResults";
import CycleRuler from "./CycleRuler";
import styles from "./calculator.module.css";

// Pre-render the FAQ example so crawlers and the first paint share one full
// control shell (steppers, reset, ruler). After mount, today follows the device.
const EXAMPLE_START = parseDay("2026-12-15")!;

export default function CycleCalculator({ locale, t }: CalculatorProps) {
  const [today, setToday] = useState(EXAMPLE_START);

  useEffect(() => {
    let timer = 0;
    function refresh() {
      setToday(defaultStart());
      clearTimeout(timer);
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return (
    <section className={styles.panel} aria-label={t.region}>
      <Calculator locale={locale} t={t} today={today} />
    </section>
  );
}

function Calculator({ locale, t, today }: CalculatorProps & { today: Day }) {
  const calendar = useMemo(() => calendarText(locale), [locale]);
  const { dateText, rangeText, duration } = calendar;
  const [picked, setPicked] = useState<Day | null>(null);
  const start = picked ?? today;
  const [length, setLength] = useState(DEFAULT_LENGTH);
  const [draft, setDraft] = useState<Day | null>(null);
  const [error, setError] = useState(false);
  const [resetId, setResetId] = useState(0);
  const shown = draft ?? start;
  const committed = calculate(start, length);
  const cycle = draft === null ? committed : calculate(shown, length);
  const dragging = draft !== null;

  function commit(value: Day) {
    if (value < MIN_START || value > MAX_START) return;
    setPicked(value);
    setDraft(null);
    setError(false);
  }

  function reset() {
    setPicked(null);
    setLength(DEFAULT_LENGTH);
    setError(false);
    setResetId(id => id + 1);
  }

  return (
    <>
      <fieldset className={styles.controls} disabled={dragging}>
        <div className={styles.field}>
          <div className={styles.label}>
            <CalendarDays />{t.start}
            {picked === null && <small>{t.example}</small>}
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
      <CycleRuler calendar={calendar} t={t} cycle={cycle} today={today}
        onPreview={setDraft} onCommit={commit} resetId={resetId} />
      <CycleResults calendar={calendar} t={t} cycle={cycle} />
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {t.start}: {dateText(start, true)}; {t.period}: {rangeText(committed.period)};
        {t.ovulation}: {dateText(committed.ovulation, true)}; {t.fertile}: {rangeText(committed.fertile)}
      </span>
    </>
  );
}
