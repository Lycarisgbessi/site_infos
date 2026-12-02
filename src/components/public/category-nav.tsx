"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/public/homepage-data";

/**
 * Menu horizontal défilant (§05.2) — synchronisé en direct avec la taxonomie.
 * Une rubrique portant des sous-rubriques ouvre au survol / au clavier un
 * panneau déroulant listant celles-ci. Le panneau est positionné en `fixed`
 * (calculé sur le rectangle de l'item) : il échappe au conteneur à défilement
 * horizontal qui, sinon, rognerait tout contenu dépassant la barre.
 * Fermeture : sortie du survol, Échap, défilement, changement de route.
 */

interface OpenMenu {
  label: string;
  children: NavItem[];
  left: number;
  top: number;
}

export function CategoryNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState<OpenMenu | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  const close = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(null), 120);
  }, []);

  const openAt = useCallback((item: NavItem, el: HTMLElement) => {
    window.clearTimeout(closeTimer.current);
    if (!item.children || item.children.length === 0) {
      setOpen(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    setOpen({
      label: item.label,
      children: item.children,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 240)),
      top: rect.bottom + 6,
    });
  }, []);

  // Fermeture au changement de route (différé) / au défilement / à Échap
  useEffect(() => {
    const id = window.setTimeout(() => setOpen(null), 0);
    return () => window.clearTimeout(id);
  }, [pathname]);
  useEffect(() => {
    const onScroll = () => setOpen(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(closeTimer.current);
    };
  }, []);

  return (
    <>
      <div ref={rowRef} className="hidden items-center overflow-x-auto scrollbar-none md:flex">
        {items.map((item) => {
          const highlighted = Boolean((item as unknown as Record<string, unknown>).highlight);
          const openNewTab = Boolean(
            (item as unknown as Record<string, unknown>).openNewTab ??
              (item as unknown as Record<string, unknown>).open_new_tab
          );
          const hasChildren = Boolean(item.children && item.children.length > 0);
          const active = open?.label === item.label;
          return (
            <Link
              key={item.label}
              href={item.href}
              target={openNewTab ? "_blank" : undefined}
              rel={openNewTab ? "noopener noreferrer" : undefined}
              onMouseEnter={(e) => openAt(item, e.currentTarget)}
              onFocus={(e) => openAt(item, e.currentTarget)}
              onClick={() => setOpen(null)}
              className={`group relative flex h-11 shrink-0 items-center whitespace-nowrap px-2.5 text-[0.83rem] font-semibold tracking-wide transition-colors duration-200 hover:text-white xl:px-3 ${
                highlighted ? "text-red-bright" : active ? "text-white" : "text-white/90"
              }`}
            >
              {item.label}
              {hasChildren && (
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className={`ms-0.5 size-3 fill-none stroke-current transition-transform duration-200 ${
                    active ? "rotate-180 opacity-100" : "opacity-60"
                  }`}
                  strokeWidth="2.5"
                >
                  <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              {/* Barre rouge — se déploie sous l'item au survol */}
              <span
                aria-hidden
                className={`pointer-events-none absolute inset-x-2 bottom-0 h-[3px] origin-left rounded-full bg-gradient-to-r from-brand-red to-orange-500 transition-transform duration-300 ease-[var(--ease-signal)] rtl:origin-right ${
                  highlighted || active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                }`}
              />
            </Link>
          );
        })}
      </div>

      {/* Panneau des sous-rubriques — fixed : échappe au conteneur défilant */}
      {open && (
        <div
          role="menu"
          aria-label={`Sous-rubriques — ${open.label}`}
          onMouseEnter={() => window.clearTimeout(closeTimer.current)}
          onMouseLeave={close}
          className="fixed z-[60] min-w-[220px] max-w-[280px] overflow-hidden rounded-md border border-white/10 bg-[#0a0a0b] py-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]"
          style={{ left: open.left, top: open.top }}
        >
          {open.children.map((ch) => (
            <Link
              key={ch.href}
              href={ch.href}
              onClick={() => setOpen(null)}
              role="menuitem"
              className="block px-4 py-2 text-[0.8rem] font-medium text-white/85 transition-colors duration-150 hover:bg-brand-red/25 hover:text-white"
            >
              {ch.label}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
