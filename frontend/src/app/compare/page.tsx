import type { Metadata } from "next";
import { ComparisonView } from "@/components/ComparisonView";
import { SectionHeading } from "@/components/ui";

export const metadata: Metadata = {
  title: "Model comparison",
  description:
    "Compare CNN, LSTM, BiLSTM, GRU and ELECTRA on the held-out Bangla test set with real research metrics.",
};

export default function ComparePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="Evaluation"
        title="Model comparison"
        description="Five architectures, one held-out test set. Every number on this page comes from the metrics file exported by your training notebook."
      />
      <div className="mt-8">
        <ComparisonView />
      </div>
    </div>
  );
}
