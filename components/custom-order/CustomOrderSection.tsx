import Link from "next/link";
import { ArrowLeft, PencilLine } from "lucide-react";
import styles from "@/components/custom-order/custom-order.module.css";
import CustomRequests from "@/components/custom-order/CustomRequests";
import NotebookOpening from "@/components/custom-order/NotebookOpening";
interface CustomOrderSectionProps {
  introFontClassName?: string;
  requestCode?: string;
}

export default function CustomOrderSection({
  introFontClassName,
  requestCode,
}: CustomOrderSectionProps) {
  return (
    <main
      className={`${styles.page} ${requestCode ? styles.letterPage : styles.notebookPage}`}
    >
      <div className={requestCode ? styles.letterShell : styles.shell}>
        {requestCode ? (
          <>
            <Link href="/custom-order" className="back-button">
              <ArrowLeft size={16} aria-hidden="true" /> All requests
            </Link>
            <CustomRequests requestCode={requestCode} />
          </>
        ) : (
          <NotebookOpening>
            <header className={styles.header}>
              <div className={styles.titleFrame}>
                <PencilLine size={27} strokeWidth={1.4} aria-hidden="true" />
                <h1 className="loubag-font">Your custom order</h1>
                <p className={introFontClassName}>
                  Tell us what you imagine. A color, a character, a little gift,
                  or something entirely your own.
                </p>
              </div>
            </header>
            <div className={styles.notebookContent}>
              <CustomRequests />
            </div>
          </NotebookOpening>
        )}
      </div>
    </main>
  );
}
