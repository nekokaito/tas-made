import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/cms/auth";
import { CmsError } from "@/lib/cms/errors";
import { CmsShell } from "@/components/cms/shell";

export const dynamic = "force-dynamic";

export default async function ManagementLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin().catch((error: unknown) => {
    if (error instanceof CmsError && [401, 403].includes(error.status))
      redirect("/cms/login");
    throw error;
  });
  return (
    <CmsShell
      key={session.admin.id}
      adminId={session.admin.id}
      profile={{
        name: session.admin.name,
        email: session.admin.email,
        phone: session.admin.phone,
        image_url: session.admin.image_url,
      }}
    >
      {children}
    </CmsShell>
  );
}
