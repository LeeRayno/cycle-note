import { Droplet, Flower2, Leaf, TriangleAlert } from "lucide-react";
import type { DisplayProps } from "./RulerScale";
import styles from "./calculator.module.css";

export default function CycleResults({ calendar: { rangeText }, t, cycle }: DisplayProps) {
  const summaries = [
    { label: t.period, phase: "period", icon: Droplet, value: rangeText(cycle.period) },
    { label: t.fertile, phase: "fertile", icon: Flower2, value: rangeText(cycle.fertile) },
    { label: t.other, phase: "other", icon: Leaf, value: cycle.other.map(rangeText).join(t.separator) },
  ];

  return (
    <>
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
    </>
  );
}
