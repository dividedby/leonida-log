import styles from "./SearchField.module.css";

/**
 * The search field (ADR 0015): a plain GET form to `/search`, one `q` input
 * and a visually hidden Search button, with no client JS and no suggestions as
 * you type. `value` keeps the query on the results page. A GET form writes
 * nothing, so it is not an offline write control (ADR 0013).
 */
export function SearchField({ value }: { value?: string }) {
  return (
    <form className={styles.form} method="get" action="/search" role="search">
      <svg
        className={styles.mag}
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="6.5" cy="6.5" r="4.5" />
        <path d="m10 10 4.5 4.5" />
      </svg>
      <input
        className={styles.input}
        type="search"
        name="q"
        defaultValue={value}
        maxLength={100}
        placeholder="Search what you've reached"
        aria-label="Search what you've reached"
        autoComplete="off"
        enterKeyHint="search"
      />
      <button className={styles.submit} type="submit">
        Search
      </button>
    </form>
  );
}
