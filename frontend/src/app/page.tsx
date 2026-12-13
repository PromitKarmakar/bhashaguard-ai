import { DetectorWorkspace } from "@/components/DetectorWorkspace";
import { Badge } from "@/components/ui";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-8 pt-14 sm:px-6 lg:px-8">
      <section className="relative">
        <div className="max-w-4xl">
          <Badge tone="cyan" className="border-brand-cyan/30">
            BIDWESH research dataset - 3,061 aligned rows
          </Badge>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
            Bangla abusive content detection, <span className="gradient-text">explained.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-400 sm:text-lg">
            BhashaGuard AI runs a fine-tuned ELECTRA checkpoint on Bangla text, returns class probabilities,
            highlights the words that influenced the decision and keeps translation completely separate from
            classification.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#detector"
              className="rounded-xl bg-gradient-to-r from-brand-blue to-brand-purple px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110"
            >
              Open the detector
            </a>
            <a
              href="/research"
              className="rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-medium text-slate-200 transition hover:border-white/25 hover:bg-white/10"
            >
              Research dashboard
            </a>
          </div>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          <StatCard label="Dataset rows" value="3,061" hint="BIDWESH, aligned dialect rows" />
          <StatCard label="Regional dialects" value="4" hint="Standard, Chittagong, Noakhali, Barishal" />
          <StatCard label="Model" value="ELECTRA" hint="Private checkpoint, loaded once" />
        </div>
      </section>

      <section id="detector" className="mt-14 scroll-mt-24">
        <DetectorWorkspace />
      </section>

      <section className="mt-20">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Input",
              body: "Paste Bangla text and optionally tag the dialect. The backend validates length and dialect before inference.",
            },
            {
              step: "02",
              title: "Classify",
              body: "The ELECTRA checkpoint produces two softmax probabilities. The label is the argmax; no rule-based override is applied.",
            },
            {
              step: "03",
              title: "Explain",
              body: "Each word is masked and re-scored. The difference in abusive probability shows which words influenced the verdict.",
            },
          ].map((item) => (
            <div key={item.step} className="panel">
              <span className="font-mono text-xs text-brand-cyan/70">{item.step}</span>
              <h3 className="mt-2 text-base font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="panel">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 font-mono text-3xl font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}
