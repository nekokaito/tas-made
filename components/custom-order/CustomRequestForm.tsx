import { ArrowLeft, ArrowRight, ImagePlus } from "lucide-react";
import type { useCatalog } from "@/hooks/useCatalog";
import CatalogState from "@/components/products/catalog-state";
import styles from "@/components/custom-order/custom-order.module.css";
import type { useCustomOrderDraft } from "@/hooks/useCustomOrderDraft";
interface CustomRequestFormProps {
  draft: ReturnType<typeof useCustomOrderDraft>;
  catalog: ReturnType<typeof useCatalog>;
  saving: boolean;
  onBack: () => void;
}
export default function CustomRequestForm({
  draft,
  catalog,
  saving,
  onBack,
}: CustomRequestFormProps) {
  const {
    title,
    setTitle,
    description,
    setDescription,
    referenceProductId,
    setReferenceProductId,
    photo,
    choosePhoto,
    setSubmissionId,
    submitOrder,
  } = draft;
  const products = catalog.data?.products ?? [];
  return (
    <section className={styles.panel} aria-labelledby="form-title">
      <button type="button" className="back-button" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" /> My requests
      </button>
      <h2 id="form-title" className="loubag-font">
        Let&apos;s make something lovely.
      </h2>
      <p className={styles.helper}>
        Share as much detail as you can. You can attach a picture or point us to
        a product you already love.
      </p>
      <form onSubmit={submitOrder} className={styles.form}>
        <fieldset disabled={saving} className="contents">
          <legend className="sr-only">Custom request details</legend>
          <div className={styles.field}>
            <label htmlFor="order-title">
              What would you like us to make? <span>*</span>
            </label>
            <input
              id="order-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setSubmissionId(null);
              }}
              placeholder="e.g. A tiny sunflower bouquet"
              required
              maxLength={100}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="order-description">
              Tell us about your idea <span>*</span>
            </label>
            <textarea
              id="order-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setSubmissionId(null);
              }}
              placeholder="Size, colors, details, occasion, or anything else we should know…"
              required
              minLength={10}
              maxLength={2000}
              rows={6}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="reference-product">
              Inspired by one of our products? <em>Optional</em>
            </label>
            <select
              id="reference-product"
              disabled={catalog.isPending || catalog.isError}
              value={referenceProductId}
              onChange={(event) => {
                setReferenceProductId(event.target.value);
                setSubmissionId(null);
              }}
            >
              <option value="">No product reference</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
            <CatalogState query={catalog} />
          </div>
          <div className={styles.field}>
            <label htmlFor="reference-photo">
              Add a reference picture <span>*</span>
            </label>
            <label className={styles.upload} htmlFor="reference-photo">
              <ImagePlus size={22} />
              <span>
                {photo ? photo.name : "Choose a JPG, PNG, or WebP image"}
              </span>
              <small>Up to 4 MiB</small>
            </label>
            <input
              id="reference-photo"
              type="file"
              required
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                choosePhoto(event.target.files?.[0]);
                setSubmissionId(null);
              }}
              className={styles.fileInput}
            />
          </div>
          <p className={styles.notice}>
            Your request will be sent to our team for review. We will send a
            price proposal or a review note to your account.
          </p>
          <button
            className={styles.primaryButton}
            type="submit"
            disabled={saving}
          >
            {" "}
            {saving ? "Saving…" : "Send my request"} <ArrowRight size={18} />
          </button>
        </fieldset>
      </form>
    </section>
  );
}
