import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import BagTrigger from "@/components/shared/bag-trigger";
import styles from "./checkout.module.css";

interface CheckoutShellProps {
  children: ReactNode;
}

export default function CheckoutShell({ children }: CheckoutShellProps) {
  return (
    <main className={styles.page}>
      <header className={styles.heading}>
        <BagTrigger className="back-button">
          <ArrowLeft aria-hidden="true" /> Back to your bag
        </BagTrigger>
        <h1 data-onboarding-checkout>
          Checkout<span>.</span>
        </h1>
      </header>
      {children}
    </main>
  );
}
