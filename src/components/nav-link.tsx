"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = href === "/panel" ? pathname === "/panel" : pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
        active ? "bg-emerald-50 text-emerald-800" : "text-zinc-600 hover:bg-zinc-100"
      }`}
    >
      {children}
    </Link>
  );
}
