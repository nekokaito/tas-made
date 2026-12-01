import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import styles from "@/components/custom-order/custom-order.module.css";
import CustomRequests from "@/components/custom-order/CustomRequests";
export default function CustomOrderSection() {
  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <Link href="/" className="back-button">
          <ArrowLeft size={16} aria-hidden="true" /> Back to home
        </Link>
        <header className={styles.header}>
          <h1 className="loubag-font">Your custom order</h1>
          <p>
            Tell us what you imagine. A color, a character, a little gift, or
            something entirely your own.
          </p>
        </header>
        <CustomRequests />
      </div>
    </main>
  );
}
