import type { Metadata } from "next";
import { SectionHeading } from "@/components/ui";

export const metadata: Metadata = {
  title: "About and methodology",
  description:
    "How BhashaGuard AI works: model loading, explainability, translation separation, metrics provenance and deployment.",
};

const endpoints = [
  ["POST /api/analyze", "Classify one Bangla text with optional token explanation."],
  ["POST /api/analyze/multi", "Classify up to 12 texts in one request (used for dialect comparison)."],
  ["POST /api/translate", "Translate Bangla to English through a separate provider."],
  ["GET /api/research/metrics", "Serve the exported metrics.json or a pending state."],
  ["GET /api/research/dataset", "Dataset statistics computed from the two CSV files."],
  ["GET /api/dataset/rows", "Paginated, searchable aligned dialect rows."],
  ["GET /api/health", "Model load state, dataset state and dialect list."],
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="System design"
        title="How BhashaGuard AI works"
        description="A Next.js dashboard talks to a FastAPI service that loads your private ELECTRA checkpoint once and serves predictions, explanations and research data."
      />

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {[
          {
            title: "Frontend",
            body: "Next.js App Router, TypeScript and Tailwind CSS. Deployed on Vercel. Reads NEXT_PUBLIC_API_BASE_URL at build time.",
          },
          {
            title: "Backend",
            body: "FastAPI downloads final_abusive_model.zip from a private Hugging Face repository, extracts it to a cache and keeps the model in memory.",
          },
          {
            title: "Data",
            body: "The two BIDWESH CSV files ship with the backend. Dataset statistics are computed offline; model metrics come from metrics.json.",
          },
        ].map((item) => (
          <div key={item.title} className="panel">
            <h2 className="text-base font-semibold text-white">{item.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">{item.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="panel">
          <h2 className="text-base font-semibold text-white">API endpoints</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Endpoint</th>
                  <th className="py-2 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map(([endpoint, purpose]) => (
                  <tr key={endpoint} className="border-b border-white/5">
                    <td className="py-2.5 pr-4 font-mono text-brand-cyan">{endpoint}</td>
                    <td className="py-2.5 text-slate-400">{purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <h2 className="text-base font-semibold text-white">Integrity rules</h2>
          <ul className="mt-3 space-y-3 text-sm leading-6 text-slate-400">
            <li>
              <span className="font-medium text-slate-200">No simulated output.</span> Every prediction,
              explanation and probability is produced by the deployed checkpoint at request time.
            </li>
            <li>
              <span className="font-medium text-slate-200">No retraining.</span> The checkpoint is downloaded once
              and used for inference only. Requests never trigger training.
            </li>
            <li>
              <span className="font-medium text-slate-200">No invented metrics.</span> The research dashboard
              reads the metrics file exported by your notebook and shows setup instructions when it is absent.
            </li>
            <li>
              <span className="font-medium text-slate-200">Translation stays separate.</span> The classifier never
              receives translated text and the translation provider never affects the verdict.
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-10 panel">
        <h2 className="text-base font-semibold text-white">Limitations</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <ul className="space-y-2 text-sm leading-6 text-slate-400">
            <li>- The model was trained on Standard Bangla. Dialect inputs are scored as-is, so dialect scores measure robustness, not dialect-specific training.</li>
            <li>- Softmax confidence is not calibrated. A 90% score does not mean a 90% chance of being correct.</li>
            <li>- Token ablation is a local heuristic. It shows sensitivity, not causality or intent.</li>
          </ul>
          <ul className="space-y-2 text-sm leading-6 text-slate-400">
            <li>- The dataset is small (3,061 rows) and domain-specific; results may not generalize to other Bangla sources.</li>
            <li>- Translation quality depends on the external provider and is weakest for dialect text.</li>
            <li>- A single train/validation/test split can be unstable; multi-seed evaluation is recommended for publication.</li>
          </ul>
        </div>
      </div>

      <div className="mt-10 panel">
        <h2 className="text-base font-semibold text-white">Deployment summary</h2>
        <ol className="mt-3 space-y-2 text-sm leading-6 text-slate-400">
          <li>1. Upload final_abusive_model.zip to a private Hugging Face repository and create a read token.</li>
          <li>2. Deploy the backend on Render with HF_REPO_ID, HF_TOKEN and MODEL_CACHE_DIR set.</li>
          <li>3. Deploy the frontend on Vercel with NEXT_PUBLIC_API_BASE_URL pointing at the Render service.</li>
          <li>4. Export metrics.json from the notebook and add it to backend/data for the research dashboard.</li>
        </ol>
        <p className="mt-3 text-xs text-slate-500">
          Full step-by-step instructions, environment variable tables and troubleshooting live in the repository
          README.
        </p>
      </div>
    </div>
  );
}
