import type { ReactNode } from 'react';
import { Sidebar } from '@/components/dashboard/sidebar';
import './pos/pos.css';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#eae9f3]">
      <div className="pos-shell mx-auto max-w-[1400px] border-x border-[#dfdef2]">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}
