import { Button } from "@/components/ui/button";
import { getDateRangeForPreset, type DatePreset } from "./dateUtils";

interface DateRangePresetsProps {
  onPresetSelect: (from: string, to: string) => void;
}

const PRESETS: { preset: DatePreset; label: string }[] = [
  { preset: "thisMonth", label: "This Month" },
  { preset: "lastMonth", label: "Last Month" },
  { preset: "thisQuarter", label: "This Quarter" },
  { preset: "last12Months", label: "Last 12 Months" },
];

export function DateRangePresets({ onPresetSelect }: DateRangePresetsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {PRESETS.map(({ preset, label }) => (
        <Button
          key={preset}
          variant="outline"
          size="sm"
          onClick={() => {
            const { from, to } = getDateRangeForPreset(preset);
            onPresetSelect(from, to);
          }}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
