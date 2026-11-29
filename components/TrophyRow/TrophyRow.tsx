import { ChecklistRow } from "@/components/ChecklistRow/ChecklistRow";
import { Chip } from "@/components/Chip/Chip";
import type { TrophyRowView } from "@/lib/trophies";
import styles from "./TrophyRow.module.css";

/**
 * A trophy on the Trophies screen: a ChecklistRow whose label is the name and
 * whose inline tag is the grade, so the row's checkbox, optimistic tick,
 * 44px targets and offline handling are ChecklistRow's own. The requirement is
 * muted on the line under the name; a trophy with visible links adds the
 * "D of N linked done" chip (the countdown chip's outline) there and a details
 * chevron to `href`. Takes a TrophyRowView's fields plus the tick `action`.
 */
export function TrophyRow({
  id,
  name,
  grade,
  requirement,
  checked,
  linked,
  href,
  action,
  onToggle,
}: TrophyRowView & {
  action?: (formData: FormData) => void | Promise<void>;
  onToggle?: (id: string, next: boolean) => void;
}) {
  return (
    <ChecklistRow
      id={id}
      label={name}
      tag={grade}
      checked={checked}
      action={action}
      onToggle={onToggle}
      href={linked && href ? href : undefined}
      chips={
        <>
          <span className={styles.requirement}>{requirement}</span>
          {linked ? (
            <Chip variant="countdown">
              {linked.done} of {linked.total} linked done
            </Chip>
          ) : null}
        </>
      }
    />
  );
}
