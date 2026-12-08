import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Link2, Sparkles, Trash2, UserPlus } from 'lucide-react';
import type { FactType } from '../../shared/familyTypes';
import { useFamily } from '../context/FamilyContext';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function RelationshipsPage() {
  const navigate = useNavigate();
  const { members, facts, knowledgeBase, addFact, deleteFact, mutating } = useFamily();

  const [subjectId, setSubjectId] = useState('');
  const [factType, setFactType] = useState<FactType>('father_of');
  const [objectId, setObjectId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [factToDelete, setFactToDelete] = useState<string | null>(null);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const handleCreateFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId || !objectId) {
      setFormError('Please select both the parent member and the child member.');
      return;
    }
    if (subjectId === objectId) {
      setFormError('A family member cannot have a parent relationship with themselves.');
      return;
    }
    try {
      setFormError(null);
      await addFact(factType, subjectId, objectId);
      setObjectId('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save relationship.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F5F5F5]">
            Relationship Management
          </h1>
          <p className="text-sm text-[#A3A3A3] mt-1">
            Only fundamental <code className="text-[#FF8C00]">father_of</code> and{' '}
            <code className="text-[#22C55E]">mother_of</code> facts are stored. Every other
            connection is inferred automatically.
          </p>
        </div>
        {members.length < 2 && (
          <button
            type="button"
            onClick={() => navigate('/add-member')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] font-semibold text-sm whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Add Members First
          </button>
        )}
      </div>

      {/* Fact Builder Form */}
      <form
        onSubmit={(e) => void handleCreateFact(e)}
        className="bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <Link2 className="w-5 h-5 text-[#FF8C00]" />
          <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
            Establish Fundamental Fact
          </h2>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-[#DC2626]/15 border border-[#DC2626]/40 text-sm text-[#FCA5A5]"
          >
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-1.5">
            <label htmlFor="parent-member" className="block text-xs font-medium text-[#D4D4D4]">
              Parent Member
            </label>
            <select
              id="parent-member"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
            >
              <option value="">Select parent...</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.gender})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fact-type" className="block text-xs font-medium text-[#D4D4D4]">
              Relationship Type
            </label>
            <select
              id="fact-type"
              value={factType}
              onChange={(e) => setFactType(e.target.value as FactType)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
            >
              <option value="father_of">Father of (father_of)</option>
              <option value="mother_of">Mother of (mother_of)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="child-member" className="block text-xs font-medium text-[#D4D4D4]">
              Child Member
            </label>
            <select
              id="child-member"
              value={objectId}
              onChange={(e) => setObjectId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
            >
              <option value="">Select child...</option>
              {members
                .filter((m) => m.id !== subjectId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.gender})
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs font-mono text-[#A3A3A3]">
            Preview:{' '}
            <span className="text-[#F5F5F5]">
              {factType}({memberById.get(subjectId)?.name ?? 'Parent'},{' '}
              {memberById.get(objectId)?.name ?? 'Child'})
            </span>
          </p>
          <button
            type="submit"
            disabled={mutating || members.length < 2}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {mutating ? 'Saving Fact...' : 'Save Relationship Fact'}
          </button>
        </div>
      </form>

      {/* Two-Column Separation: Established Direct Facts vs Automatically Inferred */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Direct Facts */}
        <section className="bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
                Established Direct Facts
              </h2>
              <p className="text-xs text-[#A3A3A3] mt-0.5">
                Persisted in database · Only father_of &amp; mother_of
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#FF8C00]">
              {facts.length} stored
            </span>
          </div>

          {knowledgeBase.storedFactStrings.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[#2A372D] rounded-xl text-sm text-[#A3A3A3]">
              No direct relationship facts recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[#222D25]">
              {knowledgeBase.storedFactStrings.map((fact) => (
                <div
                  key={fact.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-sm text-[#F5F5F5]">
                      <span className="font-semibold">{fact.subjectName}</span>
                      <span className="text-xs text-[#A3A3A3]">
                        is the {fact.predicate === 'father_of' ? 'father' : 'mother'} of
                      </span>
                      <span className="font-semibold">{fact.objectName}</span>
                    </div>
                    <p className="text-xs font-mono text-[#FF8C00] truncate">
                      {fact.notation}
                      {fact.isDemo ? ' · Sample' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFactToDelete(fact.id)}
                    aria-label={`Remove fact ${fact.notation}`}
                    className="p-2 rounded-lg text-[#A3A3A3] hover:text-[#EF4444] hover:bg-[#1D2820] transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Automatically Inferred Relationships */}
        <section className="bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
                Automatically Inferred Conclusions
              </h2>
              <p className="text-xs text-[#A3A3A3] mt-0.5">
                Computed in real time · Never stored independently
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#22C55E]">
              {knowledgeBase.totalInferredConclusions} derived
            </span>
          </div>

          {knowledgeBase.inferredConclusions.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[#2A372D] rounded-xl text-sm text-[#A3A3A3]">
              Inferred conclusions will appear here as soon as direct facts are saved.
            </div>
          ) : (
            <div className="divide-y divide-[#222D25] max-h-[420px] overflow-y-auto pr-1">
              {knowledgeBase.inferredConclusions.slice(0, 40).map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#22C55E]">
                      {item.predicate}({item.subjectName}, {item.objectName})
                    </span>
                    <span className="text-[11px] text-[#A3A3A3] shrink-0">{item.ruleName}</span>
                  </div>
                  <p className="text-xs text-[#A3A3A3]">{item.explanation}</p>
                </div>
              ))}
              {knowledgeBase.inferredConclusions.length > 40 && (
                <div className="pt-3 text-center">
                  <button
                    type="button"
                    onClick={() => navigate('/knowledge-base')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF8C00] hover:text-[#FF6B00]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    View all {knowledgeBase.inferredConclusions.length} inferred facts
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(factToDelete)}
        title="Delete Relationship Fact?"
        description="Removing this direct fact will immediately recalculate all inferred siblings, grandparents, aunts, uncles, and cousins."
        confirmLabel="Remove Fact"
        busy={mutating}
        onCancel={() => setFactToDelete(null)}
        onConfirm={async () => {
          if (!factToDelete) return;
          await deleteFact(factToDelete);
          setFactToDelete(null);
        }}
      />
    </div>
  );
}
