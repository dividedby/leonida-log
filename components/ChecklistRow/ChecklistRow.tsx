"use client";

import Link from "next/link";
import { useOptimistic, useRef } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { guardAction } from "@/lib/offline/guard";
import { useOffline } from "@/lib/offline/store";
import styles from "./ChecklistRow.module.css";

/**
 * A real checkbox in a label. Toggling submits the form: `action` receives
 * FormData with `id` and `checked` ("true" or "false", the new state), so a
 * server action can be bound without changing this component. The box flips
 * at once and settles on the `checked` prop when the action finishes.
 *
 * `tag` is the row's area name, shown inline after the label text as plain
 * muted text (not a chip), so it joins the checkbox's accessible name.
 * `chips` sit on their own line under the title and its tag, so a long title
 * keeps the row's full width.
 *
 * Offline (ADR 0013) the box is disabled and drawn dashed and faded; the row
 * text keeps full ink and the details link still works. The action runs
 * through `guardAction`, so a tick as the signal drops reverts the box.
 *
 * With `href` the row gets a details link beside the label, not inside it: a
 * link in the label would toggle the box.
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
}: {
  id: string;
  label: string;
  checked: boolean;
  action?: (formData: FormData) => void | Promise<void>;
  onToggle?: (id: string, next: boolean) => void;
  chips?: ReactNode;
  disabled?: boolean;
  href?: string;
  tag?: string;
}) {
  const offline = useOffline();
  const [optimistic, setOptimistic] = useOptimistic(
    checked,
    (_current, next: boolean) => next,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const checkedField = useRef<HTMLInputElement>(null);

  async function submit(formData: FormData) {
    const next = formData.get("checked") === "true";
    setOptimistic(next);
    onToggle?.(id, next);
    await guardAction(() => action?.(formData));
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    if (checkedField.current) {
      checkedField.current.value = String(event.currentTarget.checked);
    }
    formRef.current?.requestSubmit();
  }

  const rowClass = [
    styles.item,
    disabled ? styles.off : null,
    offline ? styles.offline : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <form ref={formRef} action={submit}>
      <input type="hidden" name="id" value={id} />
      <input
        ref={checkedField}
        type="hidden"
        name="checked"
        defaultValue={String(!checked)}
      />
      <div className={rowClass}>
        <label className={styles.row}>
          <span className={styles.control}>
            <input
              className={styles.input}
              type="checkbox"
              checked={optimistic}
              disabled={disabled || offline}
              onChange={handleChange}
            />
            <span className={styles.box} aria-hidden="true" />
          </span>
          <span className={styles.body}>
            <span className={styles.label}>
              {label}
              {tag ? (
                <span className={styles.tag}>
                  {" "}
                  <span className={styles.tagText}>
                    <span aria-hidden="true">·</span> {tag}
                  </span>
                </span>
              ) : null}
            </span>
            {chips ? <span className={styles.chips}>{chips}</span> : null}
          </span>
        </label>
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
