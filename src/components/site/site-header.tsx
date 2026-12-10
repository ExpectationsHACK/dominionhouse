"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/site/logo";
import { Magnetic } from "@/components/site/motion";
import { ScrollProgress } from "@/components/site/scroll-progress";
import { Arrow } from "@/components/ui";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About us" },
  { href: "/locations", label: "Locations" },
  { href: "/vision", label: "Vision" },
  { href: "/events", label: "Events" },
  { href: "/blog", label: "Blog" },
  { href: "/camp", label: "Fresh Fire 27" },
  { href: "/give", label: "Give" },
] as const;

export function SiteHeader({ signedInFirstName }: { signedInFirstName?: string }) {
  const pathname = usePathname();

  // The menu belongs to the route it was opened on, so navigating away closes
  // it as a consequence of the render rather than needing an effect.
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const open = openOnPath === pathname;

  // Slimmer once the page is scrolled, more room to read on a phone. Only
  // flips state when crossing the threshold, not on every scroll frame.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-white/20 bg-brass text-white">
      <ScrollProgress />
      <div
        className={cn(
          "mx-auto flex max-w-[1400px] items-center justify-between gap-6 px-5 transition-[height] duration-300 ease-[var(--ease-out-expo)] motion-reduce:transition-none sm:px-8",
          scrolled ? "h-12" : "h-16",
        )}
      >
        <Link
          href="/"
          aria-label="Dominion House, home"
          className="flex shrink-0 items-center gap-2.5"
        >
          <Logo
            className={cn(
              "w-auto brightness-0 invert transition-[height] duration-300 motion-reduce:transition-none",
              scrolled ? "h-7" : "h-9",
            )}
            priority
          />
          <span className={cn("display leading-none transition-[font-size] duration-300 motion-reduce:transition-none", scrolled ? "text-lg" : "text-xl")}>
            Dominion House
          </span>
        </Link>

        {/* Seven links, "My camp" and Register need about 1,130px side by side;
            below 1280px (tablets, small laptops) they live in the menu instead. */}
        <nav aria-label="Main" className="hidden items-center gap-6 2xl:gap-8 xl:flex">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative whitespace-nowrap py-1 text-[13px] font-semibold uppercase tracking-[0.1em] transition-colors",
                  active ? "text-white" : "text-white/80 hover:text-white",
                )}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-white transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:scale-x-100",
                    active && "scale-x-100 h-0.5",
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/portal"
            className="hidden max-w-[11rem] truncate whitespace-nowrap text-[13px] font-semibold uppercase tracking-[0.1em] text-white/80 transition-colors hover:text-white sm:block"
          >
            {signedInFirstName ? `Hi, ${signedInFirstName}` : "My camp"}
          </Link>
          <Magnetic className="hidden sm:inline-flex">
            <Link
              href="/camp/register"
              className="shine inline-flex items-center gap-2 whitespace-nowrap border border-ink bg-ink px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:border-white hover:bg-white hover:text-ink"
            >
              Register <Arrow />
            </Link>
          </Magnetic>

          <button
            type="button"
            onClick={() => setOpenOnPath(open ? null : pathname)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            className="flex h-10 w-10 items-center justify-center border border-white/40 xl:hidden"
          >
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
            <span aria-hidden="true" className="relative block h-3 w-4">
              <span
                className={cn(
                  "absolute left-0 h-[1.5px] w-4 bg-white transition-transform duration-200",
                  open ? "top-1.5 rotate-45" : "top-0",
                )}
              />
              <span
                className={cn(
                  "absolute left-0 top-3 h-[1.5px] w-4 bg-white transition-transform duration-200",
                  open && "-translate-y-1.5 -rotate-45",
                )}
              />
            </span>
          </button>
        </div>
      </div>

      {open ? (
        <>
          {/* Dims the page beneath the menu; a tap on it closes the menu. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => setOpenOnPath(null)}
            className="absolute inset-x-0 top-full -z-10 h-dvh bg-ink/40 xl:hidden"
          />
          {/* The header (4rem) plus this panel come to at most 90% of the screen height;
              anything longer scrolls inside it. */}
          <div
            id="mobile-nav"
            className="max-h-[calc(90dvh-3rem)] overflow-y-auto border-t border-ink/12 bg-bone text-ink xl:hidden"
          >
          <nav aria-label="Mobile" className="mx-auto max-w-[1400px] px-5 py-2 sm:px-8">
            {NAV.map((item, index) => (
              <Link
                key={item.href}
                href={item.href}
                // One after another as the menu opens.
                style={{ animationDelay: `${index * 45}ms` }}
                className="menu-in display flex items-center justify-between border-b border-ink/10 py-2.5 text-xl"
              >
                {item.label}
                <Arrow className="h-4 w-4 text-ink-45" />
              </Link>
            ))}
            <div className="mt-4 flex flex-col gap-2 pb-2">
              <Link
                href="/camp/register"
                className="flex items-center justify-center gap-2 border border-ink bg-ink px-5 py-3 text-[12px] font-semibold uppercase tracking-[0.1em] text-white"
              >
                Register for camp <Arrow />
              </Link>
              <Link
                href="/portal"
                className="flex items-center justify-center gap-2 border border-ink/25 px-5 py-3 text-[12px] font-semibold uppercase tracking-[0.1em]"
              >
                {signedInFirstName ? (
                  <>
                    Hi, {signedInFirstName} <Arrow /> Check your camp profile
                  </>
                ) : (
                  <>
                    My camp profile <Arrow />
                  </>
                )}
              </Link>
            </div>
          </nav>
          </div>
        </>
      ) : null}
    </header>
  );
}
