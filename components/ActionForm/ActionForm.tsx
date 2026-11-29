"use client";

import type { ReactNode } from "react";
import { guardAction } from "@/lib/offline/guard";
import { useOffline } from "@/lib/offline/store";
import styles from "./ActionForm.module.css";

/**
 * Every server-action form goes through this (ADR 0013; ESLint forbids a raw
 * `<form action=`). Offline, the fieldset is disabled, which natively disables
 * every button inside and leaves links (Cancel, Details) working. The action
 * runs through `guardAction`, so a write as the signal drops reverts instead
 * of erroring. `className` lands on the fieldset, so a form's flex layout
 * applies to the children directly; the form itself is `display: contents`
 * and takes no box.
 */
export function ActionForm({
  action,
  className,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  className?: string;
  children: ReactNode;
}) {
  const offline = useOffline();
  return (
    <form
      className={styles.form}
      action={(formData) => guardAction(() => action(formData))}
    >
      <fieldset
        disabled={offline}
        className={
          className ? `${styles.fieldset} ${className}` : styles.fieldset
        }
      >
        {children}
      </fieldset>
    </form>
  );
}
