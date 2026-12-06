import Link from "next/link";
import type { CounterRowView } from "@/lib/collections";
import styles from "./CounterRow.module.css";

/** A count's place along the bar, as a CSS percentage. */
const at = (count: number, total: number) =>
  `${Math.min(100, (count / total) * 100).toFixed(1)}%`;

/**
 * The targets under the name: "100% at 100 · Trophy at 100 · You WAiNKer!".
 * A trophy whose target is the total reads "Trophy needs all". Null when the
 * set has neither, so the row shows no line.
 */
export function targetsLine(
  row: Pick<CounterRowView, "total" | "completionTarget" | "trophy">,
): string | null {
  const parts: string[] = [];
  if (row.completionTarget !== null) {
    parts.push(`100% at ${row.completionTarget}`);
  }
  if (row.trophy !== null) {
    const figure =
      row.trophy.target === row.total
        ? "Trophy needs all"
        : `Trophy at ${row.trophy.target}`;
    parts.push(`${figure} · ${row.trophy.name}`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * A collectible set on the Collections screen (ADR 0016): the name, "found of
 * total" and the targets, a stepper and a bar. − and + are 44px forms posting
 * the new count (`found`, never a delta) with the set's `id`; the number
 * between them is the `<summary>` of a `<details>` holding a number field for
 * big jumps. No client JS. A save re-keys the `<details>`, which closes it. The bar
 * has a pink tick at the completion target and a teal one at the trophy target,
 * each only where the view puts one (short of the total).
 *
 * A complete set (ADR 0023) counts its ticked spots: the stepper gives way to
 * a read-only "N of M found" with the same bar and ticks. A set counted in
 * sections, or one that names its unit, says "N of M sets" (or its unit) instead,
 * complete or not, in the labels too. A set with a page
 * (`href`) links its name there, with a chevron.
 *
 * On the set's own page `showName` is false: the hero already has the name and
 * the count, so the row leaves both out and keeps the targets line, the
 * stepper (a partial set) and the bar. The controls stay named for assistive
 * tech.
 */
export function CounterRow({
  id,
  name,
  found,
  total,
  completionTarget,
  trophy,
  ticks,
  complete,
  unit,
  href,
  showName = true,
  action,
}: CounterRowView & {
  /** False on the set's own page, where the hero says the name and count. */
  showName?: boolean;
  action: (formData: FormData) => void | Promise<void>;
}) {
  const targets = targetsLine({ total, completionTarget, trophy });
  // "5 of 18 sets" (or "5 of 18 meditations") for a set with a unit, else "5 of 18".
  const count = `${found} of ${total}${unit ? ` ${unit}` : ""}`;
  const step = (
    label: string,
    to: number,
    glyph: string,
    disabled: boolean,
  ) => (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="found" value={to} />
      <button
        type="submit"
        className={styles.step}
        disabled={disabled}
        aria-label={`${label} ${name}`}
      >
        {glyph}
      </button>
    </form>
  );
  return (
    <div className={styles.row}>
      {showName || targets !== null || !complete ? (
        <div className={styles.top}>
          <p className={styles.text}>
            {showName ? (
              <>
                <span className={styles.name}>
                  {href ? (
                    <Link className={styles.open} href={href}>
                      {name}
                      <svg
                        width="8"
                        height="14"
                        viewBox="0 0 8 14"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m1 1 6 6-6 6" />
                      </svg>
                    </Link>
                  ) : (
                    name
                  )}
                </span>
                <span className={styles.of}>
                  {count}
                  {complete && !unit ? " found" : ""}
                </span>
              </>
            ) : null}
            {targets ? <span className={styles.targets}>{targets}</span> : null}
          </p>
          {complete ? null : (
            <div className={styles.stepper}>
              {step("One fewer", Math.max(0, found - 1), "−", found <= 0)}
              <details key={`${id}-${found}`} name="counter-number">
                <summary
                  className={styles.value}
                  aria-label={`${name}, ${count}. Enter a number`}
                >
                  {found}
                </summary>
                <form action={action} className={styles.panel}>
                  <input type="hidden" name="id" value={id} />
                  <input
                    className={styles.field}
                    type="number"
                    name="found"
                    inputMode="numeric"
                    min={0}
                    max={total}
                    step={1}
                    required
                    defaultValue={found}
                    aria-label={`${name}, number found`}
                  />
                  <button
                    type="submit"
                    className={styles.save}
                    aria-label={`Save ${name}`}
                  >
                    Save
                  </button>
                </form>
              </details>
              {step(
                "One more",
                Math.min(total, found + 1),
                "+",
                found >= total,
              )}
            </div>
          )}
        </div>
      ) : null}
      <div
        className={styles.bar}
        role="progressbar"
        aria-label={`${name}: ${count}`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={found}
      >
        <div className={styles.fill} style={{ width: at(found, total) }} />
        {ticks.completion !== null ? (
          <i
            className={`${styles.tick} ${styles.completion}`}
            style={{ left: at(ticks.completion, total) }}
            title="100%"
          />
        ) : null}
        {ticks.trophy !== null ? (
          <i
            className={`${styles.tick} ${styles.trophy}`}
            style={{ left: at(ticks.trophy, total) }}
            title="Trophy"
          />
        ) : null}
      </div>
    </div>
  );
}
