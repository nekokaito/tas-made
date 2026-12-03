import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./reels.module.css";

interface ReelMatProps {
  children: ReactNode;
}

export default function ReelMat({ children }: ReelMatProps) {
  return (
    <div className={styles.mat}>
      {children}
      <Image
        className={styles.bloom}
        src="/footer/crochet-pink-bloom.png"
        alt=""
        width={76}
        height={76}
        sizes="(max-width: 480px) 52px, 76px"
        draggable={false}
      />
    </div>
  );
}
