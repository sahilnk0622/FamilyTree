import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Database, Search, Sparkles, UserPlus } from 'lucide-react';
import type { FamilyMember, MemberRelationshipSummary } from '../../shared/familyTypes';
import { useFamily } from '../context/FamilyContext';
import { familyApi } from '../services/api';
import { formatGenderLabel, GenderGlyph, MemberAvatar } from '../components/MemberBadge';

function MemberRelationGroup({
  title,
  sourceType,
  people,
  emptyLabel,
  onSelect,
}: {
  title: string;
  sourceType: 'Direct Fact' | 'Inferred';
  people: FamilyMember[];
  emptyLabel: string;
  onSelect: (memberId: string) => void;
}) {
  return (
    <div className="bg-[#151C17] border border-[#263329] rounded-xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-semibold text-[#F5F5F5]">{title}</h3>
        <span
          className={`text-[11px] font-medium ${
            sourceType === 'Direct Fact' ? 'text-[#FF8C00]' : 'text-[#22C55E]'
          }`}
        >
          {sourceType}
        </span>
      </div>

      {people.length === 0 ? (
        <p className="text-xs text-[#737373] py-2">{emptyLabel}</p>
      ) : (
        <div className="divide-y divide-[#222D25]">
          {people.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => onSelect(person.id)}
              className="w-full flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 hover:bg-[#1D2820]/60 rounded-lg px-1.5 -mx-1.5 text-left transition-colors group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MemberAvatar member={person} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F5F5F5] truncate">{person.name}</p>
                  <p className="text-[11px] text-[#A3A3A3] flex items-center gap-1">
                    <GenderGlyph gender={person.gender} className="w-3 h-3" />
                    <span>{formatGenderLabel(person.gender)}</span>
                  </p>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#A3A3A3] group-hover:text-[#FF8C00] shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ExplorerPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { members, facts } = useFamily();

  const initialId = searchParams.get('member') || members[0]?.id || '';
  const [selectedId, setSelectedId] = useState(initialId);
  const [searchTerm, setSearchTerm] = useState('');
  const [summary, setSummary] = useState<MemberRelationshipSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    const paramId = searchParams.get('member');
    if (paramId && members.some((m) => m.id === paramId)) {
      setSelectedId(paramId);
    } else if ((!selectedId || !members.some((m) => m.id === selectedId)) && members.length > 0) {
      setSelectedId(members[0].id);
    }
  }, [searchParams, members, selectedId]);

  useEffect(() => {
    if (!selectedId) {
      setSummary(null);
      return;
    }
    let cancelled = false;
    setLoadingSummary(true);
    familyApi
      .getMemberInference(selectedId)
      .then((res) => {
        if (!cancelled) setSummary(res.summary);
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingSummary(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, members, facts]);

  const selectMember = (id: string) => {
    setSelectedId(id);
    setSearchParams({ member: id });
  };

  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => m.name.toLowerCase().includes(q));
  }, [members, searchTerm]);

  if (members.length === 0) {
    return (
      <div className="bg-[#151C17] border border-dashed border-[#2A372D] rounded-xl p-10 text-center space-y-3">
        <Search className="w-9 h-9 text-[#A3A3A3] mx-auto" />
        <h1 className="font-display text-xl font-semibold text-[#F5F5F5]">
          No Family Members to Explore
        </h1>
        <p className="text-sm text-[#A3A3A3] max-w-md mx-auto">
          Add family members and establish father_of or mother_of relationships first to explore
          direct and inferred family connections.
        </p>
        <button
          type="button"
          onClick={() => navigate('/add-member')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] font-semibold text-sm"
        >
          <UserPlus className="w-4 h-4" />
          Add Family Member
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F5F5F5]">Relationship Explorer</h1>
        <p className="text-sm text-[#A3A3A3] mt-1">
          Select any person to inspect their stored direct facts, dynamically inferred relatives,
          and undetermined ancestral gaps.
        </p>
      </div>

      {/* Selector Bar */}
      <div className="bg-[#151C17] border border-[#263329] rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="explorer-search" className="block text-xs font-medium text-[#D4D4D4]">
            Filter Members
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#A3A3A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="explorer-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Type a member name..."
              className="w-full pl-10 pr-4 py-2 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="explorer-select" className="block text-xs font-medium text-[#D4D4D4]">
            Selected Family Member
          </label>
          <select
            id="explorer-select"
            value={selectedId}
            onChange={(e) => selectMember(e.target.value)}
            className="w-full px-3.5 py-2 rounded-lg bg-[#0B0F0C] border border-[#263329] text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF8C00]"
          >
            {filteredList.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({formatGenderLabel(m.gender)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {loadingSummary && !summary ? (
        <div className="h-64 rounded-xl bg-[#151C17] border border-[#263329] animate-pulse" />
      ) : summary ? (
        <div className="space-y-6">
          {/* Selected Member Profile Header */}
          <div className="bg-[#151C17] border border-[#263329] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <MemberAvatar member={summary.member} size="lg" />
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold text-[#F5F5F5] truncate">
                  {summary.member.name}
                </h2>
                <p className="text-xs text-[#A3A3A3] mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{formatGenderLabel(summary.member.gender)}</span>
                  {summary.member.birthDate && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Born {summary.member.birthDate}</span>
                    </>
                  )}
                  {summary.member.isDemo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#FF8C00]">Sample Record</span>
                    </>
                  )}
                </p>
                {summary.member.bio && (
                  <p className="text-sm text-[#D4D4D4] mt-2">{summary.member.bio}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs tabular-nums shrink-0">
              <div className="text-right">
                <div className="text-[#FF8C00] font-semibold">
                  {(summary.directFacts.father ? 1 : 0) +
                    (summary.directFacts.mother ? 1 : 0) +
                    summary.directFacts.childrenAsFather.length +
                    summary.directFacts.childrenAsMother.length}
                </div>
                <div className="text-[#A3A3A3]">Direct Facts</div>
              </div>
              <div className="h-8 w-px bg-[#263329]" />
              <div className="text-right">
                <div className="text-[#22C55E] font-semibold">
                  {summary.allConclusionsForMember.length}
                </div>
                <div className="text-[#A3A3A3]">Inferred Links</div>
              </div>
            </div>
          </div>

          {/* Direct Stored Facts Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#FF8C00]" />
              <h2 className="font-display text-base font-semibold text-[#F5F5F5]">
                Directly Stored Facts
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <MemberRelationGroup
                title="Father (father_of)"
                sourceType="Direct Fact"
                people={summary.directFacts.father ? [summary.directFacts.father] : []}
                emptyLabel="No father_of fact recorded."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Mother (mother_of)"
                sourceType="Direct Fact"
                people={summary.directFacts.mother ? [summary.directFacts.mother] : []}
                emptyLabel="No mother_of fact recorded."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Direct Children"
                sourceType="Direct Fact"
                people={[
                  ...summary.directFacts.childrenAsFather,
                  ...summary.directFacts.childrenAsMother,
                ]}
                emptyLabel="No direct child facts recorded."
                onSelect={selectMember}
              />
            </div>
          </div>

          {/* Automatically Inferred Relationships Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#22C55E]" />
              <h2 className="font-display text-base font-semibold text-[#F5F5F5]">
                Automatically Inferred Relationships
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <MemberRelationGroup
                title="Both Parents (parent_of)"
                sourceType="Inferred"
                people={summary.inferred.parents}
                emptyLabel="No parents inferred."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Children (child_of)"
                sourceType="Inferred"
                people={summary.inferred.children}
                emptyLabel="No children inferred."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Siblings (sibling_of)"
                sourceType="Inferred"
                people={summary.inferred.siblings}
                emptyLabel="No siblings inferred."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Grandparents (grandparent_of)"
                sourceType="Inferred"
                people={summary.inferred.grandparents}
                emptyLabel="No grandparents inferred."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Grandchildren (grandchild_of)"
                sourceType="Inferred"
                people={summary.inferred.grandchildren}
                emptyLabel="No grandchildren inferred."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Aunts & Uncles"
                sourceType="Inferred"
                people={[
                  ...summary.inferred.aunts,
                  ...summary.inferred.uncles,
                  ...summary.inferred.auntsOrUncles,
                ]}
                emptyLabel="No aunts or uncles inferred."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Nieces & Nephews"
                sourceType="Inferred"
                people={[
                  ...summary.inferred.nieces,
                  ...summary.inferred.nephews,
                  ...summary.inferred.niecesOrNephews,
                ]}
                emptyLabel="No nieces or nephews inferred."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Cousins (cousin_of)"
                sourceType="Inferred"
                people={summary.inferred.cousins}
                emptyLabel="No cousins inferred."
                onSelect={selectMember}
              />
              <MemberRelationGroup
                title="Co-Parents (co_parent_of)"
                sourceType="Inferred"
                people={summary.inferred.coParents}
                emptyLabel="No co-parents inferred."
                onSelect={selectMember}
              />
            </div>
          </div>

          {/* Undetermined / Missing Information Section */}
          {summary.undetermined.length > 0 && (
            <div className="bg-[#151C17] border border-[#263329] rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#FF8C00]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <h2 className="font-display text-base font-semibold text-[#F5F5F5]">
                  Undetermined Relationships (Missing Facts)
                </h2>
              </div>
              <ul className="space-y-2 text-sm text-[#A3A3A3]">
                {summary.undetermined.map((gap) => (
                  <li key={gap.category} className="flex items-start gap-2">
                    <span className="font-semibold text-[#D4D4D4] shrink-0">{gap.category}:</span>
                    <span>{gap.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
