import { TriangleAlert } from "lucide-react";
import type { Capabilities } from "@/lib/capabilities";

/**
 * "Key not set" notice from the UI kit. Shown whenever a live service is
 * missing its key; the app keeps working on its fallback either way.
 */
export function KeyStatusBanner({ capabilities }: { capabilities: Capabilities }) {
  const missing: string[] = [];
  if (capabilities.brain === "rules") missing.push("GEMINI_API_KEY");
  if (capabilities.instagram === "sample") missing.push("HIKERAPI_KEY");
  if (missing.length === 0) return null;

  const noGemini = capabilities.brain === "rules";
  const noHiker = capabilities.instagram === "sample";

  return (
    <div role="status" className="flex gap-3 rounded-2xl border border-[#f3dfa0] bg-warning-soft p-4 text-warning">
      <TriangleAlert className="mt-0.5 size-5 shrink-0" />
      <div className="text-sm leading-relaxed">
        <p className="font-semibold">Key not set: running on sample data</p>
        <p className="mt-0.5">
          {noGemini && "No GEMINI_API_KEY, so speech uses your browser and answers use built-in rules. "}
          {noHiker && "No HIKERAPI_KEY, so Instagram answers use sample creator accounts. "}
          Add keys to <code className="rounded bg-white/70 px-1 font-mono text-[12px]">.env</code> to switch
          on live mode.
        </p>
      </div>
    </div>
  );
}
