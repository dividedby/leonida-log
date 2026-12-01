"use client";

import Link from "next/link";
import { useOptimistic, useRef, useTransition } from "react";
import type { ChangeEvent, ReactNode } from "react";
import styles from "./ChecklistRow.module.css";

export type ChecklistRowProps = {
  id: string;
  label: string;
  checked: boolean;
  action?: (formData: FormData) => void | Promise<void>;
  onToggle?: (id: string, next: boolean) => void;
  chips?: ReactNode;
  disabled?: boolean;
  href?: string;
  tag?: string;
} & (
  | { spoiler?: undefined; ariaLabel?: string; description?: string }
  | { spoiler: ReactNode; ariaLabel: string; description?: never }
);

/**
 * A real checkbox in a label. Toggling calls `action` (in a transition, not
 * through the form's own submit) with FormData holding `id` and `checked`
 * ("true" or "false", the new state), so a
 * server action can be bound without changing this component. The box flips
 * at once and settles on the `checked` prop when the action finishes.
 *
 * `tag` is the row's area name, shown inline after the label text as plain
 * muted text (not a chip), so it joins the checkbox's accessible name.
 * `chips` sit on their own line under the title and its tag, so a long title
 * keeps the row's full width.
 *
 * With `href` the row gets a details link beside the label, not inside it: a
 * link in the label would toggle the box.
 *
 * `description` is a muted line under the title and its tag, above the chips.
 * `ariaLabel` names the checkbox itself. `spoiler` (a PoiSpoiler) takes the
 * title's place: it can't sit inside the label (a `<details>` there would
 * toggle the box), so the label holds only the box, named by `ariaLabel`, and
 * the spoiler, the tag and the chips sit beside it; `label` is then not
 * rendered, and `description` belongs in the spoiler. The types enforce this:
 * `spoiler` requires `ariaLabel` and forbids `description`.
 */
export function ChecklistRow({
  id,
  label,
  checked,
  action,
  onToggle,
  chips,
  disabled,
  href,
  tag,
  description,
  ariaLabel,
  spoiler,
}: ChecklistRowProps) {
  const [optimistic, setOptimistic] = useOptimistic(
    checked,
    (_current, next: boolean) => next,
  );
  const [, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const checkedField = useRef<HTMLInputElement>(null);

  async function submit(formData: FormData) {
    const next = formData.get("checked") === "true";
    setOptimistic(next);
    onToggle?.(id, next);
    await action?.(formData);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    if (!formRef.current) return;
    if (checkedField.current) {
      checkedField.current.value = String(event.currentTarget.checked);
    }
    // Not requestSubmit(): a form with a function action is reset by React when
    // the action's transition ends, and a controlled checkbox only has its
    // mount-time defaultChecked to go back to, so the box would show the old
    // state while React believes it is in sync.
    const formData = new FormData(formRef.current);
    startTransition(() => submit(formData));
  }

  const tagNode = tag ? (
    <span className={styles.tag}>
      {" "}
      <span className={styles.tagText}>
        <span aria-hidden="true">·</span> {tag}
      </span>
    </span>
  ) : null;
  const checkbox = (
    <span className={styles.control}>
      <input
        className={styles.input}
        type="checkbox"
        checked={optimistic}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={handleChange}
      />
      <span className={styles.box} aria-hidden="true" />
    </span>
  );

  return (
    <form ref={formRef} onSubmit={(event) => event.preventDefault()}>
      <input type="hidden" name="id" value={id} />
      <input
        ref={checkedField}
        type="hidden"
        name="checked"
        defaultValue={String(!checked)}
      />
      <div className={disabled ? `${styles.item} ${styles.off}` : styles.item}>
        {spoiler ? (
          <>
            <label className={`${styles.row} ${styles.boxOnly}`}>
              {checkbox}
            </label>
            <div className={styles.spoilerBody}>
              {spoiler}
              {tagNode}
              {chips ? <span className={styles.chips}>{chips}</span> : null}
            </div>
          </>
        ) : (
          <label className={styles.row}>
            {checkbox}
            <span className={styles.body}>
              <span className={styles.label}>
                {label}
                {tagNode}
              </span>
              {description ? (
                <span className={styles.description}>{description}</span>
              ) : null}
              {chips ? <span className={styles.chips}>{chips}</span> : null}
            </span>
          </label>
        )}
        {href ? (
          <Link
            className={styles.details}
            href={href}
            aria-label={`Details: ${label}`}
          >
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
        ) : null}
      </div>
    </form>
  );
}
