import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  FamilyMember,
  FamilyTreeGraph,
  Gender,
  KnowledgeBaseSummary,
  RelationshipFact,
} from '../../shared/familyTypes';
import { familyApi } from '../services/api';
import { auth, logOut, signInWithGoogle } from '../services/firebase';

export interface ToastNotice {
  id: string;
  type: 'success' | 'error';
  message: string;
}

interface FamilyContextValue {
  user: User | null;
  authReady: boolean;
  storageMode: 'firestore' | 'local';
  loading: boolean;
  mutating: boolean;
  error: string | null;
  members: FamilyMember[];
  facts: RelationshipFact[];
  knowledgeBase: KnowledgeBaseSummary;
  tree: FamilyTreeGraph;
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  notify: (type: 'success' | 'error', message: string) => void;
  refreshWorkspace: () => Promise<void>;
  createMember: (input: {
    name: string;
    gender: Gender;
    birthDate?: string;
    bio?: string;
    avatarColor?: string;
  }) => Promise<FamilyMember>;
  updateMember: (
    id: string,
    input: {
      name?: string;
      gender?: Gender;
      birthDate?: string;
      bio?: string;
      avatarColor?: string;
    }
  ) => Promise<FamilyMember>;
  deleteMember: (id: string) => Promise<void>;
  addFact: (type: 'father_of' | 'mother_of', subjectId: string, objectId: string) => Promise<void>;
  deleteFact: (factId: string) => Promise<void>;
  loadSampleFamily: () => Promise<void>;
  removeSampleFamily: () => Promise<void>;
  signInCloud: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  syncLocalToCloud: () => Promise<void>;
}

const emptyKnowledgeBase: KnowledgeBaseSummary = {
  totalMembers: 0,
  totalFatherFacts: 0,
  totalMotherFacts: 0,
  totalStoredFacts: 0,
  totalInferredConclusions: 0,
  predicateCounts: {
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
  },
  storedFactStrings: [],
  inferredConclusions: [],
};

const emptyTree: FamilyTreeGraph = {
  nodes: [],
  edges: [],
  generationsCount: 0,
};

const FamilyContext = createContext<FamilyContextValue | null>(null);

export function FamilyProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!auth);
  const [storageMode, setStorageMode] = useState<'firestore' | 'local'>('local');
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [facts, setFacts] = useState<RelationshipFact[]>([]);
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseSummary>(emptyKnowledgeBase);
  const [tree, setTree] = useState<FamilyTreeGraph>(emptyTree);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshWorkspace = useCallback(async () => {
    try {
      setError(null);
      const data = await familyApi.getWorkspace();
      setStorageMode(data.storageMode);
      setMembers(data.members);
      setFacts(data.facts);
      setKnowledgeBase(data.knowledgeBase);
      setTree(data.tree);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load workspace.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    setLoading(true);
    void refreshWorkspace();
  }, [authReady, user?.uid, refreshWorkspace]);

  const createMember = useCallback(
    async (input: {
      name: string;
      gender: Gender;
      birthDate?: string;
      bio?: string;
      avatarColor?: string;
    }) => {
      setMutating(true);
      try {
        const { member } = await familyApi.createMember(input);
        await refreshWorkspace();
        notify('success', `Added ${member.name} to the family knowledge base.`);
        return member;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to add member.';
        notify('error', msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refreshWorkspace, notify]
  );

  const updateMember = useCallback(
    async (
      id: string,
      input: {
        name?: string;
        gender?: Gender;
        birthDate?: string;
        bio?: string;
        avatarColor?: string;
      }
    ) => {
      setMutating(true);
      try {
        const { member } = await familyApi.updateMember(id, input);
        await refreshWorkspace();
        notify('success', `Updated ${member.name}'s profile.`);
        return member;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update member.';
        notify('error', msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refreshWorkspace, notify]
  );

  const deleteMember = useCallback(
    async (id: string) => {
      setMutating(true);
      try {
        const res = await familyApi.deleteMember(id);
        await refreshWorkspace();
        notify(
          'success',
          res.deletedFactsCount > 0
            ? `Member deleted along with ${res.deletedFactsCount} connected relationship fact(s).`
            : 'Member deleted from the knowledge base.'
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to delete member.';
        notify('error', msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refreshWorkspace, notify]
  );

  const addFact = useCallback(
    async (type: 'father_of' | 'mother_of', subjectId: string, objectId: string) => {
      setMutating(true);
      try {
        if (type === 'father_of') {
          await familyApi.addFatherFact(subjectId, objectId);
        } else {
          await familyApi.addMotherFact(subjectId, objectId);
        }
        await refreshWorkspace();
        notify('success', 'Relationship fact saved and inference engine updated.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to add relationship.';
        notify('error', msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refreshWorkspace, notify]
  );

  const deleteFact = useCallback(
    async (factId: string) => {
      setMutating(true);
      try {
        await familyApi.deleteFact(factId);
        await refreshWorkspace();
        notify('success', 'Relationship fact removed and inferences recalculated.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to remove relationship.';
        notify('error', msg);
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [refreshWorkspace, notify]
  );

  const loadSampleFamily = useCallback(async () => {
    setMutating(true);
    try {
      const res = await familyApi.seedDemo();
      await refreshWorkspace();
      notify(
        'success',
        `Loaded ${res.addedMembers} sample family members and ${res.addedFacts} foundational facts.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load sample family.';
      notify('error', msg);
    } finally {
      setMutating(false);
    }
  }, [refreshWorkspace, notify]);

  const removeSampleFamily = useCallback(async () => {
    setMutating(true);
    try {
      const res = await familyApi.clearDemo();
      await refreshWorkspace();
      notify(
        'success',
        `Removed ${res.removedMembers} sample members and ${res.removedFacts} sample facts.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to remove sample family.';
      notify('error', msg);
    } finally {
      setMutating(false);
    }
  }, [refreshWorkspace, notify]);

  const signInCloud = useCallback(async () => {
    try {
      await signInWithGoogle();
      notify('success', 'Signed in with Google. Connected to Firebase Firestore.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      notify('error', msg);
    }
  }, [notify]);

  const signOutCloud = useCallback(async () => {
    try {
      await logOut();
      notify('success', 'Signed out of cloud account. Switched to local workspace.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-out failed.';
      notify('error', msg);
    }
  }, [notify]);

  const syncLocalToCloud = useCallback(async () => {
    setMutating(true);
    try {
      const res = await familyApi.syncLocalToCloud();
      await refreshWorkspace();
      notify(
        'success',
        `Synced ${res.importedMembers} members and ${res.importedFacts} facts to Firebase Firestore.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to sync local data.';
      notify('error', msg);
    } finally {
      setMutating(false);
    }
  }, [refreshWorkspace, notify]);

  return (
    <FamilyContext.Provider
      value={{
        user,
        authReady,
        storageMode,
        loading,
        mutating,
        error,
        members,
        facts,
        knowledgeBase,
        tree,
        toasts,
        dismissToast,
        notify,
        refreshWorkspace,
        createMember,
        updateMember,
        deleteMember,
        addFact,
        deleteFact,
        loadSampleFamily,
        removeSampleFamily,
        signInCloud,
        signOutCloud,
        syncLocalToCloud,
      }}
    >
      {children}
    </FamilyContext.Provider>
  );
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) {
    throw new Error('useFamily must be used within FamilyProvider.');
  }
  return ctx;
}
