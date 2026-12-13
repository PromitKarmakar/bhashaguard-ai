import type { Metadata } from "next";
import { ResearchView } from "@/components/ResearchView";
import { SectionHeading } from "@/components/ui";

export const metadata: Metadata = {
  title: "Research dashboard",
  description:
    "Dataset composition, dialect divergence, confusion matrices and cross-dialect robustness for BhashaGuard AI.",
};

export default function ResearchPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="BIDWESH dataset"
        title="Research dashboard"
        description="Composition of the 3,061-row dataset, how far each dialect diverges from Standard Bangla, and the evaluation results exported from the training notebook."
      />
      <div className="mt-8">
        <ResearchView />
      </div>
    </div>
  );
}
