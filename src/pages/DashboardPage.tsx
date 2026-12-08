import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Database,
  GitFork,
  HeartHandshake,
  Link2,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFamily } from '../context/FamilyContext';
import { formatGenderLabel, MemberAvatar } from '../components/MemberBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    members,
    knowledgeBase,
    loading,
    mutating,
    loadSampleFamily,
    removeSampleFamily,
  } = useFamily();
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);

  const hasDemoRecords = members.some((m) => m.isDemo);

  const recentMembers = useMemo(() => {
    return [...members]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [members]);

  const chartData = useMemo(() => {
    const counts = knowledgeBase.predicateCounts;
    return [
      { label: 'Parents', count: counts.parent_of },
      { label: 'Children', count: counts.child_of },
      { label: 'Siblings', count: counts.sibling_of },
      { label: 'Grandparents', count: counts.grandparent_of },
      { label: 'Grandchildren', count: counts.grandchild_of },
      {
        label: 'Aunts/Uncles',
        count: counts.aunt_of + counts.uncle_of + counts.aunt_or_uncle_of,
      },
      { label: 'Cousins', count: counts.cousin_of },
    ];
  }, [knowledgeBase]);

  const kpis = [
    {
      label: 'Total Family Members',
      value: knowledgeBase.totalMembers,
      icon: Users,
      accent: 'text-[#F5F5F5]',
    },
    {
      label: 'Father Facts (father_of)',
      value: knowledgeBase.totalFatherFacts,
      icon: UserCheck,
      accent: 'text-[#FF8C00]',
    },
    {
      label: 'Mother Facts (mother_of)',
      value: knowledgeBase.totalMotherFacts,
      icon: HeartHandshake,
      accent: 'text-[#22C55E]',
    },
    {
      label: 'Inferred Relationships',
      value: knowledgeBase.totalInferredConclusions,
      icon: Sparkles,
      accent: 'text-[#22C55E]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#263329] bg-[#151C17]">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_lineage_network_1796710560220.jpg"
            alt="Geometric family lineage visualization"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F0C] via-[#0B0F0C]/90 to-[#0B0F0C]/55" />
        </div>

        <div className="relative z-10 p-6 sm:p-10 max-w-3xl space-y-5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F5F5] text-balance">
            Discover Your Family Connections
          </h1>
          <p className="text-base text-[#D4D4D4] leading-relaxed max-w-2xl">
            Organize, explore, and understand your family&apos;s relationships through intelligent
            logical inference. Store only fundamental <code className="text-[#FF8C00]">father_of</code>{' '}
            and <code className="text-[#22C55E]">mother_of</code> facts while the engine derives
            siblings, grandparents, aunts, uncles, and cousins dynamically.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate('/add-member')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              Add Family Member
            </button>
            <button
              type="button"
              onClick={() => navigate('/tree')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D2820] hover:bg-[#263329] text-[#F5F5F5] border border-[#2A372D] font-medium text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <GitFork className="w-4 h-4 text-[#22C55E]" />
              Explore Family Tree
            </button>

            {!hasDemoRecords ? (
              <button
                type="button"
                disabled={mutating}
                onClick={() => void loadSampleFamily()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-transparent hover:bg-[#1D2820] text-[#A3A3A3] hover:text-[#F5F5F5] border border-[#2A372D] font-medium text-sm transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                Load Sample Family
              </button>
            ) : (
              <button
                type="button"
                disabled={mutating}
                onClick={() => setConfirmClearDemo(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-transparent hover:bg-[#1D2820] text-[#FF8C00] border border-[#FF8C00]/30 font-medium text-sm transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                Remove Sample Data
              </button>
            )}
          </div>
        </div>
      </section>

      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-label="Knowledge Base Statistics">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-[#151C17] border border-[#263329] rounded-xl p-5 flex items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-medium text-[#A3A3A3] truncate">{kpi.label}</p>
                {loading ? (
                  <div className="h-8 w-16 rounded bg-[#1D2820] animate-pulse" />
                ) : (
                  <p className={`font-display text-3xl font-bold tabular-nums ${kpi.accent}`}>
                    {kpi.value}
                  </p>
                )}
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#1D2820] border border-[#2A372D] flex items-center justify-center shrink-0">
                <Icon className={`w-5 h-5 ${kpi.accent}`} aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Main Analytics + Recent Members */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Inferred Relationship Distribution Chart */}
        <div className="lg:col-span-7 bg-[#151C17] border border-[#263329] rounded-xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
                Inferred Relationship Distribution
              </h2>
              <p className="text-xs text-[#A3A3A3] mt-0.5">
                Derived dynamically from {knowledgeBase.totalStoredFacts} fundamental fact(s)
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/knowledge-base')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF8C00] hover:text-[#FF6B00] transition-colors whitespace-nowrap shrink-0"
            >
              Inspect Knowledge Base
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {knowledgeBase.totalInferredConclusions === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-[#2A372D] rounded-xl p-6 space-y-3">
              <Database className="w-8 h-8 text-[#A3A3A3]" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#F5F5F5]">No inferred relationships yet</p>
                <p className="text-xs text-[#A3A3A3] max-w-sm">
                  Add family members and define father_of or mother_of relationships to watch
                  extended connections derive automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/relationships')}
                className="px-4 py-2 rounded-lg bg-[#1D2820] hover:bg-[#263329] text-xs font-medium text-[#F5F5F5] border border-[#2A372D] transition-colors"
              >
                Define Relationships
              </button>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#222D25" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#A3A3A3', fontSize: 12 }}
                    axisLine={{ stroke: '#263329' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#A3A3A3', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#1D2820' }}
                    contentStyle={{
                      backgroundColor: '#151C17',
                      borderColor: '#2A372D',
                      borderRadius: '10px',
                      color: '#F5F5F5',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Derived Facts" fill="#22C55E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Recently Added Members */}
        <div className="lg:col-span-5 bg-[#151C17] border border-[#263329] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F5F5F5]">
                Recently Added Members
              </h2>
              <p className="text-xs text-[#A3A3A3] mt-0.5">
                Latest profiles in your knowledge base
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/members')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF8C00] hover:text-[#FF6B00] transition-colors whitespace-nowrap shrink-0"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentMembers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center border border-dashed border-[#2A372D] rounded-xl p-6 space-y-3">
              <Users className="w-8 h-8 text-[#A3A3A3]" />
              <p className="text-sm font-medium text-[#F5F5F5]">Your family directory is empty</p>
              <p className="text-xs text-[#A3A3A3]">
                Start by adding a member or load the 7-person sample family to explore.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/add-member')}
                  className="px-3.5 py-2 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] text-xs font-semibold transition-colors"
                >
                  Add First Member
                </button>
                <button
                  type="button"
                  onClick={() => void loadSampleFamily()}
                  className="px-3.5 py-2 rounded-lg bg-[#1D2820] hover:bg-[#263329] text-[#F5F5F5] border border-[#2A372D] text-xs font-medium transition-colors"
                >
                  Load Sample
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#222D25]">
              {recentMembers.map((member) => (
                <div
                  key={member.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar member={member} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F5F5F5] truncate">{member.name}</p>
                      <p className="text-xs text-[#A3A3A3] truncate">
                        {formatGenderLabel(member.gender)}
                        {member.birthDate ? ` · ${member.birthDate}` : ''}
                        {member.isDemo ? ' · Sample' : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/explorer?member=${encodeURIComponent(member.id)}`)}
                    aria-label={`Explore relationships for ${member.name}`}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1D2820] hover:bg-[#263329] text-[#F5F5F5] border border-[#2A372D] transition-colors whitespace-nowrap shrink-0"
                  >
                    Explore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quick Action Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => navigate('/relationships')}
          className="text-left bg-[#151C17] hover:bg-[#1D2820] border border-[#263329] rounded-xl p-5 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <Link2 className="w-5 h-5 text-[#FF8C00]" />
            <ArrowRight className="w-4 h-4 text-[#A3A3A3] group-hover:text-[#F5F5F5] transition-colors" />
          </div>
          <h3 className="font-display font-semibold text-base text-[#F5F5F5] mt-3">
            Define Fundamental Facts
          </h3>
          <p className="text-xs text-[#A3A3A3] mt-1">
            Assign father_of and mother_of connections with cycle and consistency guards.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/explorer')}
          className="text-left bg-[#151C17] hover:bg-[#1D2820] border border-[#263329] rounded-xl p-5 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <Users className="w-5 h-5 text-[#22C55E]" />
            <ArrowRight className="w-4 h-4 text-[#A3A3A3] group-hover:text-[#F5F5F5] transition-colors" />
          </div>
          <h3 className="font-display font-semibold text-base text-[#F5F5F5] mt-3">
            Relationship Explorer
          </h3>
          <p className="text-xs text-[#A3A3A3] mt-1">
            Search any member to inspect direct facts, inferred relatives, and missing gaps.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/tree')}
          className="text-left bg-[#151C17] hover:bg-[#1D2820] border border-[#263329] rounded-xl p-5 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <GitFork className="w-5 h-5 text-[#FF8C00]" />
            <ArrowRight className="w-4 h-4 text-[#A3A3A3] group-hover:text-[#F5F5F5] transition-colors" />
          </div>
          <h3 className="font-display font-semibold text-base text-[#F5F5F5] mt-3">
            Interactive Family Tree
          </h3>
          <p className="text-xs text-[#A3A3A3] mt-1">
            Pan, zoom, and inspect multi-generational lineage with distinct member markers.
          </p>
        </button>
      </section>

      <ConfirmDialog
        open={confirmClearDemo}
        title="Remove Sample Family Records?"
        description="This removes only the records labeled Sample along with their sample facts. Your manually created family members will remain untouched."
        confirmLabel="Remove Sample Data"
        busy={mutating}
        onCancel={() => setConfirmClearDemo(false)}
        onConfirm={async () => {
          await removeSampleFamily();
          setConfirmClearDemo(false);
        }}
      />
    </div>
  );
}
