import Link from "next/link";
import { ArrowLeft, PencilLine } from "lucide-react";
import styles from "@/components/custom-order/custom-order.module.css";
import CustomRequests from "@/components/custom-order/CustomRequests";
import NotebookOpening from "@/components/custom-order/NotebookOpening";
interface CustomOrderSectionProps {
  requestCode?: string;
}

export default function CustomOrderSection({
  requestCode,
}: CustomOrderSectionProps) {
  return (
    <main
      className={
        requestCode ? styles.page : `${styles.page} ${styles.notebookPage}`
      }
    >
      <div className={styles.shell}>
        <Link href="/" className="back-button">
          <ArrowLeft size={16} aria-hidden="true" /> Back to home
        </Link>
        {requestCode ? (
          <CustomRequests requestCode={requestCode} />
        ) : (
          <NotebookOpening>
            <header className={styles.header}>
              <div className={styles.titleFrame}>
                <PencilLine size={27} strokeWidth={1.4} aria-hidden="true" />
                <h1 className="loubag-font">Your custom order</h1>
                <p>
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
