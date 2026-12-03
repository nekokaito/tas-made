import Image from "next/image";
import styles from "./reels-backdrop.module.css";

export default function ReelsBackdrop() {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <div className={`${styles.paper} ${styles.leftPaper}`}>
        <Image
          className={styles.swatch}
          src="/footer/crochet-pink-cluster.png"
          alt=""
          width={128}
          height={128}
          sizes="(min-width: 1120px) 128px, 92px"
          draggable={false}
        />
      </div>
      <div className={`${styles.paper} ${styles.rightPaper}`}>
        <Image
          className={styles.sprig}
          src="/footer/crochet-lavender-stems.png"
          alt=""
          width={155}
          height={155}
          sizes="(min-width: 1120px) 155px, 105px"
          draggable={false}
        />
      </div>
    </div>
  );
}
