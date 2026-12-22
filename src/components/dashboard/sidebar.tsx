"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import {
  ShoppingBag,
  Package,
  ReceiptText,
  Settings,
} from "lucide-react";
import styles from "./sidebar.module.css";

const navigation = [
  {
    label: "PDV",
    href: "/dashboard/pos",
    icon: ShoppingBag,
    activePaths: ["/dashboard/pos", "/dashboard/checkout"],
  },
  { label: "Produtos", href: "/dashboard/products", icon: Package },
  { label: "Vendas", href: "/dashboard/sales", icon: ReceiptText },
  { label: "Configurações", href: "/dashboard/settings", icon: Settings },
];

function NavigationLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Menu principal">
      {navigation.map(({ label, href, icon: Icon, activePaths = [href] }) => {
        const isActive = activePaths.some(
          (path) => pathname === path || pathname?.startsWith(`${path}/`)
        );

        return (
          <Link
            key={href}
            href={href}
            className={`pos-nav-link ${isActive ? "is-active" : ""}`}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon size={21} strokeWidth={1.8} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function ActiveNavigation() {
  return <NavigationLinks pathname={usePathname()} />;
}

export function Sidebar() {
  return (
    <aside className={`pos-sidebar ${styles.sidebar}`}>
      <Link
        href="/dashboard/pos"
        className="pos-brand"
        aria-label="Zimbo PDV"
      >
        <span className="pos-logo">Z</span>
        <strong>Zimbo</strong>
        <span className="pos-brand-caption">PDV</span>
      </Link>

      <Suspense fallback={<NavigationLinks pathname={null} />}>
        <ActiveNavigation />
      </Suspense>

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
