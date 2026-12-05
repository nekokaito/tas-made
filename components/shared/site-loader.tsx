import styles from "./site-loader.module.css";

export default function SiteLoader({
  label = "Loading…",
  compact = false,
  inline = false,
  className = "",
}: {
  label?: string;
  compact?: boolean;
  inline?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={`${styles.loader} ${compact ? styles.compact : inline ? styles.inline : ""} ${className}`}
    >
      <span className="sr-only">{label}</span>
      <div className={styles.mark} aria-hidden="true">
        <svg
          className={styles.drawing}
          viewBox="0 0 160 120"
          fill="none"
          focusable="false"
        >
          <ellipse
            cx="77"
            cy="100"
            rx="39"
            ry="5"
            fill="#ead6e6"
            opacity=".55"
          />
          <path
            className={styles.thread}
            d="M65 86C43 102 19 90 26 78c7-12 25 5 12 13-9 6-22 2-27-4"
            stroke="#b47e9e"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <g
            className={styles.yarn}
            stroke="#9b6284"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="78" cy="65" r="31" fill="#eed8e7" />
            <path d="M49 55c19-4 43 8 54 27M48 64c18-3 36 7 47 26M49 74c13-2 26 5 34 21M55 44c20-3 40 8 51 24M67 36c17 0 31 8 40 21" />
            <path d="M90 36c-21 6-37 26-34 49M101 45c-18 3-33 19-35 47M108 59c-15 2-27 14-30 36" />
            <path
              d="M64 40c-8 5-13 12-16 21"
              stroke="#fff7fc"
              strokeWidth="3"
            />
          </g>
          <g
            className={styles.hook}
            stroke="#89546f"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m99 64 28-42c5-8 13-3 9 3l-3 4" />
            <path d="m99 64 14-21" stroke="#c79bb8" strokeWidth="7" />
          </g>
          <path
            className={styles.heart}
            d="M32 33c-10-6-13 5 0 12 13-7 10-18 0-12Z"
            fill="#d4a2bf"
          />
          <path
            className={styles.sparkle}
            d="M119 74v10m-5-5h10M49 20v6m-3-3h6"
            stroke="#b78aa6"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <span className={styles.label}>Loading…</span>
      </div>
    </div>
  );
}
