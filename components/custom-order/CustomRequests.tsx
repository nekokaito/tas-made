"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useCatalog } from "@/hooks/useCatalog";
import { useCartStore } from "@/lib/cart-store";
import {
  customRequestApi,
  type CustomOrderList,
  productFromCustomOrder,
} from "@/lib/custom-orders";
import styles from "@/components/custom-order/custom-order.module.css";
import SiteLoader from "@/components/shared/site-loader";
import { useCustomOrderMutation } from "@/hooks/useCustomOrderMutation";
import { useCustomOrderDraft } from "@/hooks/useCustomOrderDraft";
import CustomRequestForm from "@/components/custom-order/CustomRequestForm";
import CustomRequestDetail from "@/components/custom-order/CustomRequestDetail";
import CustomRequestList from "@/components/custom-order/CustomRequestList";
interface CustomRequestsProps {
  requestCode?: string;
}

export default function CustomRequests({ requestCode }: CustomRequestsProps) {
  const { data } = useCustomerSession();
  return (
    <CustomOrderContent
      key={`${data?.customer.id ?? "guest"}:${requestCode ?? ""}`}
      requestCode={requestCode}
    />
  );
}

interface CustomOrderContentProps {
  requestCode?: string;
}

function CustomOrderContent({ requestCode }: CustomOrderContentProps) {
  const catalog = useCatalog();
  const { data } = catalog;
  const products = data?.products ?? [];
  const session = useCustomerSession();
  const customerId = session.data?.customer.id;
  const requests = useQuery({
    queryKey: requestCode
      ? ["customer", "custom-orders", customerId, requestCode]
      : ["customer", "custom-orders", customerId],
    enabled: !!customerId,
    queryFn: async ({ signal }) => {
      const data = await customRequestApi<CustomOrderList>(
        { signal },
        requestCode ? { request: requestCode } : undefined,
      );
      if (data.customerId !== customerId)
        throw new Error("Your account changed. Please reload.");
      return data;
    },
    retry: false,
    refetchInterval: 30_000,
  });
  const orders = requests.data?.orders ?? [];
  const loading = session.isPending || (!!customerId && requests.isPending);
  const [view, setView] = useState<"list" | "form">("list");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const { cache, mutation } = useCustomOrderMutation(customerId);
  const saving = mutation.isPending;
  const addCustomOrderItem = useCartStore((state) => state.addCustomOrderItem);
  const selected = orders.find(
    (order) => order.product_code === (requestCode ?? selectedCode),
  );
  const draft = useCustomOrderDraft(
    saving,
    setError,
    (form) => mutation.mutateAsync({ method: "POST", body: form }),
    (order) => {
      cache.setQueryData<CustomOrderList>(
        ["customer", "custom-orders", customerId],
        (previous) => ({
          customerId: customerId!,
          orders: [
            order,
            ...(previous?.orders ?? []).filter((item) => item.id !== order.id),
          ],
        }),
      );
      setSelectedCode(order.product_code);
      setView("list");
    },
  );
  async function reviewProposal(status: "accepted" | "declined") {
    if (!selected || selected.status !== "quoted" || saving) return;
    setError("");
    try {
      const order = await mutation.mutateAsync({
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, status }),
      });
      if (order.status === "accepted") {
        await useCartStore.persist.rehydrate();
        addCustomOrderItem(productFromCustomOrder(order, products));
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Your decision could not be saved. Please retry.",
      );
    }
  }
  return (
    <>
      {(error || session.error || requests.error) && (
        <div role="alert" className={styles.error}>
          {error || session.error?.message || requests.error?.message}
          <button
            type="button"
            className={styles.textButton}
            onClick={() =>
              void (customerId ? requests.refetch() : session.refetch())
            }
          >
            Retry
          </button>
        </div>
      )}
      {!loading && !customerId ? (
        <section className={styles.empty}>
          <h2 className="loubag-font">Sign in to send a custom request</h2>
          <p>Your requests and our proposals will be saved to your account.</p>
          <Link href="/login" className={styles.primaryButton}>
            Sign in <ArrowRight size={18} />
          </Link>
        </section>
      ) : view === "form" ? (
        <CustomRequestForm
          draft={draft}
          catalog={catalog}
          saving={saving}
          onBack={() => {
            setView("list");
            setError("");
          }}
        />
      ) : selected ? (
        <CustomRequestDetail
          selected={selected}
          standalone={!!requestCode}
          products={products}
          saving={saving}
          reviewProposal={reviewProposal}
          onBack={() => {
            setSelectedCode(null);
            setError("");
          }}
        />
      ) : loading ? (
        <SiteLoader inline label="Gathering your custom requests…" />
      ) : requests.isError ? (
        <div className={styles.empty}>
          Your requests could not be loaded. Please retry.
        </div>
      ) : requestCode ? (
        <section className={styles.empty}>
          <p role="status">That custom request is unavailable.</p>
        </section>
      ) : (
        <>
          {selectedCode && (
            <p role="status">That custom request is unavailable.</p>
          )}
          <div className="space-y-8">
            <CustomRequestList
              orders={orders.filter((order) => order.is_product_request)}
              referenceProducts={products}
              onSelect={setSelectedCode}
              isProductRequestList
            />
            <CustomRequestList
              orders={orders.filter((order) => !order.is_product_request)}
              onCreate={() => setView("form")}
              onSelect={setSelectedCode}
            />
          </div>
        </>
      )}
    </>
  );
}
