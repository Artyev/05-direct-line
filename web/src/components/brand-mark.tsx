// JobMaxxer wordmark: logo glyph + product name + "by Direct Line" (the team). Used by the app shell and onboarding.
import { LogoMark } from "@/components/icons";
import { PRODUCT_NAME, TEAM_NAME } from "@/lib/brand";

export function BrandMark() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-blue-700 text-white shadow-sm">
        <LogoMark size={18} />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-semibold tracking-tight">{PRODUCT_NAME}</span>
        <span className="eyebrow block !text-[0.6875rem]">by {TEAM_NAME}</span>
      </span>
    </span>
  );
}
