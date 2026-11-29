import { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Copy, Edit3 } from 'lucide-react';
import { evaluatePasswordStrength } from '../lib/crypto';
import { VaultItem } from '../types/vault';

interface SecurityAuditViewProps {
  items: VaultItem[];
  onEditItem: (item: VaultItem) => void;
}

const AGED_THRESHOLD_MS = 180 * 24 * 60 * 60 * 1000;

export function SecurityAuditView({
  items,
  onEditItem,
}: SecurityAuditViewProps) {
  const analysis = useMemo(() => {
    const logins = items.filter(
      (item) => item.category === 'login' && Boolean(item.payload.password)
    );

    const weakLogins: Array<{
      item: VaultItem;
      entropyBits: number;
      label: string;
    }> = [];
    const agedLogins: Array<{ item: VaultItem; daysOld: number }> = [];
    const passwordGroups = new Map<string, VaultItem[]>();

    const now = Date.now();

    for (const item of logins) {
      const pwd = item.payload.password || '';
      const strength = evaluatePasswordStrength(pwd);
      if (strength.tier === 'weak' || strength.tier === 'fair') {
        weakLogins.push({
          item,
          entropyBits: strength.entropyBits,
          label: strength.label,
        });
      }

      const group = passwordGroups.get(pwd) || [];
      group.push(item);
      passwordGroups.set(pwd, group);

      const pwdTime =
        item.payload.passwordUpdatedAt || item.updatedAt.getTime();
      const ageMs = now - pwdTime;
      if (ageMs > AGED_THRESHOLD_MS) {
        agedLogins.push({
          item,
          daysOld: Math.floor(ageMs / (24 * 60 * 60 * 1000)),
        });
      }
    }

    const reusedGroups = Array.from(passwordGroups.values()).filter(
      (group) => group.length > 1
    );

    const reusedCount = reusedGroups.reduce(
      (sum, group) => sum + group.length,
      0
    );

    return {
      totalLogins: logins.length,
      weakLogins,
      reusedGroups,
      reusedCount,
      agedLogins,
    };
  }, [items]);

  const hasIssues =
    analysis.weakLogins.length > 0 ||
    analysis.reusedGroups.length > 0 ||
    analysis.agedLogins.length > 0;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 bg-black/[0.02] dark:bg-white/[0.02]">
      <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase tracking-tight">
            Security Audit
          </h2>
          <p className="text-xs text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-1.5">
            All checks run locally in your browser against your decrypted login records.
          </p>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#18181B]">
          <div className="p-4 sm:p-5 border-r border-b lg:border-b-0 border-[#111113] dark:border-[#F8F7F4]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/65 dark:text-[#F8F7F4]/65">
              Logins Audited
            </div>
            <div className="font-display text-2xl sm:text-3xl font-semibold mt-1 tabular-nums">
              {analysis.totalLogins}
            </div>
          </div>

          <div className="p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-[#111113] dark:border-[#F8F7F4]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/65 dark:text-[#F8F7F4]/65">
              Weak or Fair
            </div>
            <div
              className={`font-display text-2xl sm:text-3xl font-semibold mt-1 tabular-nums ${
                analysis.weakLogins.length > 0
                  ? 'text-[#E34A27]'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {analysis.weakLogins.length}
            </div>
          </div>

          <div className="p-4 sm:p-5 border-r border-[#111113] dark:border-[#F8F7F4]">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/65 dark:text-[#F8F7F4]/65">
              Reused Passwords
            </div>
            <div
              className={`font-display text-2xl sm:text-3xl font-semibold mt-1 tabular-nums ${
                analysis.reusedCount > 0
                  ? 'text-[#E34A27]'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {analysis.reusedCount}
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/65 dark:text-[#F8F7F4]/65">
              Older than 180d
            </div>
            <div className="font-display text-2xl sm:text-3xl font-semibold mt-1 tabular-nums">
              {analysis.agedLogins.length}
            </div>
          </div>
        </div>

        {analysis.totalLogins === 0 ? (
          <div className="p-10 sm:p-12 border-2 border-dashed border-[#111113] dark:border-[#F8F7F4] text-center">
            <p className="text-xs font-bold uppercase tracking-widest">
              No Login Passwords to Audit
            </p>
            <p className="text-xs text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-2">
              Add login credentials to analyze entropy, reuse, and rotation age.
            </p>
          </div>
        ) : !hasIssues ? (
          <div className="p-6 sm:p-8 bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] flex items-center gap-4">
            <CheckCircle2 className="w-7 h-7 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider">
                All {analysis.totalLogins} login passwords are strong and unique
              </h3>
              <p className="text-xs text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-1">
                No weak, reused, or aged passwords were detected across your vault.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {analysis.weakLogins.length > 0 && (
              <section className="bg-[#F8F7F4] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4]">
                <div className="px-4 sm:px-5 py-3.5 border-b-2 border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#111113] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#E34A27]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Weak or Fair Passwords [{analysis.weakLogins.length}]
                  </h3>
                </div>
                <div className="divide-y divide-[#111113]/15 dark:divide-[#F8F7F4]/15">
                  {analysis.weakLogins.map(({ item, entropyBits, label }) => (
                    <div
                      key={item.id}
                      className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {item.payload.title}
                        </div>
                        <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 truncate mt-0.5 tabular-nums">
                          {item.payload.username || 'No username'} · {label} ({entropyBits} bits)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditItem(item)}
                        className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border border-[#111113] dark:border-[#F8F7F4] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Update
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {analysis.reusedGroups.length > 0 && (
              <section className="bg-[#F8F7F4] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4]">
                <div className="px-4 sm:px-5 py-3.5 border-b-2 border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#111113] flex items-center gap-2">
                  <Copy className="w-4 h-4 text-[#E34A27]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Reused Passwords [{analysis.reusedGroups.length} shared{' '}
                    {analysis.reusedGroups.length === 1 ? 'group' : 'groups'}]
                  </h3>
                </div>
                <div className="divide-y-2 divide-[#111113]/20 dark:divide-[#F8F7F4]/20">
                  {analysis.reusedGroups.map((group, idx) => (
                    <div key={idx} className="p-4 sm:p-5 space-y-2.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#E34A27]">
                        Shared across {group.length} accounts
                      </div>
                      <div className="space-y-2">
                        {group.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-bold block sm:inline truncate">
                                {item.payload.title}
                              </span>
                              {item.payload.username && (
                                <span className="text-[11px] text-[#111113]/60 dark:text-[#F8F7F4]/60 sm:ml-2 block sm:inline truncate">
                                  {item.payload.username}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onEditItem(item)}
                              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border border-[#111113] dark:border-[#F8F7F4] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Replace
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {analysis.agedLogins.length > 0 && (
              <section className="bg-[#F8F7F4] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4]">
                <div className="px-4 sm:px-5 py-3.5 border-b-2 border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#111113] flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Aged Passwords [{analysis.agedLogins.length}]
                  </h3>
                </div>
                <div className="divide-y divide-[#111113]/15 dark:divide-[#F8F7F4]/15">
                  {analysis.agedLogins.map(({ item, daysOld }) => (
                    <div
                      key={item.id}
                      className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {item.payload.title}
                        </div>
                        <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 truncate mt-0.5 tabular-nums">
                          Last rotated {daysOld} days ago
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEditItem(item)}
                        className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border border-[#111113] dark:border-[#F8F7F4] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Rotate
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
