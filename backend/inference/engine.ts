import type {
  FactType,
  FamilyMember,
  FamilyTreeGraph,
  InferredConclusion,
  InferredPredicate,
  KnowledgeBaseSummary,
  MemberRelationshipSummary,
  RelationshipFact,
  TreeEdgeData,
  TreeNodeData,
  UndeterminedGap,
} from '../../shared/familyTypes';

export interface FactValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates whether a proposed fundamental fact (father_of or mother_of)
 * preserves logical consistency, prevents duplicates, self-parenting,
 * gender mismatches, multiple biological fathers/mothers, and ancestry cycles.
 */
export function validateNewFact(
  members: FamilyMember[],
  existingFacts: RelationshipFact[],
  candidate: { type: FactType; subjectId: string; objectId: string }
): FactValidationResult {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const subject = memberMap.get(candidate.subjectId);
  const object = memberMap.get(candidate.objectId);

  if (!subject) {
    return { valid: false, error: 'Selected parent member does not exist.' };
  }
  if (!object) {
    return { valid: false, error: 'Selected child member does not exist.' };
  }
  if (candidate.subjectId === candidate.objectId) {
    return { valid: false, error: 'A family member cannot be their own parent.' };
  }

  if (candidate.type !== 'father_of' && candidate.type !== 'mother_of') {
    return { valid: false, error: 'Only father_of and mother_of facts can be stored directly.' };
  }

  if (candidate.type === 'father_of' && subject.gender === 'female') {
    return {
      valid: false,
      error: `${subject.name} is listed as female and cannot be assigned a father_of relationship.`,
    };
  }
  if (candidate.type === 'mother_of' && subject.gender === 'male') {
    return {
      valid: false,
      error: `${subject.name} is listed as male and cannot be assigned a mother_of relationship.`,
    };
  }

  // Duplicate exact fact check
  const duplicate = existingFacts.some(
    (f) =>
      f.type === candidate.type &&
      f.subjectId === candidate.subjectId &&
      f.objectId === candidate.objectId
  );
  if (duplicate) {
    return {
      valid: false,
      error: `This relationship (${candidate.type}(${subject.name}, ${object.name})) already exists.`,
    };
  }

  // Prevent contradictory parent roles for same pair (same person cannot be both father and mother)
  const oppositeRoleSamePair = existingFacts.some(
    (f) => f.subjectId === candidate.subjectId && f.objectId === candidate.objectId
  );
  if (oppositeRoleSamePair) {
    return {
      valid: false,
      error: `${subject.name} already has a direct parent fact for ${object.name}.`,
    };
  }

  // Single father / single mother per child invariant
  const existingRoleForChild = existingFacts.find(
    (f) => f.type === candidate.type && f.objectId === candidate.objectId
  );
  if (existingRoleForChild) {
    const existingParentName = memberMap.get(existingRoleForChild.subjectId)?.name ?? 'another member';
    const roleLabel = candidate.type === 'father_of' ? 'father' : 'mother';
    return {
      valid: false,
      error: `${object.name} already has a recorded ${roleLabel} (${existingParentName}). Remove that fact first to change it.`,
    };
  }

  // Cycle detection: if object is already an ancestor of subject, adding subject -> object creates a cycle
  const childrenByParent = new Map<string, string[]>();
  for (const fact of existingFacts) {
    const list = childrenByParent.get(fact.subjectId) ?? [];
    list.push(fact.objectId);
    childrenByParent.set(fact.subjectId, list);
  }

  const visited = new Set<string>();
  const stack = [candidate.objectId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === candidate.subjectId) {
      return {
        valid: false,
        error: `Circular relationship prevented: ${object.name} is already an ancestor of ${subject.name}.`,
      };
    }
    if (!visited.has(current)) {
      visited.add(current);
      const kids = childrenByParent.get(current) ?? [];
      for (const kid of kids) {
        stack.push(kid);
      }
    }
  }

  return { valid: true };
}

/**
 * Pure rule-based inference engine.
 * Derives all extended family relationships strictly from fundamental
 * father_of and mother_of facts without mutating or persisting derived facts.
 */
export function runInferenceEngine(
  members: FamilyMember[],
  facts: RelationshipFact[]
): KnowledgeBaseSummary {
  const memberMap = new Map(members.map((m) => [m.id, m]));

  // Filter facts to valid existing members only (defensive consistency)
  const validFacts = facts.filter(
    (f) =>
      (f.type === 'father_of' || f.type === 'mother_of') &&
      f.subjectId !== f.objectId &&
      memberMap.has(f.subjectId) &&
      memberMap.has(f.objectId)
  );

  // Deduplicate fundamental facts
  const seenFactKeys = new Set<string>();
  const uniqueFacts: RelationshipFact[] = [];
  for (const f of validFacts) {
    const key = `${f.type}:${f.subjectId}:${f.objectId}`;
    if (!seenFactKeys.has(key)) {
      seenFactKeys.add(key);
      uniqueFacts.push(f);
    }
  }

  const storedFactStrings = uniqueFacts.map((f) => {
    const subjectName = memberMap.get(f.subjectId)!.name;
    const objectName = memberMap.get(f.objectId)!.name;
    return {
      id: f.id,
      predicate: f.type,
      subjectId: f.subjectId,
      subjectName,
      objectId: f.objectId,
      objectName,
      notation: `${f.type}(${subjectName}, ${objectName})`,
      isDemo: f.isDemo,
    };
  });

  // Track unique conclusions by deterministic key: predicate:subjectId:objectId
  const conclusionsMap = new Map<string, InferredConclusion>();
  const addConclusion = (
    predicate: InferredPredicate,
    subjectId: string,
    objectId: string,
    explanation: string,
    ruleName: string
  ) => {
    if (subjectId === objectId) return;
    const subject = memberMap.get(subjectId);
    const object = memberMap.get(objectId);
    if (!subject || !object) return;
    const key = `${predicate}:${subjectId}:${objectId}`;
    if (!conclusionsMap.has(key)) {
      conclusionsMap.set(key, {
        id: key,
        predicate,
        subjectId,
        subjectName: subject.name,
        objectId,
        objectName: object.name,
        explanation,
        ruleName,
      });
    }
  };

  // Adjacency structures derived from fundamental facts
  const parentsOf = new Map<string, Set<string>>();
  const childrenOf = new Map<string, Set<string>>();
  const fatherOfChild = new Map<string, string>();
  const motherOfChild = new Map<string, string>();

  for (const m of members) {
    parentsOf.set(m.id, new Set());
    childrenOf.set(m.id, new Set());
  }

  // Rule 1 & 2: parent_of(P, C) and child_of(C, P)
  for (const f of uniqueFacts) {
    parentsOf.get(f.objectId)!.add(f.subjectId);
    childrenOf.get(f.subjectId)!.add(f.objectId);
    if (f.type === 'father_of') {
      fatherOfChild.set(f.objectId, f.subjectId);
    } else {
      motherOfChild.set(f.objectId, f.subjectId);
    }

    const pName = memberMap.get(f.subjectId)!.name;
    const cName = memberMap.get(f.objectId)!.name;
    addConclusion(
      'parent_of',
      f.subjectId,
      f.objectId,
      `Derived from ${f.type}(${pName}, ${cName})`,
      'Parent Inference'
    );
    addConclusion(
      'child_of',
      f.objectId,
      f.subjectId,
      `Inverse of parent_of(${pName}, ${cName})`,
      'Child Inverse'
    );
  }

  // Rule 3: sibling_of(A, B) — two distinct people sharing at least one parent
  const siblingsOf = new Map<string, Set<string>>();
  for (const m of members) {
    siblingsOf.set(m.id, new Set());
  }

  for (const [parentId, kids] of childrenOf.entries()) {
    const kidIds = Array.from(kids);
    const parentName = memberMap.get(parentId)!.name;
    for (let i = 0; i < kidIds.length; i++) {
      for (let j = 0; j < kidIds.length; j++) {
        if (i === j) continue;
        const aId = kidIds[i];
        const bId = kidIds[j];
        siblingsOf.get(aId)!.add(bId);
        addConclusion(
          'sibling_of',
          aId,
          bId,
          `Share parent ${parentName}`,
          'Shared Parent Sibling Rule'
        );
      }
    }
  }

  // Co-parent inference: two distinct parents sharing at least one child
  for (const [childId, parentSet] of parentsOf.entries()) {
    const pIds = Array.from(parentSet);
    const childName = memberMap.get(childId)!.name;
    for (let i = 0; i < pIds.length; i++) {
      for (let j = 0; j < pIds.length; j++) {
        if (i === j) continue;
        addConclusion(
          'co_parent_of',
          pIds[i],
          pIds[j],
          `Co-parents of ${childName}`,
          'Shared Child Co-Parent Rule'
        );
      }
    }
  }

  // Rule 4 & 5: grandparent_of(G, C) and grandchild_of(C, G)
  for (const [parentId, kids] of childrenOf.entries()) {
    const grandParents = parentsOf.get(parentId);
    if (!grandParents) continue;
    const parentName = memberMap.get(parentId)!.name;
    for (const gpId of grandParents) {
      const gpName = memberMap.get(gpId)!.name;
      for (const childId of kids) {
        const childName = memberMap.get(childId)!.name;
        addConclusion(
          'grandparent_of',
          gpId,
          childId,
          `${gpName} is parent of ${parentName}, who is parent of ${childName}`,
          'Transitive Grandparent Rule'
        );
        addConclusion(
          'grandchild_of',
          childId,
          gpId,
          `Inverse of grandparent_of(${gpName}, ${childName})`,
          'Grandchild Inverse'
        );
      }
    }
  }

  // Rule 6a: Aunt / Uncle and Niece / Nephew (parent's sibling -> child)
  for (const [childId, parentSet] of parentsOf.entries()) {
    const child = memberMap.get(childId)!;
    for (const parentId of parentSet) {
      const parent = memberMap.get(parentId)!;
      const parentSiblings = siblingsOf.get(parentId) ?? new Set<string>();
      for (const auntOrUncleId of parentSiblings) {
        if (auntOrUncleId === childId || parentSet.has(auntOrUncleId)) continue;
        const auntOrUncle = memberMap.get(auntOrUncleId)!;
        const auPred: InferredPredicate =
          auntOrUncle.gender === 'female'
            ? 'aunt_of'
            : auntOrUncle.gender === 'male'
              ? 'uncle_of'
              : 'aunt_or_uncle_of';
        addConclusion(
          auPred,
          auntOrUncleId,
          childId,
          `${auntOrUncle.name} is a sibling of ${child.name}'s parent ${parent.name}`,
          'Parent Sibling Rule'
        );

        const nnPred: InferredPredicate =
          child.gender === 'female'
            ? 'niece_of'
            : child.gender === 'male'
              ? 'nephew_of'
              : 'niece_or_nephew_of';
        addConclusion(
          nnPred,
          childId,
          auntOrUncleId,
          `${child.name} is the child of ${auntOrUncle.name}'s sibling ${parent.name}`,
          'Sibling Child Rule'
        );
      }
    }
  }

  // Rule 6b: Cousins — children of siblings (who are not themselves siblings)
  for (const [m1Id, p1Set] of parentsOf.entries()) {
    const m1Siblings = siblingsOf.get(m1Id) ?? new Set<string>();
    for (const p1Id of p1Set) {
      const p1Siblings = siblingsOf.get(p1Id) ?? new Set<string>();
      for (const p2Id of p1Siblings) {
        const p2Kids = childrenOf.get(p2Id) ?? new Set<string>();
        for (const m2Id of p2Kids) {
          if (m1Id === m2Id || m1Siblings.has(m2Id)) continue;
          const p1Name = memberMap.get(p1Id)!.name;
          const p2Name = memberMap.get(p2Id)!.name;
          addConclusion(
            'cousin_of',
            m1Id,
            m2Id,
            `Parents ${p1Name} and ${p2Name} are siblings`,
            'Sibling Offspring Cousin Rule'
          );
        }
      }
    }
  }

  const inferredConclusions = Array.from(conclusionsMap.values());
  const predicateCounts: Record<InferredPredicate, number> = {
    parent_of: 0,
    child_of: 0,
    sibling_of: 0,
    grandparent_of: 0,
    grandchild_of: 0,
    co_parent_of: 0,
    aunt_of: 0,
    uncle_of: 0,
    aunt_or_uncle_of: 0,
    niece_of: 0,
    nephew_of: 0,
    niece_or_nephew_of: 0,
    cousin_of: 0,
  };
  for (const c of inferredConclusions) {
    predicateCounts[c.predicate] += 1;
  }

  return {
    totalMembers: members.length,
    totalFatherFacts: uniqueFacts.filter((f) => f.type === 'father_of').length,
    totalMotherFacts: uniqueFacts.filter((f) => f.type === 'mother_of').length,
    totalStoredFacts: uniqueFacts.length,
    totalInferredConclusions: inferredConclusions.length,
    predicateCounts,
    storedFactStrings,
    inferredConclusions,
  };
}

/**
 * Computes complete direct + inferred relationships and missing-info gaps
 * for a single selected family member.
 */
export function getMemberRelationships(
  memberId: string,
  members: FamilyMember[],
  facts: RelationshipFact[]
): MemberRelationshipSummary | null {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const member = memberMap.get(memberId);
  if (!member) return null;

  const kb = runInferenceEngine(members, facts);

  let father: FamilyMember | null = null;
  let mother: FamilyMember | null = null;
  const childrenAsFather: FamilyMember[] = [];
  const childrenAsMother: FamilyMember[] = [];

  for (const f of facts) {
    if (f.objectId === memberId) {
      if (f.type === 'father_of') father = memberMap.get(f.subjectId) ?? null;
      if (f.type === 'mother_of') mother = memberMap.get(f.subjectId) ?? null;
    }
    if (f.subjectId === memberId) {
      const child = memberMap.get(f.objectId);
      if (child) {
        if (f.type === 'father_of') childrenAsFather.push(child);
        if (f.type === 'mother_of') childrenAsMother.push(child);
      }
    }
  }

  const pickByPredicate = (predicate: InferredPredicate): FamilyMember[] => {
    const ids = new Set<string>();
    for (const c of kb.inferredConclusions) {
      // For directional predicates like parent_of(P, memberId) where member is object
      if (c.predicate === predicate && c.objectId === memberId) {
        ids.add(c.subjectId);
      }
    }
    return Array.from(ids)
      .map((id) => memberMap.get(id))
      .filter((m): m is FamilyMember => Boolean(m));
  };

  // For symmetric or subject-role predicates:
  // "parents of memberId" -> parent_of(X, memberId) -> subjectId when objectId === memberId
  // "children of memberId" -> child_of(X, memberId) -> subjectId when objectId === memberId
  // "siblings of memberId" -> sibling_of(X, memberId) -> subjectId when objectId === memberId
  // "grandparents of memberId" -> grandparent_of(X, memberId) -> subjectId when objectId === memberId
  // "grandchildren of memberId" -> grandchild_of(X, memberId) -> subjectId when objectId === memberId
  // "aunts of memberId" -> aunt_of(X, memberId) -> subjectId when objectId === memberId
  // "uncles of memberId" -> uncle_of(X, memberId) -> subjectId when objectId === memberId
  // "nieces of memberId" -> niece_of(X, memberId) -> subjectId when objectId === memberId
  // "nephews of memberId" -> nephew_of(X, memberId) -> subjectId when objectId === memberId
  // "cousins of memberId" -> cousin_of(X, memberId) -> subjectId when objectId === memberId
  // "coParents of memberId" -> co_parent_of(X, memberId) -> subjectId when objectId === memberId

  const parents = pickByPredicate('parent_of');
  const children = pickByPredicate('child_of');
  const siblings = pickByPredicate('sibling_of');
  const grandparents = pickByPredicate('grandparent_of');
  const grandchildren = pickByPredicate('grandchild_of');
  const aunts = pickByPredicate('aunt_of');
  const uncles = pickByPredicate('uncle_of');
  const auntsOrUncles = pickByPredicate('aunt_or_uncle_of');
  const nieces = pickByPredicate('niece_of');
  const nephews = pickByPredicate('nephew_of');
  const niecesOrNephews = pickByPredicate('niece_or_nephew_of');
  const cousins = pickByPredicate('cousin_of');
  const coParents = pickByPredicate('co_parent_of');

  const undetermined: UndeterminedGap[] = [];
  if (!father) {
    undetermined.push({
      category: 'Father',
      message: `Father cannot be determined because no father_of fact targets ${member.name}.`,
    });
  }
  if (!mother) {
    undetermined.push({
      category: 'Mother',
      message: `Mother cannot be determined because no mother_of fact targets ${member.name}.`,
    });
  }
  if (!father && !mother) {
    undetermined.push({
      category: 'Extended Ancestry',
      message: `Siblings, grandparents, aunts, uncles, and cousins cannot be inferred for ${member.name} until at least one parent is recorded.`,
    });
  } else {
    if (father) {
      const fatherHasParents = facts.some((f) => f.objectId === father!.id);
      if (!fatherHasParents) {
        undetermined.push({
          category: 'Paternal Grandparents',
          message: `Paternal grandparents cannot be determined because ${father.name}'s parents are not recorded.`,
        });
      }
    }
    if (mother) {
      const motherHasParents = facts.some((f) => f.objectId === mother!.id);
      if (!motherHasParents) {
        undetermined.push({
          category: 'Maternal Grandparents',
          message: `Maternal grandparents cannot be determined because ${mother.name}'s parents are not recorded.`,
        });
      }
    }
  }

  const allConclusionsForMember = kb.inferredConclusions.filter(
    (c) => c.subjectId === memberId || c.objectId === memberId
  );

  return {
    member,
    directFacts: {
      father,
      mother,
      childrenAsFather,
      childrenAsMother,
    },
    inferred: {
      parents,
      children,
      siblings,
      grandparents,
      grandchildren,
      aunts,
      uncles,
      auntsOrUncles,
      nieces,
      nephews,
      niecesOrNephews,
      cousins,
      coParents,
    },
    undetermined,
    allConclusionsForMember,
  };
}

/**
 * Builds deterministic generation-layered node coordinates and edges
 * for interactive graph visualization (React Flow).
 */
export function buildFamilyTreeGraph(
  members: FamilyMember[],
  facts: RelationshipFact[]
): FamilyTreeGraph {
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const validFacts = facts.filter(
    (f) =>
      (f.type === 'father_of' || f.type === 'mother_of') &&
      f.subjectId !== f.objectId &&
      memberMap.has(f.subjectId) &&
      memberMap.has(f.objectId)
  );

  const parentsMap = new Map<string, string[]>();
  const childrenMap = new Map<string, string[]>();
  const fatherNameMap = new Map<string, string>();
  const motherNameMap = new Map<string, string>();

  for (const m of members) {
    parentsMap.set(m.id, []);
    childrenMap.set(m.id, []);
  }

  for (const f of validFacts) {
    parentsMap.get(f.objectId)!.push(f.subjectId);
    childrenMap.get(f.subjectId)!.push(f.objectId);
    const pName = memberMap.get(f.subjectId)!.name;
    if (f.type === 'father_of') fatherNameMap.set(f.objectId, pName);
    if (f.type === 'mother_of') motherNameMap.set(f.objectId, pName);
  }

  // Compute topological generation depth with co-parent alignment
  const generation = new Map<string, number>();
  for (const m of members) {
    generation.set(m.id, 0);
  }

  // Longest path down from roots + co-parent alignment
  for (let pass = 0; pass < members.length + 2; pass++) {
    let changed = false;
    for (const f of validFacts) {
      const pGen = generation.get(f.subjectId) ?? 0;
      const cGen = generation.get(f.objectId) ?? 0;
      if (cGen < pGen + 1) {
        generation.set(f.objectId, pGen + 1);
        changed = true;
      }
    }
    // Pull co-parents down to match partner's generation if one partner has deeper ancestry
    for (const [, pIds] of parentsMap.entries()) {
      if (pIds.length >= 2) {
        const maxParentGen = Math.max(...pIds.map((id) => generation.get(id) ?? 0));
        for (const pId of pIds) {
          if ((generation.get(pId) ?? 0) < maxParentGen) {
            generation.set(pId, maxParentGen);
            changed = true;
          }
        }
      }
    }
    if (!changed) break;
  }

  // Group members by generation and order them cleanly (co-parents adjacent, children near parents)
  const byGen = new Map<number, FamilyMember[]>();
  let maxGen = 0;
  for (const m of members) {
    const g = generation.get(m.id) ?? 0;
    if (g > maxGen) maxGen = g;
    const list = byGen.get(g) ?? [];
    list.push(m);
    byGen.set(g, list);
  }

  // Compute horizontal x positions centered per generation
  const xPos = new Map<string, number>();
  const HORIZONTAL_GAP = 270;
  const VERTICAL_GAP = 185;

  // Sort generation 0 deterministically, then sort subsequent generations by average parent X
  for (let g = 0; g <= maxGen; g++) {
    const row = byGen.get(g) ?? [];
    if (g === 0) {
      row.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      row.sort((a, b) => {
        const aParents = parentsMap.get(a.id) ?? [];
        const bParents = parentsMap.get(b.id) ?? [];
        const avgA =
          aParents.length > 0
            ? aParents.reduce((sum, pid) => sum + (xPos.get(pid) ?? 0), 0) / aParents.length
            : Number.MAX_SAFE_INTEGER;
        const avgB =
          bParents.length > 0
            ? bParents.reduce((sum, pid) => sum + (xPos.get(pid) ?? 0), 0) / bParents.length
            : Number.MAX_SAFE_INTEGER;
        if (avgA !== avgB) return avgA - avgB;
        return a.name.localeCompare(b.name);
      });
    }

    const totalWidth = (row.length - 1) * HORIZONTAL_GAP;
    row.forEach((m, idx) => {
      xPos.set(m.id, idx * HORIZONTAL_GAP - totalWidth / 2);
    });
  }

  // Compute sibling counts from inference engine
  const summary = runInferenceEngine(members, validFacts);
  const siblingCounts = new Map<string, number>();
  for (const c of summary.inferredConclusions) {
    if (c.predicate === 'sibling_of') {
      siblingCounts.set(c.subjectId, (siblingCounts.get(c.subjectId) ?? 0) + 1);
    }
  }

  const nodes: TreeNodeData[] = members.map((m) => {
    const g = generation.get(m.id) ?? 0;
    return {
      id: m.id,
      member: m,
      generation: g,
      x: xPos.get(m.id) ?? 0,
      y: g * VERTICAL_GAP,
      fatherName: fatherNameMap.get(m.id) ?? null,
      motherName: motherNameMap.get(m.id) ?? null,
      childrenCount: (childrenMap.get(m.id) ?? []).length,
      siblingsCount: siblingCounts.get(m.id) ?? 0,
    };
  });

  const edges: TreeEdgeData[] = validFacts.map((f) => ({
    id: f.id,
    source: f.subjectId,
    target: f.objectId,
    factType: f.type,
  }));

  return {
    nodes,
    edges,
    generationsCount: members.length > 0 ? maxGen + 1 : 0,
  };
}
