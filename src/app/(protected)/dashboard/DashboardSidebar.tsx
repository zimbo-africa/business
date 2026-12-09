'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag, Package, ReceiptText, Settings } from "lucide-react";

const navigation = [
  { label: "PDV", href: "/dashboard/pos", icon: ShoppingBag },
  { label: "Produtos", href: "/dashboard/products", icon: Package },
  { label: "Vendas", href: "/dashboard/sales", icon: ReceiptText },
  { label: "Configurações", href: "/dashboard/settings", icon: Settings },
];

export default function DashboardSidebar() {
  const pathname = usePathname();

  return (
    <aside className="pos-sidebar">
      <Link href="/dashboard/pos" className="pos-brand" aria-label="Zimbo PDV">
        <span className="pos-logo">Z</span>
        <strong>Zimbo</strong>
        <span className="pos-brand-caption">PDV</span>
      </Link>
      <nav aria-label="Menu principal">
        {navigation.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={href === pathname ? "pos-nav-link is-active" : "pos-nav-link"}
            aria-current={href === pathname ? "page" : undefined}
          >
            <Icon size={21} strokeWidth={1.8} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="pos-account">
        <span className="pos-avatar yellow">PE</span>
        <div>
          <strong>Padaria Estrela</strong>
          <Link href="/login">Sair</Link>
        </div>
      </div>
    </aside>
  );
}
