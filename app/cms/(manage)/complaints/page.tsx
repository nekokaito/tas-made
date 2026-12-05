import { z } from "zod";
import CmsComplaints from "@/components/cms/CmsComplaints";
import { readCmsComplaints } from "@/lib/cms/complaints";
import { uuid } from "@/lib/cms/schemas";

interface CmsComplaintsPageProps {
  searchParams: Promise<{
    page?: string | string[];
    record?: string | string[];
  }>;
}

const pageNumber = z.coerce.number().int().min(1).max(100000).catch(1);

export default async function CmsComplaintsPage({
  searchParams,
}: CmsComplaintsPageProps) {
  const params = await searchParams;
  const recordId = uuid.safeParse(params.record).data;
  const page = recordId ? 1 : pageNumber.parse(params.page);
  const { rows, hasNextPage } = await readCmsComplaints(page, recordId);

  return (
    <CmsComplaints
      complaints={rows}
      page={page}
      hasNextPage={hasNextPage}
      recordId={recordId}
    />
  );
}
