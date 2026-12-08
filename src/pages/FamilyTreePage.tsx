import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { ArrowRight, GitFork, UserPlus, X } from 'lucide-react';
import type { MemberRelationshipSummary, TreeNodeData } from '../../shared/familyTypes';
import { useFamily } from '../context/FamilyContext';
import { familyApi } from '../services/api';
import { formatGenderLabel, GenderGlyph, MemberAvatar } from '../components/MemberBadge';

type FamilyFlowNode = Node<TreeNodeData & Record<string, unknown>, 'familyMember'>;

function FamilyMemberNode({ data, selected }: NodeProps<FamilyFlowNode>) {
  const isFemale = data.member.gender === 'female';
  const isMale = data.member.gender === 'male';

  // Non-color differentiation: Female uses rounded-full pill-node outline + Venus glyph;
  // Male uses crisp angular rounded-lg frame + Mars glyph; Other uses beveled frame + diamond glyph.
  const containerClass = isFemale
    ? 'rounded-3xl border-[#22C55E]/60'
    : isMale
      ? 'rounded-lg border-[#FF8C00]/60'
      : 'rounded-2xl border-[#A3A3A3]/50';

  return (
    <div
      className={`w-[220px] bg-[#151C17] border px-4 py-3 transition-colors ${containerClass} ${
        selected ? 'ring-2 ring-[#FF8C00]' : ''
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2.5 !h-2.5 !bg-[#22C55E] !border-[#0B0F0C]"
      />

      <div className="flex items-center gap-3">
        <MemberAvatar member={data.member} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="font-display font-semibold text-sm text-[#F5F5F5] truncate">
            {data.member.name}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#A3A3A3]">
            <GenderGlyph gender={data.member.gender} className="w-3 h-3 shrink-0" />
            <span>{formatGenderLabel(data.member.gender)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Gen {data.generation + 1}</span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 pt-2 border-t border-[#222D25] flex items-center justify-between text-[11px] text-[#A3A3A3] tabular-nums">
        <span>{data.childrenCount} child{data.childrenCount === 1 ? '' : 'ren'}</span>
        <span>{data.siblingsCount} sibling{data.siblingsCount === 1 ? '' : 's'}</span>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2.5 !h-2.5 !bg-[#FF8C00] !border-[#0B0F0C]"
      />
    </div>
  );
}

const nodeTypes = {
  familyMember: FamilyMemberNode,
};

function AutoFitController({
  triggerKey,
}: {
  triggerKey: string;
}) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fitView({ padding: 0.25, duration: 220 });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [fitView, triggerKey]);
  return null;
}

export function FamilyTreePage() {
  const navigate = useNavigate();
  const { tree, members, facts } = useFamily();
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedSummary, setSelectedSummary] = useState<MemberRelationshipSummary | null>(null);

  useEffect(() => {
    if (!selectedMemberId) {
      setSelectedSummary(null);
      return;
    }
    let cancelled = false;
    familyApi
      .getMemberInference(selectedMemberId)
      .then((res) => {
        if (!cancelled) setSelectedSummary(res.summary);
      })
      .catch(() => {
        if (!cancelled) setSelectedSummary(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMemberId, members, facts]);

  const flowNodes: FamilyFlowNode[] = useMemo(() => {
    return tree.nodes.map((n) => ({
      id: n.id,
      type: 'familyMember',
      position: { x: n.x, y: n.y },
      data: {
        ...n,
      },
      selected: n.id === selectedMemberId,
    }));
  }, [tree.nodes, selectedMemberId]);

  const flowEdges: Edge[] = useMemo(() => {
    return tree.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      type: 'smoothstep',
      label: e.factType === 'father_of' ? 'father' : 'mother',
      labelStyle: {
        fill: e.factType === 'father_of' ? '#FF8C00' : '#22C55E',
        fontSize: 11,
        fontFamily: 'JetBrains Mono, monospace',
      },
      labelBgStyle: {
        fill: '#0B0F0C',
        fillOpacity: 0.9,
      },
      style: {
        stroke: e.factType === 'father_of' ? '#FF8C00' : '#22C55E',
        strokeWidth: 2,
        strokeDasharray: e.factType === 'mother_of' ? '6 3' : undefined,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: e.factType === 'father_of' ? '#FF8C00' : '#22C55E',
      },
    }));
  }, [tree.edges]);

  if (members.length === 0) {
    return (
      <div className="bg-[#151C17] border border-dashed border-[#2A372D] rounded-xl p-10 text-center space-y-3">
        <GitFork className="w-9 h-9 text-[#A3A3A3] mx-auto" />
        <h1 className="font-display text-xl font-semibold text-[#F5F5F5]">
          Family Tree Visualization is Empty
        </h1>
        <p className="text-sm text-[#A3A3A3] max-w-md mx-auto">
          Add family members and establish father_of or mother_of relationships to render your
          interactive multi-generation lineage graph.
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
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#F5F5F5]">
            Interactive Family Tree
          </h1>
          <p className="text-sm text-[#A3A3A3] mt-1">
            {tree.generationsCount} generation{tree.generationsCount === 1 ? '' : 's'} · Pan, zoom,
            or click any member node to inspect inferred relationships.
          </p>
        </div>

        {/* Accessible Non-Color-Only Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#A3A3A3] bg-[#151C17] border border-[#263329] rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <GenderGlyph gender="male" className="w-3.5 h-3.5 text-[#FF8C00]" />
            <span>Square Frame · Male / Solid line = father_of</span>
          </div>
          <div className="flex items-center gap-1.5">
            <GenderGlyph gender="female" className="w-3.5 h-3.5 text-[#22C55E]" />
            <span>Rounded Frame · Female / Dashed line = mother_of</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div
          data-testid="family-tree-canvas"
          className={`${
            selectedSummary ? 'xl:col-span-8' : 'xl:col-span-12'
          } h-[460px] sm:h-[600px] bg-[#0E1410] border border-[#263329] rounded-xl overflow-hidden`}
        >
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.25 }}
            minZoom={0.25}
            maxZoom={2}
            onNodeClick={(_event, node) => setSelectedMemberId(node.id)}
          >
            <AutoFitController
              triggerKey={`${flowNodes.length}_${flowEdges.length}_${Boolean(selectedSummary)}`}
            />
            <Background color="#222D25" gap={24} size={1} />
            <Controls />
            {!selectedSummary && (
              <MiniMap
                style={{ width: 140, height: 90 }}
                nodeColor={(n) => {
                  const data = n.data as unknown as TreeNodeData | undefined;
                  return data?.member?.gender === 'female' ? '#22C55E' : '#FF8C00';
                }}
                maskColor="rgba(11, 15, 12, 0.75)"
              />
            )}
          </ReactFlow>
        </div>

        {selectedSummary && (
          <aside className="xl:col-span-4 bg-[#151C17] border border-[#263329] rounded-xl p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <MemberAvatar member={selectedSummary.member} size="md" />
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold text-[#F5F5F5] truncate">
                      {selectedSummary.member.name}
                    </h2>
                    <p className="text-xs text-[#A3A3A3] flex items-center gap-1.5">
                      <GenderGlyph gender={selectedSummary.member.gender} className="w-3.5 h-3.5" />
                      <span>{formatGenderLabel(selectedSummary.member.gender)}</span>
                      {selectedSummary.member.birthDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{selectedSummary.member.birthDate}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMemberId(null)}
                  aria-label="Close member inspector"
                  className="p-1.5 rounded-lg text-[#A3A3A3] hover:text-[#F5F5F5] hover:bg-[#1D2820]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedSummary.member.bio && (
                <p className="text-xs text-[#D4D4D4] leading-relaxed">
                  {selectedSummary.member.bio}
                </p>
              )}

              <div className="space-y-2.5 pt-2 border-t border-[#222D25] text-xs">
                <div>
                  <span className="text-[#FF8C00] font-semibold">Direct Father: </span>
                  <span className="text-[#F5F5F5]">
                    {selectedSummary.directFacts.father?.name ?? 'Undetermined'}
                  </span>
                </div>
                <div>
                  <span className="text-[#22C55E] font-semibold">Direct Mother: </span>
                  <span className="text-[#F5F5F5]">
                    {selectedSummary.directFacts.mother?.name ?? 'Undetermined'}
                  </span>
                </div>
                <div>
                  <span className="text-[#A3A3A3] font-semibold">Children: </span>
                  <span className="text-[#F5F5F5]">
                    {selectedSummary.inferred.children.length > 0
                      ? selectedSummary.inferred.children.map((c) => c.name).join(', ')
                      : 'None recorded'}
                  </span>
                </div>
                <div>
                  <span className="text-[#A3A3A3] font-semibold">Siblings: </span>
                  <span className="text-[#F5F5F5]">
                    {selectedSummary.inferred.siblings.length > 0
                      ? selectedSummary.inferred.siblings.map((s) => s.name).join(', ')
                      : 'None inferred'}
                  </span>
                </div>
                <div>
                  <span className="text-[#A3A3A3] font-semibold">Grandparents: </span>
                  <span className="text-[#F5F5F5]">
                    {selectedSummary.inferred.grandparents.length > 0
                      ? selectedSummary.inferred.grandparents.map((g) => g.name).join(', ')
                      : 'None inferred'}
                  </span>
                </div>
                <div>
                  <span className="text-[#A3A3A3] font-semibold">Grandchildren: </span>
                  <span className="text-[#F5F5F5]">
                    {selectedSummary.inferred.grandchildren.length > 0
                      ? selectedSummary.inferred.grandchildren.map((g) => g.name).join(', ')
                      : 'None inferred'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(`/explorer?member=${encodeURIComponent(selectedSummary.member.id)}`)
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF8C00] hover:bg-[#FF6B00] text-[#0B0F0C] font-semibold text-xs transition-colors"
            >
              Open Full Relationship Explorer
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </aside>
        )}
      </div>
    </div>
  );
}
