import type { Request, Response } from 'express';
import {
  buildFamilyTreeGraph,
  getMemberRelationships,
  runInferenceEngine,
} from '../inference/engine';
import {
  clearDemoWorkspace,
  createFactRecord,
  createMemberRecord,
  deleteFactRecord,
  deleteMemberRecord,
  getAllWorkspaceData,
  importLocalToFirestore,
  seedDemoWorkspace,
  updateMemberRecord,
} from '../services/storageService';
import type { Gender } from '../../shared/familyTypes';

function getErrorStatus(message: string): number {
  if (message.includes('not found')) return 404;
  if (message.includes('Firestore') || message.includes('Firebase')) return 502;
  return 400;
}

export async function getHealth(req: Request, res: Response): Promise<void> {
  res.json({
    status: 'ok',
    storageMode: req.workspaceAuth?.mode ?? 'local',
  });
}

export async function getWorkspace(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const { members, facts } = await getAllWorkspaceData(auth);
    const knowledgeBase = runInferenceEngine(members, facts);
    const tree = buildFamilyTreeGraph(members, facts);
    res.json({
      storageMode: auth.mode,
      members,
      facts,
      knowledgeBase,
      tree,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load workspace.';
    res.status(500).json({ error: message });
  }
}

export async function getMembers(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const { members } = await getAllWorkspaceData(auth);
    res.json({ members });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load family members.';
    res.status(500).json({ error: message });
  }
}

export async function createMember(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const body = req.body as {
      name?: unknown;
      gender?: unknown;
      birthDate?: unknown;
      bio?: unknown;
      avatarColor?: unknown;
    };

    if (typeof body.name !== 'string' || typeof body.gender !== 'string') {
      res.status(400).json({ error: 'Name and gender are required.' });
      return;
    }

    const member = await createMemberRecord(auth, {
      name: body.name,
      gender: body.gender as Gender,
      birthDate: typeof body.birthDate === 'string' ? body.birthDate : '',
      bio: typeof body.bio === 'string' ? body.bio : '',
      avatarColor: typeof body.avatarColor === 'string' ? body.avatarColor : '#FF8C00',
    });
    res.status(201).json({ member });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create family member.';
    res.status(getErrorStatus(message)).json({ error: message });
  }
}

export async function updateMember(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const id = req.params.id;
    if (!id || !/^[a-zA-Z0-9_\-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid member ID.' });
      return;
    }

    const body = req.body as {
      name?: unknown;
      gender?: unknown;
      birthDate?: unknown;
      bio?: unknown;
      avatarColor?: unknown;
    };

    const member = await updateMemberRecord(auth, id, {
      ...(typeof body.name === 'string' ? { name: body.name } : {}),
      ...(typeof body.gender === 'string' ? { gender: body.gender as Gender } : {}),
      ...(typeof body.birthDate === 'string' ? { birthDate: body.birthDate } : {}),
      ...(typeof body.bio === 'string' ? { bio: body.bio } : {}),
      ...(typeof body.avatarColor === 'string' ? { avatarColor: body.avatarColor } : {}),
    });
    res.json({ member });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update family member.';
    res.status(getErrorStatus(message)).json({ error: message });
  }
}

export async function deleteMember(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const id = req.params.id;
    if (!id || !/^[a-zA-Z0-9_\-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid member ID.' });
      return;
    }
    const result = await deleteMemberRecord(auth, id);
    res.json({ deleted: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete family member.';
    res.status(getErrorStatus(message)).json({ error: message });
  }
}

export async function getRelationships(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const { facts } = await getAllWorkspaceData(auth);
    res.json({ facts });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve facts.';
    res.status(500).json({ error: message });
  }
}

export async function addFatherRelationship(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const body = req.body as { fatherId?: unknown; childId?: unknown };
    if (typeof body.fatherId !== 'string' || typeof body.childId !== 'string') {
      res.status(400).json({ error: 'fatherId and childId are required.' });
      return;
    }
    const fact = await createFactRecord(auth, {
      type: 'father_of',
      subjectId: body.fatherId,
      objectId: body.childId,
    });
    res.status(201).json({ fact });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to add father relationship.';
    res.status(getErrorStatus(message)).json({ error: message });
  }
}

export async function addMotherRelationship(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const body = req.body as { motherId?: unknown; childId?: unknown };
    if (typeof body.motherId !== 'string' || typeof body.childId !== 'string') {
      res.status(400).json({ error: 'motherId and childId are required.' });
      return;
    }
    const fact = await createFactRecord(auth, {
      type: 'mother_of',
      subjectId: body.motherId,
      objectId: body.childId,
    });
    res.status(201).json({ fact });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to add mother relationship.';
    res.status(getErrorStatus(message)).json({ error: message });
  }
}

export async function deleteRelationship(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const id = req.params.id;
    if (!id || !/^[a-zA-Z0-9_\-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid relationship ID.' });
      return;
    }
    await deleteFactRecord(auth, id);
    res.json({ deleted: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete relationship.';
    res.status(getErrorStatus(message)).json({ error: message });
  }
}

export async function getAllInferred(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const { members, facts } = await getAllWorkspaceData(auth);
    const knowledgeBase = runInferenceEngine(members, facts);
    res.json({ knowledgeBase });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to compute inference.';
    res.status(500).json({ error: message });
  }
}

export async function getMemberInference(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const memberId = req.params.memberId;
    if (!memberId || !/^[a-zA-Z0-9_\-]+$/.test(memberId)) {
      res.status(400).json({ error: 'Invalid member ID.' });
      return;
    }
    const { members, facts } = await getAllWorkspaceData(auth);
    const summary = getMemberRelationships(memberId, members, facts);
    if (!summary) {
      res.status(404).json({ error: 'Family member not found.' });
      return;
    }
    res.json({ summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to infer member relationships.';
    res.status(500).json({ error: message });
  }
}

export async function getTreeData(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const { members, facts } = await getAllWorkspaceData(auth);
    const tree = buildFamilyTreeGraph(members, facts);
    res.json({ tree });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to build family tree.';
    res.status(500).json({ error: message });
  }
}

export async function seedDemo(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const result = await seedDemoWorkspace(auth);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load sample family.';
    res.status(500).json({ error: message });
  }
}

export async function clearDemo(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const result = await clearDemoWorkspace(auth);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove sample family.';
    res.status(500).json({ error: message });
  }
}

export async function syncLocalToCloud(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.workspaceAuth ?? { mode: 'local' as const };
    const result = await importLocalToFirestore(auth);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to sync local records.';
    res.status(getErrorStatus(message)).json({ error: message });
  }
}
