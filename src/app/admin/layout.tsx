import { AdminNav } from "@/components/admin-nav";
import { requireAdminEnrollment } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Enrollment-safe gate: an admin who has not enabled 2FA can still reach
  // /admin/security. Pages themselves apply the stricter requireAdmin gate.
  const actor = await requireAdminEnrollment();

  return (
    <>
      <AdminNav role={actor.role} totpEnabled={Boolean(actor.totpEnabledAt)} />
      {children}
    </>
  );
}
