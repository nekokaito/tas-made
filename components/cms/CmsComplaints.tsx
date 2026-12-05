import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import CmsPageTitle from "@/components/cms/CmsPageTitle";
import { CustomerThumbnail } from "@/components/cms/customer-thumbnail";
import { Button } from "@/components/ui/button";
import { display } from "@/lib/cms/client";
import type { CmsComplaint } from "@/lib/cms/complaints";

interface CmsComplaintsProps {
  complaints: CmsComplaint[];
  page: number;
  hasNextPage: boolean;
  recordId?: string;
}

export default function CmsComplaints({
  complaints,
  page,
  hasNextPage,
  recordId,
}: CmsComplaintsProps) {
  return (
    <section className="grid gap-4" aria-labelledby="cms-complaints-title">
      <div>
        {recordId && (
          <Link href="/cms/complaints" className="back-button mb-4">
            <ArrowLeft aria-hidden="true" /> Back to complaints
          </Link>
        )}
        <CmsPageTitle section="complaints" id="cms-complaints-title" />
      </div>
      {complaints.length === 0 ? (
        <p className="rounded-xl border bg-white p-5 text-muted-foreground">
          {recordId
            ? "This complaint is unavailable."
            : "No complaints have been received."}
        </p>
      ) : (
        <ul className="grid min-w-0 gap-3">
          {complaints.map((complaint) => (
            <li
              key={complaint.id}
              className="min-w-0 rounded-xl border bg-white p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {complaint.customer && (
                    <CustomerThumbnail
                      imageUrl={complaint.customer.image_url}
                      alt=""
                    />
                  )}
                  <h2 className="font-semibold wrap-anywhere">
                    {complaint.customer?.name ?? "Anonymous"}
                  </h2>
                </div>
                <time
                  dateTime={complaint.created_at}
                  className="text-xs text-muted-foreground"
                >
                  {display(complaint.created_at, "created_at")}
                </time>
              </div>
              <p className="mt-3 text-sm whitespace-pre-wrap wrap-anywhere">
                {complaint.message}
              </p>
            </li>
          ))}
        </ul>
      )}
      {!recordId && (page > 1 || hasNextPage) && (
        <nav
          aria-label="Complaints pages"
          className="flex flex-wrap items-center gap-3"
        >
          {page > 1 && (
            <Link
              href={`/cms/complaints?page=${page - 1}`}
              className="back-button"
            >
              <ChevronLeft aria-hidden="true" /> Previous page
            </Link>
          )}
          <span className="text-sm text-muted-foreground">Page {page}</span>
          {hasNextPage && (
            <Button asChild variant="outline">
              <Link href={`/cms/complaints?page=${page + 1}`}>
                Next page <ChevronRight aria-hidden="true" />
              </Link>
            </Button>
          )}
        </nav>
      )}
    </section>
  );
}
