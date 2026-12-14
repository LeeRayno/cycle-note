import { useEffectEvent, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { MAX_START, MIN_START, type Day, type Span } from "../lib/cycle";
import { center, detent, rulerLayout } from "../lib/ruler";

type Options = {
  selected: Day;
  origin: Day;
  end: Day;
  range: Span;
  fertile: Span;
  resetId: number;
  onPreview: (value: Day | null) => void;
  onCommit: (value: Day) => void;
};

type Session = {
  id: number;
  start: Day;
  scroll: number;
  anchor: number;
  grip: number;
  down: number;
  pointer: number;
  width: number;
  pan: number;
  lastTime: number;
  frame: number;
  preview: Day;
  step: number;
  haptics: boolean;
};

function fadeEdges(view: HTMLElement, redStart: number, redEnd: number) {
  const left = view.scrollLeft;
  const right = view.scrollWidth - view.clientWidth - left;
  const gap = redStart - left;
  const fade = gap >= 0 ? Math.min(gap, 24) : 24;
  view.style.setProperty("--fade-left", left > 0 ? `${fade}px` : "0px");
  const gapRight = left + view.clientWidth - redEnd;
  const fadeRight = gapRight >= 0 ? Math.min(gapRight, 8) : 8;
  view.style.setProperty("--fade-right", right > 0 ? `${fadeRight}px` : "0px");
}

export function useRulerDrag({ selected, origin, end, range, fertile, resetId, onPreview, onCommit }: Options) {
  const viewport = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const session = useRef<Session | null>(null);
  const pan = useRef<{ id: number; x: number; y: number; scroll: number } | null>(null);
  const suppressDayClick = useRef(false);
  const restore = useRef<number | null>(null);
  const resting = useRef<{ origin: Day; scroll: number; width: number } | null>(null);
  const [position, setPosition] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const { step, inset } = rulerLayout(width || 992, selected, range);
  const redStart = (fertile.start - origin) * step;
  const redEnd = (fertile.end - origin) * step;

  useLayoutEffect(() => {
    const view = viewport.current!;
    const measure = () => setWidth(view.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(view);
    return () => observer.disconnect();
  }, []);

  const updateEdges = useEffectEvent((view: HTMLDivElement) => {
    if (session.current) return;
    const left = view.scrollLeft;
    const right = left + view.clientWidth;
    if (resting.current) resting.current.scroll = left;
    fadeEdges(view, redStart, redEnd);

    // Keep the buttons reachable without shifting any dates. When the pill
    // approaches the boundary, its pointer stays on the selected tick.
    const half = step < 22 ? 64 : 72;
    const x = center(selected, origin, step);
    const shift = redEnd <= right ? Math.max(0, x + half + 8 - right) : 0;
    const separation = half + (step < 22 ? 52 : 96);
    const redX = (redStart + redEnd + step) / 2;
    const redShift = shift ? Math.max(0, redX + separation - (x - shift)) : 0;
    view.style.setProperty("--pill-shift", `${shift}px`);
    view.style.setProperty("--red-shift", `${redShift}px`);
    view.toggleAttribute("data-beyond-edge", shift > half);
  });

  useLayoutEffect(() => {
    const view = viewport.current!;
    const onScroll = () => updateEdges(view);
    view.addEventListener("scroll", onScroll);
    return () => view.removeEventListener("scroll", onScroll);
  }, []);

  // During capture there is a viewport of empty buffer on each side. Express
  // scroll relative to a fixed day, so prepending/removing a month costs no drift.
  useLayoutEffect(() => {
    const view = viewport.current!;
    const drag = session.current;
    if (drag) {
      view.scrollLeft = drag.width + center(drag.start, origin, drag.step) - drag.anchor + drag.pan;
      return;
    }
    const previous = resting.current;
    let left: number;
    if (restore.current !== null) {
      left = restore.current;
      restore.current = null;
    } else if (!previous || previous.width !== width) {
      left = redStart - inset;
    } else {
      // Keep the same date at the left edge even when a month was prepended.
      // Ignore the temporary drag buffer and the browser's scroll clamping.
      left = previous.scroll + (previous.origin - origin) * step;
      if (redStart < left) {
        left = redStart;
      } else if (redEnd > left + view.clientWidth) {
        // When jumping forward beyond the visible dates, bring the handle
        // back as well so the next edit is reachable.
        const handleRight = center(selected, origin, step) + (step < 22 ? 64 : 72);
        left = Math.min(redStart, Math.max(redEnd, handleRight) - view.clientWidth);
      }
    }
    if (view.scrollLeft !== left) view.scrollLeft = Math.max(0, left);
    resting.current = { origin, scroll: view.scrollLeft, width };
    updateEdges(view);
  }, [position, selected, origin, end, redStart, redEnd, inset, width, step, resetId]);

  function sample(drag: Session) {
    const delta = drag.pointer - drag.down + drag.pan;
    const raw = Math.max(MIN_START, Math.min(MAX_START, drag.start + delta / drag.step));
    const notch = detent(raw, drag.preview, drag.start);
    setPosition(notch.position);
    if (notch.day !== drag.preview) {
      drag.preview = notch.day;
      onPreview(notch.day);
      if (drag.haptics) {
        try {
          navigator.vibrate?.(8);
        } catch {
          // Some embedded browsers expose the API but disallow vibration.
          drag.haptics = false;
        }
      }
    }
  }

  function frame(now: number) {
    const drag = session.current;
    if (!drag) return;
    const x = drag.grip + drag.pointer - drag.down;
    const edge = x < 32 ? x - 32 : Math.max(0, x - drag.width + 32);
    const elapsed = Math.max(0, Math.min(32, now - drag.lastTime));
    drag.lastTime = now;
    const speed = Math.max(-1, Math.min(1, edge / 32));
    drag.pan += speed * elapsed * drag.step * 0.012;
    sample(drag);
    drag.frame = edge ? requestAnimationFrame(frame) : 0;
  }

  // Capture mouse drags on the date itself so a stationary press still
  // produces a button click. Touch keeps the browser's native scrolling.
  function beginPan(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || session.current || pan.current) return;
    const view = event.currentTarget;
    const button = (event.target as Element).closest("button");
    if (button && !button.hasAttribute("data-day")) return;
    suppressDayClick.current = false;
    if (event.pointerType === "mouse") {
      event.preventDefault();
      (button ?? view).setPointerCapture(event.pointerId);
    }
    pan.current = { id: event.pointerId, x: event.clientX, y: event.clientY, scroll: view.scrollLeft };
  }

  function movePan(event: PointerEvent<HTMLDivElement>) {
    const start = pan.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = start.x - event.clientX;
    if (!suppressDayClick.current && Math.hypot(dx, start.y - event.clientY) < 5) return;
    // Keep suppressing the click even if a drag ends back on the same date.
    suppressDayClick.current = true;
    if (event.pointerType === "mouse") event.currentTarget.scrollLeft = start.scroll + dx;
  }

  function endPan(event: PointerEvent<HTMLDivElement>) {
    const start = pan.current;
    if (!start || start.id !== event.pointerId) return;
    if (event.type !== "pointerup" || Math.abs(event.currentTarget.scrollLeft - start.scroll) >= 5) {
      suppressDayClick.current = true;
    }
    pan.current = null;
  }

  function selectDay(event: MouseEvent<HTMLButtonElement>, day: Day) {
    if (session.current || (event.detail !== 0 && suppressDayClick.current)) return;
    onCommit(day);
  }

  function begin(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || session.current || pan.current) return;
    const view = viewport.current!;
    const button = event.currentTarget;
    const box = button.getBoundingClientRect();
    button.setPointerCapture(event.pointerId);
    session.current = {
      id: event.pointerId, start: selected, preview: selected, step,
      haptics: event.pointerType === "touch" || window.matchMedia("(pointer: coarse)").matches,
      anchor: center(selected, origin, step) - view.scrollLeft
        + Math.max(0, (view.clientWidth - (end - origin) * step) / 2),
      grip: box.left + box.width / 2 - view.getBoundingClientRect().left,
      down: event.clientX, pointer: event.clientX, scroll: view.scrollLeft,
      width: view.clientWidth, pan: 0, lastTime: performance.now(), frame: 0,
    };
    onPreview(selected);
    setPosition(selected);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const drag = session.current;
    if (!drag || drag.id !== event.pointerId) return;
    drag.pointer = event.clientX;
    if (!drag.frame) {
      drag.lastTime = performance.now();
      drag.frame = requestAnimationFrame(frame);
    }
  }

  function finish(event?: PointerEvent<HTMLButtonElement>) {
    const drag = session.current;
    if (!drag || (event && event.pointerId !== drag.id)) return;
    session.current = null;
    cancelAnimationFrame(drag.frame);
    if (event) {
      drag.pointer = event.clientX;
      sample(drag);
      if (resting.current) resting.current.scroll = drag.scroll + drag.pan;
      onCommit(drag.preview);
    } else {
      restore.current = drag.scroll;
      onPreview(null);
    }
    setPosition(null);
    const button = handle.current;
    if (button?.hasPointerCapture(drag.id)) button.releasePointerCapture(drag.id);
  }

  function cancelPointer(event: PointerEvent<HTMLButtonElement>) {
    if (session.current?.id === event.pointerId) finish();
  }

  const dragging = position !== null;
  const cancelDrag = useEffectEvent(() => finish());
  useLayoutEffect(() => {
    if (!dragging) return;
    const cancel = () => cancelDrag();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", cancel);
      window.removeEventListener("blur", cancel);
      if (session.current) cancelAnimationFrame(session.current.frame);
    };
  }, [dragging]);

  return {
    viewport, position, dragging, step, selectDay, scrollable: (end - origin) * step > width,
    panBindings: {
      onPointerDown: beginPan, onPointerMove: movePan, onPointerUp: endPan,
      onPointerCancel: endPan, onLostPointerCapture: endPan,
    },
    bindings: {
      ref: handle, onPointerDown: begin, onPointerMove: move, onPointerUp: finish,
      onPointerCancel: cancelPointer, onLostPointerCapture: cancelPointer,
    },
  };
}
