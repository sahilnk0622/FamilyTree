export type Gender = 'male' | 'female' | 'other';

export type FactType = 'father_of' | 'mother_of';

export type InferredPredicate =
  | 'parent_of'
  | 'child_of'
  | 'sibling_of'
  | 'grandparent_of'
  | 'grandchild_of'
  | 'co_parent_of'
  | 'aunt_of'
  | 'uncle_of'
  | 'aunt_or_uncle_of'
  | 'niece_of'
  | 'nephew_of'
  | 'niece_or_nephew_of'
  | 'cousin_of';

export interface FamilyMember {
  id: string;
  name: string;
  gender: Gender;
  birthDate?: string;
  bio?: string;
  avatarColor?: string;
  isDemo: boolean;
  ownerId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RelationshipFact {
  id: string;
  type: FactType;
  subjectId: string; // Father or Mother ID
  objectId: string; // Child ID
  isDemo: boolean;
  ownerId?: string;
  createdAt: string;
}

export interface InferredConclusion {
  id: string;
  predicate: InferredPredicate;
  subjectId: string;
  subjectName: string;
  objectId: string;
  objectName: string;
  explanation: string;
  ruleName: string;
}

export interface UndeterminedGap {
  category: string;
  message: string;
}

export interface MemberRelationshipSummary {
  member: FamilyMember;
  directFacts: {
    father: FamilyMember | null;
    mother: FamilyMember | null;
    childrenAsFather: FamilyMember[];
    childrenAsMother: FamilyMember[];
  };
  inferred: {
    parents: FamilyMember[];
    children: FamilyMember[];
    siblings: FamilyMember[];
    grandparents: FamilyMember[];
    grandchildren: FamilyMember[];
    aunts: FamilyMember[];
    uncles: FamilyMember[];
    auntsOrUncles: FamilyMember[];
    nieces: FamilyMember[];
    nephews: FamilyMember[];
    niecesOrNephews: FamilyMember[];
    cousins: FamilyMember[];
    coParents: FamilyMember[];
  };
  undetermined: UndeterminedGap[];
  allConclusionsForMember: InferredConclusion[];
}

export interface TreeNodeData {
  id: string;
  member: FamilyMember;
  generation: number;
  x: number;
  y: number;
  fatherName: string | null;
  motherName: string | null;
  childrenCount: number;
  siblingsCount: number;
}

export interface TreeEdgeData {
  id: string;
  source: string;
  target: string;
  factType: FactType;
}

export interface FamilyTreeGraph {
  nodes: TreeNodeData[];
  edges: TreeEdgeData[];
  generationsCount: number;
}

export interface KnowledgeBaseSummary {
  totalMembers: number;
  totalFatherFacts: number;
  totalMotherFacts: number;
  totalStoredFacts: number;
  totalInferredConclusions: number;
  predicateCounts: Record<InferredPredicate, number>;
  storedFactStrings: Array<{
    id: string;
    predicate: FactType;
    subjectId: string;
    subjectName: string;
    objectId: string;
    objectName: string;
    notation: string;
    isDemo: boolean;
  }>;
  inferredConclusions: InferredConclusion[];
}
