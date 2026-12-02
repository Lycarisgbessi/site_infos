"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { theme, setTheme, systemTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(id);
  }, []);
  if (!mounted) return <span className="size-9" />;
  
  const currentTheme = theme === "system" ? systemTheme : theme;
  const isDark = currentTheme === "dark";
  
  return (
    <button
      aria-label={isDark ? "Mode clair" : "Mode sombre"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="flex size-9 items-center justify-center text-ink-soft transition-colors hover:text-brand-red cursor-pointer"
    >
      {isDark ? (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
      ) : (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      )}
    </button>
  );
}

interface NavItem { label: string; href: string; }

export function MobileMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);
  return (
    <>
      <button aria-label={open ? "Fermer" : "Menu"} aria-expanded={open} onClick={() => setOpen(!open)} className="flex size-9 items-center justify-center text-ink transition-colors hover:text-brand-red md:hidden">
        {open ? (
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
        )}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <nav className="animate-fade-in-up absolute inset-y-0 start-0 w-[280px] max-w-[85vw] scrollbar-none overflow-y-auto bg-[#0a0a0b] shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-rule px-4">
              <span className="font-serif text-lg font-black tracking-tight">INFOS<span className="text-brand-red">PRO</span></span>
              <button aria-label="Fermer" onClick={() => setOpen(false)} className="flex size-8 items-center justify-center text-ink-soft hover:text-brand-red">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <ul className="divide-y divide-rule overflow-y-auto px-2 py-2">
              {items.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} onClick={() => setOpen(false)} className="block border-b border-white/10 px-3 py-3 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-red-bright">{item.label}</Link>
                  {/* Sous-rubriques — indentées sous leur rubrique parente */}
                  {item.children && item.children.length > 0 && (
                    <ul className="border-b border-white/10 pb-1">
                      {item.children.map((ch) => (
                        <li key={ch.href}>
                          <Link href={ch.href} onClick={() => setOpen(false)} className="block px-8 py-2 text-[0.8rem] font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-red-bright">
                            <span aria-hidden className="me-2 text-brand-red">↳</span>
                            {ch.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
            <div className="border-t border-rule p-4">
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
