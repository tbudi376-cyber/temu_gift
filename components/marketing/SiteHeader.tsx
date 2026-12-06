"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Gift, Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/#cara-kerja", label: "Cara Kerja" },
  { href: "/#template", label: "Template" },
  { href: "/#harga", label: "Harga" },
  { href: "/#faq", label: "FAQ" },
  { href: "/lacak", label: "Lacak Order" },
] as const;

/**
 * Header navigasi publik sticky ringan dengan skip link, menu desktop,
 * dan panel menu mobile yang aksesibel via keyboard dan layar sentuh.
 */
export function SiteHeader() {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const headerRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        headerRef.current &&
        event.target instanceof Node &&
        !headerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (
        headerRef.current &&
        event.target instanceof Node &&
        !headerRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const mediaQuery = window.matchMedia("(min-width: 768px)");
    const handleMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("focusin", handleFocusIn);
    mediaQuery.addEventListener("change", handleMediaChange);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
      mediaQuery.removeEventListener("change", handleMediaChange);
    };
  }, [isOpen]);

  const closeMenu = () => {
    setIsOpen(false);
  };

  return (
    <>
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-xl focus:bg-[var(--primary)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-[var(--on-primary)] focus:shadow-md focus:outline-2 focus:outline-offset-2 focus:outline-[var(--primary)]"
      >
        Langsung ke konten utama
      </a>

      <header
        ref={headerRef}
        className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-sm"
      >
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href="/"
            onClick={closeMenu}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-1.5 text-[var(--text)] transition-colors hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)]"
            >
              <Gift className="h-4 w-4" />
            </span>
            <span className="font-serif text-lg font-semibold tracking-tight">
              Temu Waktu Gift
            </span>
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
              >
                {item.label}
              </Link>
            ))}

            <Link
              href="/#template"
              className="ml-2 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
            >
              Buat Gift
            </Link>
          </nav>

          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={isOpen}
            aria-controls={isOpen ? menuId : undefined}
            aria-label={
              isOpen ? "Tutup menu navigasi" : "Buka menu navigasi"
            }
            onClick={() => setIsOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] md:hidden motion-reduce:transition-none"
          >
            {isOpen ? (
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isOpen ? "Tutup" : "Menu"}</span>
          </button>
        </div>

        {isOpen ? (
          <nav
            id={menuId}
            aria-label="Navigasi seluler"
            className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 md:hidden"
          >
            <div className="mx-auto flex max-w-5xl flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  className="inline-flex min-h-[44px] w-full items-center rounded-xl px-3 py-2.5 text-base font-medium text-[var(--text)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                >
                  {item.label}
                </Link>
              ))}

              <Link
                href="/#template"
                onClick={closeMenu}
                className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--primary)] px-4 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
              >
                Buat Gift
              </Link>
            </div>
          </nav>
        ) : null}
      </header>
    </>
  );
}
