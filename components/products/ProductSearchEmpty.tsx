import { PackageSearch, Sparkles } from "lucide-react";

export default function ProductSearchEmpty() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <div
        aria-hidden="true"
        className="relative grid size-28 place-items-center rounded-full border border-primary/40 bg-secondary text-[#75436f] shadow-sm md:size-32"
      >
        <span className="absolute inset-2 rounded-full border border-dashed border-primary" />
        <PackageSearch className="size-12 md:size-14" strokeWidth={1.4} />
        <Sparkles
          className="absolute top-1 right-1 size-6 rounded-full bg-background p-1 text-[#75436f]"
          strokeWidth={1.6}
        />
      </div>
      <p
        role="status"
        className="max-w-xs text-sm font-medium text-foreground md:text-base"
      >
        No products match your search or category.
      </p>
    </div>
  );
}
