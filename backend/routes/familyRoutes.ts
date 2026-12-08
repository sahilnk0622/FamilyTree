import { Router } from 'express';
import {
  addFatherRelationship,
  addMotherRelationship,
  clearDemo,
  createMember,
  deleteMember,
  deleteRelationship,
  getAllInferred,
  getHealth,
  getMemberInference,
  getMembers,
  getRelationships,
  getTreeData,
  getWorkspace,
  seedDemo,
  syncLocalToCloud,
  updateMember,
} from '../controllers/familyController';
import { resolveWorkspaceAuth } from '../middleware/authContext';

export const familyRouter = Router();

familyRouter.use(resolveWorkspaceAuth);

familyRouter.get('/health', getHealth);
familyRouter.get('/workspace', getWorkspace);

familyRouter.get('/members', getMembers);
familyRouter.post('/members', createMember);
familyRouter.put('/members/:id', updateMember);
familyRouter.delete('/members/:id', deleteMember);

familyRouter.get('/relationships', getRelationships);
familyRouter.post('/relationships/father', addFatherRelationship);
familyRouter.post('/relationships/mother', addMotherRelationship);
familyRouter.delete('/relationships/:id', deleteRelationship);

familyRouter.get('/inference', getAllInferred);
familyRouter.get('/inference/:memberId', getMemberInference);
familyRouter.get('/tree', getTreeData);

familyRouter.post('/demo/seed', seedDemo);
familyRouter.delete('/demo/clear', clearDemo);
familyRouter.post('/workspace/import-local', syncLocalToCloud);
