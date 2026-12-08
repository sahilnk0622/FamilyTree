import type { NextFunction, Request, Response } from 'express';
import { getFirebaseServerConfig } from '../config/firebaseConfig';

export interface WorkspaceAuthContext {
  mode: 'firestore' | 'local';
  uid?: string;
  email?: string;
  displayName?: string;
  idToken?: string;
}

declare global {
  namespace Express {
    interface Request {
      workspaceAuth?: WorkspaceAuthContext;
    }
  }
}

interface IdentityLookupResponse {
  users?: Array<{
    localId: string;
    email?: string;
    displayName?: string;
    emailVerified?: boolean;
  }>;
}

/**
 * Verifies Firebase ID Token when Authorization: Bearer <token> is supplied.
 * Falls back to local persistent workspace when no Authorization header is sent.
 */
export async function resolveWorkspaceAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    req.workspaceAuth = { mode: 'local' };
    next();
    return;
  }

  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Invalid Authorization header format.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Empty Bearer token.' });
    return;
  }

  const fbConfig = getFirebaseServerConfig();
  if (!fbConfig?.apiKey) {
    res.status(503).json({ error: 'Firebase configuration is unavailable on the server.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Invalid or expired Firebase authentication token.' });
      return;
    }

    const data = (await verifyRes.json()) as IdentityLookupResponse;
    const user = data.users?.[0];
    if (!user?.localId) {
      res.status(401).json({ error: 'Unable to resolve authenticated user.' });
      return;
    }

    req.workspaceAuth = {
      mode: 'firestore',
      uid: user.localId,
      email: user.email ?? '',
      displayName: user.displayName ?? user.email ?? 'Family Archivist',
      idToken,
    };
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Authentication verification failed.' });
  }
}
