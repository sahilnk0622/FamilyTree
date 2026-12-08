import { useMemo, useState } from 'react';
import { Database, RefreshCw, Sparkles } from 'lucide-react';
import type { InferredPredicate } from '../../shared/familyTypes';
import { useFamily } from '../context/FamilyContext';

const PREDICATE_OPTIONS: Array<{ value: 'all' | InferredPredicate; label: string }> = [
  { value: 'all', label: 'All Inferred' },
  { value: 'parent_of', label: 'parent_of' },
  { value: 'child_of', label: 'child_of' },
  { value: 'sibling_of', label: 'sibling_of' },
  { value: 'grandparent_of', label: 'grandparent_of' },
  { value: 'grandchild_of', label: 'grandchild_of' },
  { value: 'aunt_of', label: 'aunt_of' },
  { value: 'uncle_of', label: 'uncle_of' },
  { value: 'cousin_of', label: 'cousin_of' },
  { value: 'co_parent_of', label: 'co_parent_of' },
];

export function KnowledgeBasePage() {
  const { knowledgeBase, refreshWorkspace, notify } = useFamily();
  const [predicateFilter, setPredicateFilter] = useState<'all' | InferredPredicate>('all');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshWorkspace();
      notify('success', 'Inference engine re-evaluated all logical rules.');
    } finally {
      setRefreshing(false);
    }
  };

  const filteredConclusions = useMemo(() => {
    if (predicateFilter === 'all') return knowledgeBase.inferredConclusions;
    return knowledgeBase.inferredConclusions.filter((c) => c.predicate === predicateFilter);
  }, [knowledgeBase.inferredConclusions, predicateFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F5F5F5]">
            Knowledge Base Inspector
          </h1>
          <p className="text-sm text-[#A3A3A3] mt-1">
            Inspect raw stored facts versus dynamically derived predicate conclusions.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void handleRefresh()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Inference
        </button>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#151C17] border border-[#263329] rounded-xl p-5">
          <p className="text-xs text-[#A3A3A3]">Stored Fundamental Facts</p>
          <p className="font-display text-3xl font-bold tabular-nums text-[#FF8C00] mt-1">
            {knowledgeBase.totalStoredFacts}
          </p>
          <p className="text-xs text-[#A3A3A3] mt-1 tabular-nums">
            {knowledgeBase.totalFatherFacts} father_of · {knowledgeBase.totalMotherFacts} mother_of
          </p>
        </div>

        <div className="bg-[#151C17] border border-[#263329] rounded-xl p-5">
          <p className="text-xs text-[#A3A3A3]">Derived Logical Conclusions</p>
          <p className="font-display text-3xl font-bold tabular-nums text-[#22C55E] mt-1">
            {knowledgeBase.totalInferredConclusions}
          </p>
          <p className="text-xs text-[#A3A3A3] mt-1">
            Computed in memory on demand
          </p>
        </div>

        <div className="bg-[#151C17] border border-[#263329] rounded-xl p-5">
          <p className="text-xs text-[#A3A3A3]">Knowledge Expansion Ratio</p>
          <p className="font-display text-3xl font-bold tabular-nums text-[#F5F5F5] mt-1">
            {knowledgeBase.totalStoredFacts > 0
              ? `${(
                  knowledgeBase.totalInferredConclusions / knowledgeBase.totalStoredFacts
                ).toFixed(1)}x`
              : '0.0x'}
          </p>
          <p className="text-xs text-[#A3A3A3] mt-1">
            Inferred conclusions per stored fact
          </p>
        </div>
      </div>

      {/* Side-by-side Facts vs Derived Conclusions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stored Facts */}
        <section className="lg:col-span-5 bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#222D25]">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#FF8C00]" />
              <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
                Stored Facts (Base Truth)
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#FF8C00]">
              {knowledgeBase.totalStoredFacts}
            </span>
          </div>

          {knowledgeBase.storedFactStrings.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[#2A372D] rounded-xl text-sm text-[#A3A3A3]">
              No fundamental facts stored yet.
            </div>
          ) : (
            <div className="divide-y divide-[#222D25] max-h-[480px] overflow-y-auto pr-1">
              {knowledgeBase.storedFactStrings.map((fact) => (
                <div
                  key={fact.id}
                  className="font-mono text-xs py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                >
                  <span className="text-[#FF8C00]">{fact.notation}</span>
                  {fact.isDemo && <span className="text-[11px] text-[#A3A3A3]">sample</span>}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Derived Conclusions */}
        <section className="lg:col-span-7 bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#222D25]">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#22C55E]" />
              <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
                Derived Conclusions (Rule Output)
              </h2>
            </div>
            <select
              aria-label="Filter inferred conclusions by predicate"
              value={predicateFilter}
              onChange={(e) => setPredicateFilter(e.target.value as 'all' | InferredPredicate)}
              className="px-3 py-1.5 rounded-lg bg-[#0B0F0C] border border-[#263329] text-xs text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
            >
              {PREDICATE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {filteredConclusions.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[#2A372D] rounded-xl text-sm text-[#A3A3A3]">
              No inferred conclusions match the current filter.
            </div>
          ) : (
            <div className="divide-y divide-[#222D25] max-h-[480px] overflow-y-auto pr-1">
              {filteredConclusions.map((c) => (
                <div key={c.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#22C55E]">
                      {c.predicate}({c.subjectName}, {c.objectName})
                    </span>
                    <span className="text-[11px] text-[#A3A3A3] shrink-0">{c.ruleName}</span>
                  </div>
                  <p className="text-xs text-[#A3A3A3]">{c.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
