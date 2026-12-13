import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="relative z-10 mt-24 border-t border-white/10 bg-navy-950/70">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-blue to-brand-purple text-sm font-bold text-white">
              ব
            </span>
            <span className="text-base font-semibold text-white">BhashaGuard AI</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-6 text-slate-400">
            Explainable Bangla abusive content detection built on a fine-tuned ELECTRA checkpoint and the
            BIDWESH research dataset.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-cyan/80">Product</h3>
          <ul className="mt-4 space-y-2 text-sm text-slate-400">
            <li>
              <Link href="/" className="hover:text-white">
                Detector
              </Link>
            </li>
            <li>
              <Link href="/compare" className="hover:text-white">
                Model comparison
              </Link>
            </li>
            <li>
              <Link href="/research" className="hover:text-white">
                Research dashboard
              </Link>
            </li>
            <li>
              <Link href="/dataset" className="hover:text-white">
                Dataset explorer
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-cyan/80">Research notes</h3>
          <ul className="mt-4 space-y-2 text-sm text-slate-400">
            <li>3,061 aligned BIDWESH rows</li>
            <li>Standard Bangla plus three regional dialects</li>
            <li>Token-level ablation explanations</li>
            <li>Translation kept separate from classification</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/5">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>BhashaGuard AI - research prototype. Predictions are model outputs, not judgements about people.</p>
          <p>Dataset: BIDWESH. Model: fine-tuned ELECTRA (private checkpoint).</p>
        </div>
      </div>
    </footer>
  );
}
