import { evaluatePasswordStrength } from '../lib/crypto';

interface StrengthMeterProps {
  password: string;
  showSuggestions?: boolean;
}

export function StrengthMeter({
  password,
  showSuggestions = false,
}: StrengthMeterProps) {
  const result = evaluatePasswordStrength(password);

  const barColors: Record<typeof result.tier, string> = {
    weak: 'bg-[#E34A27]',
    fair: 'bg-amber-600',
    strong: 'bg-[#111113] dark:bg-[#F8F7F4]',
    excellent: 'bg-emerald-700 dark:bg-emerald-500',
  };

  const textColors: Record<typeof result.tier, string> = {
    weak: 'text-[#E34A27]',
    fair: 'text-amber-700 dark:text-amber-400',
    strong: 'text-[#111113] dark:text-[#F8F7F4]',
    excellent: 'text-emerald-700 dark:text-emerald-400',
  };

  const segmentCount =
    result.tier === 'excellent'
      ? 4
      : result.tier === 'strong'
      ? 3
      : result.tier === 'fair'
      ? 2
      : password
      ? 1
      : 0;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className={`h-1.5 transition-colors ${
              index <= segmentCount
                ? barColors[result.tier]
                : 'bg-[#111113]/15 dark:bg-[#F8F7F4]/15'
            }`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-xs gap-4">
        <span className={`font-bold uppercase tracking-wider ${textColors[result.tier]}`}>
          {result.label}
        </span>
        <span className="text-[#111113]/65 dark:text-[#F8F7F4]/65 tabular-nums font-mono">
          {result.entropyBits} bits · {result.crackTimeLabel}
        </span>
      </div>
      {showSuggestions && result.suggestions.length > 0 && (
        <p className="text-xs text-[#111113]/65 dark:text-[#F8F7F4]/65">
          {result.suggestions.slice(0, 2).join(' · ')}
        </p>
      )}
    </div>
  );
}
