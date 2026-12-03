import ReelMat from "./ReelMat";
import ReelsBackdrop from "./ReelsBackdrop";
import backdrop from "./reels-backdrop.module.css";
import styles from "./reels.module.css";

export default function ReelsSkeleton() {
  return (
    <main className={backdrop.scene}>
      <ReelsBackdrop />
      <div className={styles.viewer}>
        <h1 className="sr-only">Reels</h1>
        <p className="sr-only" role="status">
          Loading reels
        </p>
        <div className={styles.controls} aria-hidden="true">
          <span className={styles.controlPlaceholder} />
          <span className={styles.controlPlaceholder} />
          <span className={styles.controlPlaceholder} />
        </div>
        <div className={styles.rail} aria-hidden="true">
          <div className={styles.slide}>
            <ReelMat>
              <div className={`${styles.videoOnly} ${styles.reelPlaceholder} motion-safe:animate-pulse`} />
            </ReelMat>
          </div>
        </div>
      </div>
    </main>
  );
}
