import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/AdminNav";
import { isAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: { default: "Studio", template: "%s · Studio · Inkwell Academy" },
  robots: { index: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await isAdmin();

  if (!admin) {
    return <>{children}</>;
  }

  return (
    <>
      <AdminNav />
      {children}
    </>
  );
}
