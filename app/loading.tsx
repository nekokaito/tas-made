import SiteLoader from "@/components/shared/site-loader";

export default function Loading() {
  return (
    <div className="min-h-dvh" data-page-loading="" aria-busy="true">
      <SiteLoader inline label="Loading page" />
    </div>
  );
}
