import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Plus, RefreshCw } from 'lucide-react';
import { generatePassphrase, generatePassword } from '../lib/crypto';
import { StrengthMeter } from './StrengthMeter';

interface GeneratorViewProps {
  onCopy: (value: string, label: string, keyId: string) => void;
  copiedKey: string | null;
  onSaveAsNewLogin: (password: string) => void;
}

export function GeneratorView({
  onCopy,
  copiedKey,
  onSaveAsNewLogin,
}: GeneratorViewProps) {
  const [mode, setMode] = useState<'password' | 'passphrase'>('password');

  const [length, setLength] = useState(20);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);

  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState<'-' | '.' | '_' | ' '>('-');
  const [capitalize, setCapitalize] = useState(true);
  const [includeNumber, setIncludeNumber] = useState(true);

  const [output, setOutput] = useState('');

  const regenerate = useCallback(() => {
    if (mode === 'password') {
      setOutput(
        generatePassword({
          length,
          uppercase,
          lowercase,
          numbers,
          symbols,
          excludeAmbiguous,
        })
      );
    } else {
      setOutput(
        generatePassphrase({
          wordCount,
          separator,
          capitalize,
          includeNumber,
        })
      );
    }
  }, [
    mode,
    length,
    uppercase,
    lowercase,
    numbers,
    symbols,
    excludeAmbiguous,
    wordCount,
    separator,
    capitalize,
    includeNumber,
  ]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  const isCopied = copiedKey === 'generator-output';

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 bg-black/[0.02] dark:bg-white/[0.02]">
      <div className="max-w-2xl mx-auto space-y-6 sm:space-y-8">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase tracking-tight">
            Password Generator
          </h2>
          <p className="text-xs text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-1.5">
            Generate cryptographically random passwords or memorable passphrases locally using Web Crypto.
          </p>
        </div>

        {/* Segmented Mode Selector */}
        <div className="grid grid-cols-2 sm:inline-grid border-2 border-[#111113] dark:border-[#F8F7F4] divide-x-2 divide-[#111113] dark:divide-[#F8F7F4]">
          <button
            type="button"
            onClick={() => setMode('password')}
            className={`min-h-[44px] sm:min-h-0 px-5 py-2 text-[11px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'password'
                ? 'bg-[#111113] text-[#F8F7F4] dark:bg-[#F8F7F4] dark:text-[#111113]'
                : 'bg-[#F8F7F4] dark:bg-[#111113] hover:text-[#E34A27]'
            }`}
          >
            Random Password
          </button>
          <button
            type="button"
            onClick={() => setMode('passphrase')}
            className={`min-h-[44px] sm:min-h-0 px-5 py-2 text-[11px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'passphrase'
                ? 'bg-[#111113] text-[#F8F7F4] dark:bg-[#F8F7F4] dark:text-[#111113]'
                : 'bg-[#F8F7F4] dark:bg-[#111113] hover:text-[#E34A27]'
            }`}
          >
            Passphrase
          </button>
        </div>

        {/* Output Container */}
        <div className="bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] p-4 sm:p-6 space-y-6">
          <div className="p-4 bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="font-mono text-base sm:text-lg font-bold break-all select-all">
              {output}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={regenerate}
                aria-label="Regenerate"
                title="Regenerate"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2.5 border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#18181B] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onCopy(output, 'Generated password', 'generator-output')}
                className={`flex-1 sm:flex-none min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isCopied
                    ? 'bg-[#E34A27] text-[#F8F7F4]'
                    : 'bg-[#111113] text-[#F8F7F4] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4]'
                }`}
              >
                {isCopied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {isCopied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <StrengthMeter password={output} />

          <div className="pt-5 border-t-2 border-[#111113] dark:border-[#F8F7F4]">
            {mode === 'password' ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="gen-length"
                      className="font-bold uppercase tracking-wider"
                    >
                      Password length
                    </label>
                    <span className="font-mono font-bold tabular-nums">
                      [{length}]
                    </span>
                  </div>
                  <input
                    id="gen-length"
                    type="range"
                    min={8}
                    max={64}
                    value={length}
                    onChange={(e) => setLength(Number(e.target.value))}
                    className="w-full accent-[#E34A27] cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      label: 'Uppercase (A–Z)',
                      checked: uppercase,
                      onChange: setUppercase,
                    },
                    {
                      label: 'Lowercase (a–z)',
                      checked: lowercase,
                      onChange: setLowercase,
                    },
                    {
                      label: 'Numbers (0–9)',
                      checked: numbers,
                      onChange: setNumbers,
                    },
                    {
                      label: 'Symbols (!@#$%)',
                      checked: symbols,
                      onChange: setSymbols,
                    },
                    {
                      label: 'Avoid ambiguous (0, O, 1, l, I)',
                      checked: excludeAmbiguous,
                      onChange: setExcludeAmbiguous,
                    },
                  ].map((opt) => (
                    <label
                      key={opt.label}
                      className="min-h-[44px] flex items-center justify-between p-3 border border-[#111113]/30 dark:border-[#F8F7F4]/30 bg-[#F8F7F4] dark:bg-[#111113] text-xs cursor-pointer"
                    >
                      <span>{opt.label}</span>
                      <input
                        type="checkbox"
                        checked={opt.checked}
                        onChange={(e) => opt.onChange(e.target.checked)}
                        className="w-4 h-4 accent-[#E34A27]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="gen-words"
                      className="font-bold uppercase tracking-wider"
                    >
                      Word count
                    </label>
                    <span className="font-mono font-bold tabular-nums">
                      [{wordCount}]
                    </span>
                  </div>
                  <input
                    id="gen-words"
                    type="range"
                    min={3}
                    max={8}
                    value={wordCount}
                    onChange={(e) => setWordCount(Number(e.target.value))}
                    className="w-full accent-[#E34A27] cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="gen-separator"
                      className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                    >
                      Separator
                    </label>
                    <select
                      id="gen-separator"
                      value={separator}
                      onChange={(e) =>
                        setSeparator(e.target.value as '-' | '.' | '_' | ' ')
                      }
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-[#F8F7F4] dark:bg-[#111113] border border-[#111113] dark:border-[#F8F7F4]"
                    >
                      <option value="-">Hyphen (-)</option>
                      <option value=".">Period (.)</option>
                      <option value="_">Underscore (_)</option>
                      <option value=" ">Space</option>
                    </select>
                  </div>

                  <label className="min-h-[44px] flex items-center justify-between p-3 border border-[#111113]/30 dark:border-[#F8F7F4]/30 bg-[#F8F7F4] dark:bg-[#111113] text-xs cursor-pointer sm:self-end">
                    <span>Capitalize</span>
                    <input
                      type="checkbox"
                      checked={capitalize}
                      onChange={(e) => setCapitalize(e.target.checked)}
                      className="w-4 h-4 accent-[#E34A27]"
                    />
                  </label>

                  <label className="min-h-[44px] flex items-center justify-between p-3 border border-[#111113]/30 dark:border-[#F8F7F4]/30 bg-[#F8F7F4] dark:bg-[#111113] text-xs cursor-pointer sm:self-end">
                    <span>Add number</span>
                    <input
                      type="checkbox"
                      checked={includeNumber}
                      onChange={(e) => setIncludeNumber(e.target.checked)}
                      className="w-4 h-4 accent-[#E34A27]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t-2 border-[#111113] dark:border-[#F8F7F4] flex justify-end">
            <button
              type="button"
              onClick={() => onSaveAsNewLogin(output)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save as New Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
