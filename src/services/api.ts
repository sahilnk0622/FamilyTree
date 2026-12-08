import type {
  FamilyMember,
  FamilyTreeGraph,
  Gender,
  KnowledgeBaseSummary,
  MemberRelationshipSummary,
  RelationshipFact,
} from '../../shared/familyTypes';
import { auth } from './firebase';

export interface WorkspacePayload {
  storageMode: 'firestore' | 'local';
  members: FamilyMember[];
  facts: RelationshipFact[];
  knowledgeBase: KnowledgeBaseSummary;
  tree: FamilyTreeGraph;
}

async function authHeaders(): Promise<HeadersInit> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const currentUser = auth?.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export const familyApi = {
  getWorkspace(): Promise<WorkspacePayload> {
    return requestJson<WorkspacePayload>('/api/workspace');
  },

  createMember(payload: {
    name: string;
    gender: Gender;
    birthDate?: string;
    bio?: string;
    avatarColor?: string;
  }): Promise<{ member: FamilyMember }> {
    return requestJson<{ member: FamilyMember }>('/api/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMember(
    id: string,
    payload: {
      name?: string;
      gender?: Gender;
      birthDate?: string;
      bio?: string;
      avatarColor?: string;
    }
  ): Promise<{ member: FamilyMember }> {
    return requestJson<{ member: FamilyMember }>(`/api/members/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteMember(id: string): Promise<{ deleted: boolean; deletedFactsCount: number }> {
    return requestJson(`/api/members/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  addFatherFact(fatherId: string, childId: string): Promise<{ fact: RelationshipFact }> {
    return requestJson('/api/relationships/father', {
      method: 'POST',
      body: JSON.stringify({ fatherId, childId }),
    });
  },

  addMotherFact(motherId: string, childId: string): Promise<{ fact: RelationshipFact }> {
    return requestJson('/api/relationships/mother', {
      method: 'POST',
      body: JSON.stringify({ motherId, childId }),
    });
  },

  deleteFact(factId: string): Promise<{ deleted: boolean }> {
    return requestJson(`/api/relationships/${encodeURIComponent(factId)}`, {
      method: 'DELETE',
    });
  },

  refreshInference(): Promise<{ knowledgeBase: KnowledgeBaseSummary }> {
    return requestJson('/api/inference');
  },

  getMemberInference(memberId: string): Promise<{ summary: MemberRelationshipSummary }> {
    return requestJson(`/api/inference/${encodeURIComponent(memberId)}`);
  },

  seedDemo(): Promise<{ addedMembers: number; addedFacts: number }> {
    return requestJson('/api/demo/seed', { method: 'POST' });
  },

  clearDemo(): Promise<{ removedMembers: number; removedFacts: number }> {
    return requestJson('/api/demo/clear', { method: 'DELETE' });
  },

  syncLocalToCloud(): Promise<{ importedMembers: number; importedFacts: number }> {
    return requestJson('/api/workspace/import-local', { method: 'POST' });
  },
};
