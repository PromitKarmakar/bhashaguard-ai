"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const links = [
  { href: "/", label: "Detector" },
  { href: "/compare", label: "Model comparison" },
  { href: "/research", label: "Research" },
  { href: "/dataset", label: "Dataset" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [modelState, setModelState] = useState<"loading" | "ready" | "error" | "unknown">("unknown");

  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const health = await api.health();
        if (!active) return;
        if (health.model.loaded) setModelState("ready");
        else if (health.model.error) setModelState("error");
        else setModelState("loading");
      } catch {
        if (active) setModelState("error");
      }
    }
    check();
    const timer = setInterval(check, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const dotClass =
    modelState === "ready"
      ? "bg-emerald-400"
      : modelState === "loading"
        ? "bg-amber-400"
        : modelState === "error"
          ? "bg-rose-400"
          : "bg-slate-500";

  const statusLabel =
    modelState === "ready"
      ? "Model online"
      : modelState === "loading"
        ? "Model loading"
        : modelState === "error"
          ? "API offline"
          : "Checking";

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-950/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-blue to-brand-purple text-sm font-bold text-white shadow-glow">
            ব
          </span>
          <span className="leading-tight">
            <span className="block text-base font-semibold tracking-tight text-white">BhashaGuard</span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.28em] text-brand-cyan/80">
              AI
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2 text-sm transition ${
                  active
                    ? "bg-white/10 text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <span
            className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 sm:flex"
            title="Backend model status"
          >
            <span className={`h-2 w-2 rounded-full ${dotClass}`} />
            {statusLabel}
          </span>
          <a
            href={`${api.baseUrl}/docs`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-brand-blue/40 bg-brand-blue/10 px-3 py-2 text-xs font-medium text-brand-blue transition hover:bg-brand-blue/20"
          >
            API Docs
          </a>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto border-t border-white/5 px-3 py-2 no-scrollbar md:hidden">
        {links.map((link) => {
          const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs ${
                active ? "bg-white/10 text-white" : "text-slate-400"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      {modelState === "error" && (
        <p className="bg-rose-500/10 px-4 py-2 text-center text-xs text-rose-200">
          Backend API is unreachable. Start the FastAPI service and refresh.
        </p>
      )}
    </header>
  );
}
