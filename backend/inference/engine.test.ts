import test from 'node:test';
import assert from 'node:assert/strict';
import type { FamilyMember, RelationshipFact } from '../../shared/familyTypes';
import {
  buildFamilyTreeGraph,
  getMemberRelationships,
  runInferenceEngine,
  validateNewFact,
} from './engine';

const now = '2026-12-07T00:00:00.000Z';

function makeMember(id: string, name: string, gender: 'male' | 'female' | 'other'): FamilyMember {
  return {
    id,
    name,
    gender,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };
}

function makeFact(
  id: string,
  type: 'father_of' | 'mother_of',
  subjectId: string,
  objectId: string
): RelationshipFact {
  return {
    id,
    type,
    subjectId,
    objectId,
    isDemo: false,
    createdAt: now,
  };
}

test('core 6-member scenario infers parents, siblings, grandparents, grandchildren, and aunt', () => {
  const members: FamilyMember[] = [
    makeMember('ravi', 'Ravi', 'male'),
    makeMember('priya', 'Priya', 'female'),
    makeMember('arjun', 'Arjun', 'male'),
    makeMember('ananya', 'Ananya', 'female'),
    makeMember('kiran', 'Kiran', 'male'),
    makeMember('meera', 'Meera', 'female'),
  ];

  const facts: RelationshipFact[] = [
    makeFact('f1', 'father_of', 'ravi', 'arjun'),
    makeFact('f2', 'mother_of', 'priya', 'arjun'),
    makeFact('f3', 'father_of', 'ravi', 'ananya'),
    makeFact('f4', 'mother_of', 'priya', 'ananya'),
    makeFact('f5', 'father_of', 'arjun', 'kiran'),
    makeFact('f6', 'mother_of', 'meera', 'kiran'),
  ];

  const kb = runInferenceEngine(members, facts);

  assert.equal(kb.totalMembers, 6);
  assert.equal(kb.totalFatherFacts, 3);
  assert.equal(kb.totalMotherFacts, 3);
  assert.equal(kb.totalStoredFacts, 6);

  const kiranProfile = getMemberRelationships('kiran', members, facts);
  assert.ok(kiranProfile);

  assert.equal(kiranProfile.directFacts.father?.name, 'Arjun');
  assert.equal(kiranProfile.directFacts.mother?.name, 'Meera');

  const grandparentNames = kiranProfile.inferred.grandparents.map((g) => g.name).sort();
  assert.deepEqual(grandparentNames, ['Priya', 'Ravi']);

  const auntNames = kiranProfile.inferred.aunts.map((a) => a.name);
  assert.deepEqual(auntNames, ['Ananya']);

  // Maternal grandparents should be flagged as undetermined
  assert.ok(
    kiranProfile.undetermined.some((gap) => gap.category === 'Maternal Grandparents'),
    'Expected missing maternal grandparents note for Kiran'
  );

  const arjunProfile = getMemberRelationships('arjun', members, facts);
  assert.ok(arjunProfile);
  assert.deepEqual(
    arjunProfile.inferred.parents.map((p) => p.name).sort(),
    ['Priya', 'Ravi']
  );
  assert.deepEqual(
    arjunProfile.inferred.siblings.map((s) => s.name),
    ['Ananya']
  );
  assert.deepEqual(
    arjunProfile.inferred.children.map((c) => c.name),
    ['Kiran']
  );
  assert.deepEqual(
    arjunProfile.inferred.coParents.map((c) => c.name),
    ['Meera']
  );

  const raviProfile = getMemberRelationships('ravi', members, facts);
  assert.ok(raviProfile);
  assert.deepEqual(
    raviProfile.inferred.grandchildren.map((g) => g.name),
    ['Kiran']
  );

  // Ensure no duplicate conclusions exist
  const ids = kb.inferredConclusions.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('cousins, uncles, nieces, and nephews are inferred when third-generation cousins exist', () => {
  const members: FamilyMember[] = [
    makeMember('ravi', 'Ravi', 'male'),
    makeMember('arjun', 'Arjun', 'male'),
    makeMember('ananya', 'Ananya', 'female'),
    makeMember('kiran', 'Kiran', 'male'),
    makeMember('diya', 'Diya', 'female'),
  ];

  const facts: RelationshipFact[] = [
    makeFact('f1', 'father_of', 'ravi', 'arjun'),
    makeFact('f2', 'father_of', 'ravi', 'ananya'),
    makeFact('f3', 'father_of', 'arjun', 'kiran'),
    makeFact('f4', 'mother_of', 'ananya', 'diya'),
  ];

  const kiran = getMemberRelationships('kiran', members, facts)!;
  assert.deepEqual(
    kiran.inferred.cousins.map((c) => c.name),
    ['Diya']
  );
  assert.deepEqual(
    kiran.inferred.aunts.map((a) => a.name),
    ['Ananya']
  );

  const arjun = getMemberRelationships('arjun', members, facts)!;
  assert.deepEqual(
    arjun.inferred.nieces.map((n) => n.name),
    ['Diya']
  );

  const ananya = getMemberRelationships('ananya', members, facts)!;
  assert.deepEqual(
    ananya.inferred.nephews.map((n) => n.name),
    ['Kiran']
  );
});

test('validateNewFact prevents self-relationship, duplicates, gender mismatch, multiple fathers, and cycles', () => {
  const members: FamilyMember[] = [
    makeMember('ravi', 'Ravi', 'male'),
    makeMember('priya', 'Priya', 'female'),
    makeMember('arjun', 'Arjun', 'male'),
    makeMember('kiran', 'Kiran', 'male'),
  ];
  const facts: RelationshipFact[] = [
    makeFact('f1', 'father_of', 'ravi', 'arjun'),
    makeFact('f2', 'father_of', 'arjun', 'kiran'),
  ];

  // Self relationship
  assert.equal(
    validateNewFact(members, facts, { type: 'father_of', subjectId: 'ravi', objectId: 'ravi' })
      .valid,
    false
  );

  // Duplicate
  assert.equal(
    validateNewFact(members, facts, { type: 'father_of', subjectId: 'ravi', objectId: 'arjun' })
      .valid,
    false
  );

  // Gender mismatch
  assert.equal(
    validateNewFact(members, facts, { type: 'father_of', subjectId: 'priya', objectId: 'kiran' })
      .valid,
    false
  );

  // Second father for Arjun
  assert.equal(
    validateNewFact(members, facts, { type: 'father_of', subjectId: 'kiran', objectId: 'arjun' })
      .valid,
    false
  );

  // Cycle: kiran cannot be father of ravi (ravi -> arjun -> kiran)
  assert.equal(
    validateNewFact(members, facts, { type: 'father_of', subjectId: 'kiran', objectId: 'ravi' })
      .valid,
    false
  );
});

test('buildFamilyTreeGraph aligns co-parents to the same generation level across 3 generations', () => {
  const members: FamilyMember[] = [
    makeMember('ravi', 'Ravi', 'male'),
    makeMember('priya', 'Priya', 'female'),
    makeMember('arjun', 'Arjun', 'male'),
    makeMember('ananya', 'Ananya', 'female'),
    makeMember('kiran', 'Kiran', 'male'),
    makeMember('meera', 'Meera', 'female'),
  ];

  const facts: RelationshipFact[] = [
    makeFact('f1', 'father_of', 'ravi', 'arjun'),
    makeFact('f2', 'mother_of', 'priya', 'arjun'),
    makeFact('f3', 'father_of', 'ravi', 'ananya'),
    makeFact('f4', 'mother_of', 'priya', 'ananya'),
    makeFact('f5', 'father_of', 'arjun', 'kiran'),
    makeFact('f6', 'mother_of', 'meera', 'kiran'),
  ];

  const graph = buildFamilyTreeGraph(members, facts);
  assert.equal(graph.generationsCount, 3);
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  assert.equal(byId.get('ravi')?.generation, 0);
  assert.equal(byId.get('priya')?.generation, 0);
  assert.equal(byId.get('arjun')?.generation, 1);
  assert.equal(byId.get('ananya')?.generation, 1);
  assert.equal(byId.get('meera')?.generation, 1);
  assert.equal(byId.get('kiran')?.generation, 2);
  assert.equal(graph.edges.length, 6);
});
