import { Sidebar } from "@/components/dashboard/sidebar";
import "./pos/pos.css";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="pos-shell">
      <Sidebar />

      <main className="pos-main">
        {children}
      </main>
    </div>
  );
}