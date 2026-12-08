import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { FactType, FamilyMember, Gender, RelationshipFact } from '../../shared/familyTypes';
import { getFirebaseServerConfig } from '../config/firebaseConfig';
import type { WorkspaceAuthContext } from '../middleware/authContext';
import { buildDemoDataset } from './demoData';
import { validateNewFact } from '../inference/engine';

interface LocalWorkspaceStore {
  members: FamilyMember[];
  facts: RelationshipFact[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const LOCAL_FILE = path.resolve(DATA_DIR, 'local-workspace.json');

function ensureSafeLocalPath(): string {
  if (!LOCAL_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid local storage path boundary.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return LOCAL_FILE;
}

function readLocalStore(): LocalWorkspaceStore {
  const filePath = ensureSafeLocalPath();
  if (!fs.existsSync(filePath)) {
    return { members: [], facts: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceStore>;
    return {
      members: Array.isArray(parsed.members) ? parsed.members : [],
      facts: Array.isArray(parsed.facts) ? parsed.facts : [],
    };
  } catch {
    return { members: [], facts: [] };
  }
}

function writeLocalStore(store: LocalWorkspaceStore): void {
  const filePath = ensureSafeLocalPath();
  const tmpFile = path.resolve(DATA_DIR, `local-workspace.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary storage path boundary.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, filePath);
}

// ---------- Firestore REST API Helpers ----------

interface FirestoreValue {
  stringValue?: string;
  booleanValue?: boolean;
  timestampValue?: string;
}

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

function getFirestoreBaseUrl(): { baseDocPath: string; commitUrl: string } {
  const cfg = getFirebaseServerConfig();
  if (!cfg) {
    throw new Error('Firebase configuration is missing.');
  }
  const dbPath = `projects/${cfg.projectId}/databases/${cfg.firestoreDatabaseId}/documents`;
  return {
    baseDocPath: `https://firestore.googleapis.com/v1/${dbPath}`,
    commitUrl: `https://firestore.googleapis.com/v1/${dbPath}:commit`,
  };
}

function docPathFor(cfgProject: string, cfgDb: string, relativePath: string): string {
  return `projects/${cfgProject}/databases/${cfgDb}/documents/${relativePath}`;
}

function decodeMemberDoc(doc: FirestoreDocument): FamilyMember {
  const f = doc.fields ?? {};
  const idFromName = doc.name.split('/').pop() ?? '';
  return {
    id: f.id?.stringValue ?? idFromName,
    ownerId: f.ownerId?.stringValue,
    name: f.name?.stringValue ?? '',
    gender: (f.gender?.stringValue as Gender) ?? 'other',
    birthDate: f.birthDate?.stringValue ?? '',
    bio: f.bio?.stringValue ?? '',
    avatarColor: f.avatarColor?.stringValue ?? '#FF8C00',
    isDemo: Boolean(f.isDemo?.booleanValue),
    createdAt: f.createdAt?.timestampValue ?? doc.createTime ?? new Date().toISOString(),
    updatedAt: f.updatedAt?.timestampValue ?? doc.updateTime ?? new Date().toISOString(),
  };
}

function decodeFactDoc(doc: FirestoreDocument): RelationshipFact {
  const f = doc.fields ?? {};
  const idFromName = doc.name.split('/').pop() ?? '';
  return {
    id: f.id?.stringValue ?? idFromName,
    ownerId: f.ownerId?.stringValue,
    type: (f.type?.stringValue as FactType) ?? 'father_of',
    subjectId: f.subjectId?.stringValue ?? '',
    objectId: f.objectId?.stringValue ?? '',
    isDemo: Boolean(f.isDemo?.booleanValue),
    createdAt: f.createdAt?.timestampValue ?? doc.createTime ?? new Date().toISOString(),
  };
}

async function firestoreListCollection(
  auth: WorkspaceAuthContext,
  subcollection: 'members' | 'facts'
): Promise<FirestoreDocument[]> {
  const { baseDocPath } = getFirestoreBaseUrl();
  const url = `${baseDocPath}/users/${encodeURIComponent(auth.uid!)}/${subcollection}?pageSize=500`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${auth.idToken}` },
  });
  if (res.status === 404) return [];
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore read failed (${res.status}): ${errText}`);
  }
  const data = (await res.json()) as { documents?: FirestoreDocument[] };
  return data.documents ?? [];
}

async function ensureUserWorkspaceDoc(auth: WorkspaceAuthContext): Promise<void> {
  const cfg = getFirebaseServerConfig()!;
  const { baseDocPath, commitUrl } = getFirestoreBaseUrl();
  const userUrl = `${baseDocPath}/users/${encodeURIComponent(auth.uid!)}`;
  const checkRes = await fetch(userUrl, {
    headers: { Authorization: `Bearer ${auth.idToken}` },
  });
  if (checkRes.ok) return;

  const fullDocName = docPathFor(cfg.projectId, cfg.firestoreDatabaseId, `users/${auth.uid}`);
  const commitRes = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: fullDocName,
            fields: {
              uid: { stringValue: auth.uid! },
              email: { stringValue: (auth.email || 'user@familytree.app').slice(0, 200) },
              displayName: { stringValue: (auth.displayName || 'Family Archivist').slice(0, 120) },
            },
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: false },
        },
      ],
    }),
  });
  if (!commitRes.ok) {
    const txt = await commitRes.text();
    // Ignore already exists race condition
    if (!txt.includes('ALREADY_EXISTS')) {
      throw new Error(`Failed to initialize user workspace: ${txt}`);
    }
  }
}

async function firestoreCommitWrites(
  auth: WorkspaceAuthContext,
  writes: Array<Record<string, unknown>>
): Promise<void> {
  if (writes.length === 0) return;
  const { commitUrl } = getFirestoreBaseUrl();
  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Firestore commit failed (${res.status}): ${txt}`);
  }
}

// ---------- Public Service Operations ----------

export function createSafeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export async function getAllWorkspaceData(
  auth: WorkspaceAuthContext
): Promise<{ members: FamilyMember[]; facts: RelationshipFact[] }> {
  if (auth.mode === 'firestore' && auth.uid && auth.idToken) {
    const [memberDocs, factDocs] = await Promise.all([
      firestoreListCollection(auth, 'members'),
      firestoreListCollection(auth, 'facts'),
    ]);
    const members = memberDocs.map(decodeMemberDoc).sort((a, b) => a.name.localeCompare(b.name));
    const facts = factDocs.map(decodeFactDoc);
    return { members, facts };
  }
  const store = readLocalStore();
  return {
    members: [...store.members].sort((a, b) => a.name.localeCompare(b.name)),
    facts: [...store.facts],
  };
}

export interface CreateMemberInput {
  name: string;
  gender: Gender;
  birthDate?: string;
  bio?: string;
  avatarColor?: string;
}

export async function createMemberRecord(
  auth: WorkspaceAuthContext,
  input: CreateMemberInput
): Promise<FamilyMember> {
  const { members } = await getAllWorkspaceData(auth);
  const trimmedName = input.name.trim();

  if (!trimmedName || trimmedName.length > 120) {
    throw new Error('Full name is required and must be 120 characters or fewer.');
  }
  if (!['male', 'female', 'other'].includes(input.gender)) {
    throw new Error('Gender must be male, female, or other.');
  }
  const duplicateName = members.find(
    (m) => m.name.trim().toLowerCase() === trimmedName.toLowerCase()
  );
  if (duplicateName) {
    throw new Error(`A family member named "${duplicateName.name}" already exists.`);
  }

  const now = new Date().toISOString();
  const id = createSafeId('mem');
  const member: FamilyMember = {
    id,
    name: trimmedName,
    gender: input.gender,
    birthDate: (input.birthDate ?? '').trim().slice(0, 20),
    bio: (input.bio ?? '').trim().slice(0, 500),
    avatarColor: (input.avatarColor ?? '#FF8C00').trim().slice(0, 32),
    isDemo: false,
    ...(auth.uid ? { ownerId: auth.uid } : {}),
    createdAt: now,
    updatedAt: now,
  };

  if (auth.mode === 'firestore' && auth.uid && auth.idToken) {
    await ensureUserWorkspaceDoc(auth);
    const cfg = getFirebaseServerConfig()!;
    const docName = docPathFor(
      cfg.projectId,
      cfg.firestoreDatabaseId,
      `users/${auth.uid}/members/${id}`
    );
    await firestoreCommitWrites(auth, [
      {
        update: {
          name: docName,
          fields: {
            id: { stringValue: id },
            ownerId: { stringValue: auth.uid },
            name: { stringValue: member.name },
            gender: { stringValue: member.gender },
            birthDate: { stringValue: member.birthDate ?? '' },
            bio: { stringValue: member.bio ?? '' },
            avatarColor: { stringValue: member.avatarColor ?? '#FF8C00' },
            isDemo: { booleanValue: false },
          },
        },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
        currentDocument: { exists: false },
      },
    ]);
    return member;
  }

  const store = readLocalStore();
  store.members.push(member);
  writeLocalStore(store);
  return member;
}

export async function updateMemberRecord(
  auth: WorkspaceAuthContext,
  memberId: string,
  input: Partial<CreateMemberInput>
): Promise<FamilyMember> {
  const { members, facts } = await getAllWorkspaceData(auth);
  const existing = members.find((m) => m.id === memberId);
  if (!existing) {
    throw new Error('Family member not found.');
  }

  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  const nextGender = input.gender !== undefined ? input.gender : existing.gender;
  const nextBirthDate =
    input.birthDate !== undefined ? input.birthDate.trim().slice(0, 20) : (existing.birthDate ?? '');
  const nextBio = input.bio !== undefined ? input.bio.trim().slice(0, 500) : (existing.bio ?? '');
  const nextAvatarColor =
    input.avatarColor !== undefined
      ? input.avatarColor.trim().slice(0, 32)
      : (existing.avatarColor ?? '#FF8C00');

  if (!nextName || nextName.length > 120) {
    throw new Error('Full name is required and must be 120 characters or fewer.');
  }
  if (!['male', 'female', 'other'].includes(nextGender)) {
    throw new Error('Invalid gender selection.');
  }

  const duplicateName = members.find(
    (m) => m.id !== memberId && m.name.trim().toLowerCase() === nextName.toLowerCase()
  );
  if (duplicateName) {
    throw new Error(`Another member named "${duplicateName.name}" already exists.`);
  }

  // Prevent gender change if it breaks existing father_of / mother_of facts
  if (nextGender === 'female' && facts.some((f) => f.subjectId === memberId && f.type === 'father_of')) {
    throw new Error(
      `Cannot change ${existing.name}'s gender to female while a father_of relationship is recorded.`
    );
  }
  if (nextGender === 'male' && facts.some((f) => f.subjectId === memberId && f.type === 'mother_of')) {
    throw new Error(
      `Cannot change ${existing.name}'s gender to male while a mother_of relationship is recorded.`
    );
  }

  const updated: FamilyMember = {
    ...existing,
    name: nextName,
    gender: nextGender,
    birthDate: nextBirthDate,
    bio: nextBio,
    avatarColor: nextAvatarColor,
    updatedAt: new Date().toISOString(),
  };

  if (auth.mode === 'firestore' && auth.uid && auth.idToken) {
    const cfg = getFirebaseServerConfig()!;
    const docName = docPathFor(
      cfg.projectId,
      cfg.firestoreDatabaseId,
      `users/${auth.uid}/members/${memberId}`
    );
    await firestoreCommitWrites(auth, [
      {
        update: {
          name: docName,
          fields: {
            id: { stringValue: existing.id },
            ownerId: { stringValue: auth.uid },
            name: { stringValue: updated.name },
            gender: { stringValue: updated.gender },
            birthDate: { stringValue: updated.birthDate ?? '' },
            bio: { stringValue: updated.bio ?? '' },
            avatarColor: { stringValue: updated.avatarColor ?? '#FF8C00' },
            isDemo: { booleanValue: existing.isDemo },
            createdAt: { timestampValue: existing.createdAt },
          },
        },
        updateMask: {
          fieldPaths: ['name', 'gender', 'birthDate', 'bio', 'avatarColor', 'updatedAt'],
        },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: true },
      },
    ]);
    return updated;
  }

  const store = readLocalStore();
  store.members = store.members.map((m) => (m.id === memberId ? updated : m));
  writeLocalStore(store);
  return updated;
}

export async function deleteMemberRecord(
  auth: WorkspaceAuthContext,
  memberId: string
): Promise<{ deletedFactsCount: number }> {
  const { members, facts } = await getAllWorkspaceData(auth);
  const existing = members.find((m) => m.id === memberId);
  if (!existing) {
    throw new Error('Family member not found.');
  }

  const factsToDelete = facts.filter((f) => f.subjectId === memberId || f.objectId === memberId);

  if (auth.mode === 'firestore' && auth.uid && auth.idToken) {
    const cfg = getFirebaseServerConfig()!;
    const writes: Array<Record<string, unknown>> = [
      {
        delete: docPathFor(
          cfg.projectId,
          cfg.firestoreDatabaseId,
          `users/${auth.uid}/members/${memberId}`
        ),
      },
      ...factsToDelete.map((f) => ({
        delete: docPathFor(
          cfg.projectId,
          cfg.firestoreDatabaseId,
          `users/${auth.uid}/facts/${f.id}`
        ),
      })),
    ];
    await firestoreCommitWrites(auth, writes);
    return { deletedFactsCount: factsToDelete.length };
  }

  const store = readLocalStore();
  store.members = store.members.filter((m) => m.id !== memberId);
  store.facts = store.facts.filter((f) => f.subjectId !== memberId && f.objectId !== memberId);
  writeLocalStore(store);
  return { deletedFactsCount: factsToDelete.length };
}

export async function createFactRecord(
  auth: WorkspaceAuthContext,
  input: { type: FactType; subjectId: string; objectId: string }
): Promise<RelationshipFact> {
  const { members, facts } = await getAllWorkspaceData(auth);
  const validation = validateNewFact(members, facts, input);
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid relationship fact.');
  }

  const id = createSafeId('fact');
  const now = new Date().toISOString();
  const fact: RelationshipFact = {
    id,
    type: input.type,
    subjectId: input.subjectId,
    objectId: input.objectId,
    isDemo: false,
    ...(auth.uid ? { ownerId: auth.uid } : {}),
    createdAt: now,
  };

  if (auth.mode === 'firestore' && auth.uid && auth.idToken) {
    await ensureUserWorkspaceDoc(auth);
    const cfg = getFirebaseServerConfig()!;
    const docName = docPathFor(
      cfg.projectId,
      cfg.firestoreDatabaseId,
      `users/${auth.uid}/facts/${id}`
    );
    await firestoreCommitWrites(auth, [
      {
        update: {
          name: docName,
          fields: {
            id: { stringValue: id },
            ownerId: { stringValue: auth.uid },
            type: { stringValue: fact.type },
            subjectId: { stringValue: fact.subjectId },
            objectId: { stringValue: fact.objectId },
            isDemo: { booleanValue: false },
          },
        },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: false },
      },
    ]);
    return fact;
  }

  const store = readLocalStore();
  store.facts.push(fact);
  writeLocalStore(store);
  return fact;
}

export async function deleteFactRecord(auth: WorkspaceAuthContext, factId: string): Promise<void> {
  const { facts } = await getAllWorkspaceData(auth);
  const existing = facts.find((f) => f.id === factId);
  if (!existing) {
    throw new Error('Relationship fact not found.');
  }

  if (auth.mode === 'firestore' && auth.uid && auth.idToken) {
    const cfg = getFirebaseServerConfig()!;
    await firestoreCommitWrites(auth, [
      {
        delete: docPathFor(
          cfg.projectId,
          cfg.firestoreDatabaseId,
          `users/${auth.uid}/facts/${factId}`
        ),
      },
    ]);
    return;
  }

  const store = readLocalStore();
  store.facts = store.facts.filter((f) => f.id !== factId);
  writeLocalStore(store);
}

export async function seedDemoWorkspace(
  auth: WorkspaceAuthContext
): Promise<{ addedMembers: number; addedFacts: number }> {
  const { members, facts } = await getAllWorkspaceData(auth);
  const demo = buildDemoDataset(auth.uid);

  const existingIds = new Set(members.map((m) => m.id));
  const existingNames = new Set(members.map((m) => m.name.trim().toLowerCase()));
  const existingFactIds = new Set(facts.map((f) => f.id));

  const newMembers = demo.members.filter(
    (m) => !existingIds.has(m.id) && !existingNames.has(m.name.trim().toLowerCase())
  );
  const availableIds = new Set([...members.map((m) => m.id), ...newMembers.map((m) => m.id)]);
  const newFacts = demo.facts.filter(
    (f) =>
      !existingFactIds.has(f.id) &&
      availableIds.has(f.subjectId) &&
      availableIds.has(f.objectId)
  );

  if (auth.mode === 'firestore' && auth.uid && auth.idToken) {
    await ensureUserWorkspaceDoc(auth);
    const cfg = getFirebaseServerConfig()!;
    const memberWrites = newMembers.map((m) => ({
      update: {
        name: docPathFor(
          cfg.projectId,
          cfg.firestoreDatabaseId,
          `users/${auth.uid}/members/${m.id}`
        ),
        fields: {
          id: { stringValue: m.id },
          ownerId: { stringValue: auth.uid! },
          name: { stringValue: m.name },
          gender: { stringValue: m.gender },
          birthDate: { stringValue: m.birthDate ?? '' },
          bio: { stringValue: m.bio ?? '' },
          avatarColor: { stringValue: m.avatarColor ?? '#FF8C00' },
          isDemo: { booleanValue: true },
        },
      },
      updateTransforms: [
        { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
        { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
      ],
      currentDocument: { exists: false },
    }));

    const factWrites = newFacts.map((f) => ({
      update: {
        name: docPathFor(
          cfg.projectId,
          cfg.firestoreDatabaseId,
          `users/${auth.uid}/facts/${f.id}`
        ),
        fields: {
          id: { stringValue: f.id },
          ownerId: { stringValue: auth.uid! },
          type: { stringValue: f.type },
          subjectId: { stringValue: f.subjectId },
          objectId: { stringValue: f.objectId },
          isDemo: { booleanValue: true },
        },
      },
      updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
      currentDocument: { exists: false },
    }));

    // Commit members first so facts' exists() rule check succeeds
    await firestoreCommitWrites(auth, memberWrites);
    await firestoreCommitWrites(auth, factWrites);
    return { addedMembers: newMembers.length, addedFacts: newFacts.length };
  }

  const store = readLocalStore();
  store.members.push(...newMembers);
  store.facts.push(...newFacts);
  writeLocalStore(store);
  return { addedMembers: newMembers.length, addedFacts: newFacts.length };
}

export async function clearDemoWorkspace(
  auth: WorkspaceAuthContext
): Promise<{ removedMembers: number; removedFacts: number }> {
  const { members, facts } = await getAllWorkspaceData(auth);
  const demoMemberIds = new Set(members.filter((m) => m.isDemo).map((m) => m.id));
  const factsToRemove = facts.filter(
    (f) => f.isDemo || demoMemberIds.has(f.subjectId) || demoMemberIds.has(f.objectId)
  );
  const membersToRemove = members.filter((m) => m.isDemo);

  if (auth.mode === 'firestore' && auth.uid && auth.idToken) {
    const cfg = getFirebaseServerConfig()!;
    const writes: Array<Record<string, unknown>> = [
      ...factsToRemove.map((f) => ({
        delete: docPathFor(
          cfg.projectId,
          cfg.firestoreDatabaseId,
          `users/${auth.uid}/facts/${f.id}`
        ),
      })),
      ...membersToRemove.map((m) => ({
        delete: docPathFor(
          cfg.projectId,
          cfg.firestoreDatabaseId,
          `users/${auth.uid}/members/${m.id}`
        ),
      })),
    ];
    await firestoreCommitWrites(auth, writes);
    return { removedMembers: membersToRemove.length, removedFacts: factsToRemove.length };
  }

  const store = readLocalStore();
  store.members = store.members.filter((m) => !m.isDemo);
  store.facts = store.facts.filter(
    (f) => !f.isDemo && !demoMemberIds.has(f.subjectId) && !demoMemberIds.has(f.objectId)
  );
  writeLocalStore(store);
  return { removedMembers: membersToRemove.length, removedFacts: factsToRemove.length };
}

export async function importLocalToFirestore(
  auth: WorkspaceAuthContext
): Promise<{ importedMembers: number; importedFacts: number }> {
  if (auth.mode !== 'firestore' || !auth.uid || !auth.idToken) {
    throw new Error('Sign in with Google first to sync local records to Firebase Firestore.');
  }
  const local = readLocalStore();
  if (local.members.length === 0) {
    return { importedMembers: 0, importedFacts: 0 };
  }

  const cloud = await getAllWorkspaceData(auth);
  const cloudIds = new Set(cloud.members.map((m) => m.id));
  const cloudFactIds = new Set(cloud.facts.map((f) => f.id));

  const newMembers = local.members.filter((m) => !cloudIds.has(m.id));
  const availableIds = new Set([...cloudIds, ...newMembers.map((m) => m.id)]);
  const newFacts = local.facts.filter(
    (f) =>
      !cloudFactIds.has(f.id) &&
      availableIds.has(f.subjectId) &&
      availableIds.has(f.objectId)
  );

  await ensureUserWorkspaceDoc(auth);
  const cfg = getFirebaseServerConfig()!;

  const memberWrites = newMembers.map((m) => ({
    update: {
      name: docPathFor(
        cfg.projectId,
        cfg.firestoreDatabaseId,
        `users/${auth.uid}/members/${m.id}`
      ),
      fields: {
        id: { stringValue: m.id },
        ownerId: { stringValue: auth.uid! },
        name: { stringValue: m.name },
        gender: { stringValue: m.gender },
        birthDate: { stringValue: m.birthDate ?? '' },
        bio: { stringValue: m.bio ?? '' },
        avatarColor: { stringValue: m.avatarColor ?? '#FF8C00' },
        isDemo: { booleanValue: m.isDemo },
      },
    },
    updateTransforms: [
      { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
      { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
    ],
    currentDocument: { exists: false },
  }));

  const factWrites = newFacts.map((f) => ({
    update: {
      name: docPathFor(
        cfg.projectId,
        cfg.firestoreDatabaseId,
        `users/${auth.uid}/facts/${f.id}`
      ),
      fields: {
        id: { stringValue: f.id },
        ownerId: { stringValue: auth.uid! },
        type: { stringValue: f.type },
        subjectId: { stringValue: f.subjectId },
        objectId: { stringValue: f.objectId },
        isDemo: { booleanValue: f.isDemo },
      },
    },
    updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
    currentDocument: { exists: false },
  }));

  await firestoreCommitWrites(auth, memberWrites);
  await firestoreCommitWrites(auth, factWrites);

  return { importedMembers: newMembers.length, importedFacts: newFacts.length };
}
