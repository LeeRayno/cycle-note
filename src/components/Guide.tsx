"use client";

import { ChevronDown, CircleHelp, Globe2, X } from "lucide-react";
import { useRef } from "react";
import type { Messages } from "@/i18n/dictionary";

export function LanguagePicker({ path, label, children }: {
  path: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="language">
      <Globe2 size={16} />
      {/* Uncontrolled: a controlled value can wipe a pre-hydration selectOption. */}
      <select aria-label={label} key={path} defaultValue={path}
        onChange={event => location.assign(event.target.value)}>
        {children}
      </select>
      <ChevronDown size={14} />
    </label>
  );
}

export default function Guide({ t }: { t: Messages["guide"] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="guide" aria-label={t.open} onClick={() => dialog.current?.showModal()}>
        <CircleHelp size={17} /><span>{t.open}</span>
      </button>
      <dialog ref={dialog} aria-labelledby="guide-title">
        <form method="dialog"><button aria-label={t.close}><X size={21} /></button></form>
        <h2 id="guide-title">{t.title}</h2>
        {t.steps.map(step => (
          <section key={step.title}><h3>{step.title}</h3><p>{step.text}</p></section>
        ))}
        <p>{t.note}</p>
      </dialog>
    </>
  );
}
