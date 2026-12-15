"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { callApi } from "@/lib/client";

export type NavItem = { href: string; label: string };

export function Nav({ items, userName, role }: { items: NavItem[]; userName: string; role: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

  async function logout() {
    await callApi("POST", "/api/auth/logout");
    // Full page load on purpose: it clears every page kept in memory from this login.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <header className="bg-ink-900 text-ink-100 lg:fixed lg:inset-y-0 lg:w-56">
      <div className="flex items-center justify-between px-5 py-4">
        <Link href="/" className="text-lg font-semibold text-white">Logistics CRM</Link>
        <button type="button" className="min-h-10 rounded-md border border-ink-400 px-3 text-sm lg:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>Menu</button>
      </div>
      <div id="menu" className={`${open ? "block" : "hidden"} px-3 pb-5 lg:flex lg:h-[calc(100dvh-4.5rem)] lg:flex-col lg:justify-between lg:overflow-y-auto`}>
        <nav aria-label="Main" className="grid gap-0.5">
          {items.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)} aria-current={isActive(item.href) ? "page" : undefined}
              className={`rounded-md px-3 py-2 text-sm hover:bg-ink-800 ${isActive(item.href) ? "bg-ink-800 font-medium text-white" : ""}`}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 border-t border-ink-600 px-3 pt-4 text-sm">
          <p className="break-words">{userName}</p>
          <p className="text-xs text-ink-200">{role}</p>
          <button type="button" onClick={logout} className="mt-2 cursor-pointer underline underline-offset-2">Log out</button>
        </div>
      </div>
    </header>
  );
}
