import type { Metadata } from "next";
import { DatasetExplorer } from "@/components/DatasetExplorer";
import { SectionHeading } from "@/components/ui";

export const metadata: Metadata = {
  title: "Dataset explorer",
  description:
    "Browse aligned Standard Bangla, Chittagong, Noakhali and Barishal rows and compare model predictions across dialects.",
};

export default function DatasetPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeading
        eyebrow="Aligned dialect rows"
        title="Dataset explorer"
        description="Every row has four aligned versions. Select a row to inspect them and score all four with the same deployed model."
      />
      <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs leading-5 text-amber-200/90">
        Content warning: the BIDWESH dataset contains profanity, slurs and personal attacks. Rows are displayed
        unedited for research transparency.
      </div>
      <div className="mt-6">
        <DatasetExplorer />
      </div>
    </div>
  );
}
