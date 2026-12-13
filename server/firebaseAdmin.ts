import fs from 'fs';
import path from 'path';
import { App, cert, getApp, getApps, initializeApp, ServiceAccount } from 'firebase-admin/app';
import { Auth, DecodedIdToken, getAuth } from 'firebase-admin/auth';
import { Firestore, getFirestore } from 'firebase-admin/firestore';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface AppletConfigFallback {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function readAppletConfigFallback(): AppletConfigFallback {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return {
        projectId: typeof parsed.projectId === 'string' ? parsed.projectId : undefined,
        firestoreDatabaseId:
          typeof parsed.firestoreDatabaseId === 'string' ? parsed.firestoreDatabaseId : undefined,
      };
    }
  } catch {
    // Ignore optional config fallback read errors
  }
  return {};
}

interface ResolvedAdminCredentials {
  serviceAccount: ServiceAccount | null;
  projectId: string;
  databaseId: string;
  missingVars: string[];
}

function resolveAdminCredentials(): ResolvedAdminCredentials {
  const fallback = readAppletConfigFallback();
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();

  if (rawJson) {
    try {
      const jsonText = rawJson.startsWith('{')
        ? rawJson
        : Buffer.from(rawJson, 'base64').toString('utf8');
      const parsed = JSON.parse(jsonText);
      const projectId = String(parsed.project_id || parsed.projectId || '');
      const clientEmail = String(parsed.client_email || parsed.clientEmail || '');
      const privateKey = String(parsed.private_key || parsed.privateKey || '').replace(/\\n/g, '\n');

      if (projectId && clientEmail && privateKey) {
        const databaseId =
          process.env.FIREBASE_DATABASE_ID?.trim() ||
          process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID?.trim() ||
          '(default)';
        return {
          serviceAccount: { projectId, clientEmail, privateKey },
          projectId,
          databaseId,
          missingVars: [],
        };
      }
    } catch {
      // Fall through to individual env vars or missing reporting
    }
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    fallback.projectId ||
    '';
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || '';
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();

  const hasFullCreds = Boolean(projectId && clientEmail && privateKey);
  const missingVars: string[] = [];
  if (!projectId || projectId === 'remixed-project-id') missingVars.push('FIREBASE_PROJECT_ID');
  if (!clientEmail) missingVars.push('FIREBASE_CLIENT_EMAIL');
  if (!privateKey) missingVars.push('FIREBASE_PRIVATE_KEY');

  const databaseId = hasFullCreds
    ? process.env.FIREBASE_DATABASE_ID?.trim() ||
      process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID?.trim() ||
      '(default)'
    : process.env.FIREBASE_DATABASE_ID?.trim() || fallback.firestoreDatabaseId || '(default)';

  return {
    serviceAccount: hasFullCreds ? { projectId, clientEmail, privateKey } : null,
    projectId,
    databaseId,
    missingVars,
  };
}

let cachedAuthApp: App | null = null;
let cachedTokenOnlyApp: App | null = null;

function getAdminApp(): App {
  const creds = resolveAdminCredentials();
  if (!creds.serviceAccount) {
    throw new ApiError(
      503,
      `Firebase Admin SDK is not configured on the server. Add FIREBASE_SERVICE_ACCOUNT_KEY (or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) in your server / Vercel environment variables.`
    );
  }
  if (cachedAuthApp) return cachedAuthApp;
  const appName = 'biscasher-admin';
  const existing = getApps().find((a) => a.name === appName);
  cachedAuthApp = existing
    ? existing
    : initializeApp({ credential: cert(creds.serviceAccount), projectId: creds.projectId }, appName);
  return cachedAuthApp;
}

function getTokenVerifierApp(): App {
  const creds = resolveAdminCredentials();
  if (creds.serviceAccount) {
    return getAdminApp();
  }
  if (!creds.projectId || creds.projectId === 'remixed-project-id') {
    throw new ApiError(503, 'Firebase project ID is not configured.');
  }
  if (cachedTokenOnlyApp) return cachedTokenOnlyApp;
  const existing = getApps().find((a) => a.name === 'biscasher-token-verifier');
  cachedTokenOnlyApp = existing
    ? existing
    : initializeApp({ projectId: creds.projectId }, 'biscasher-token-verifier');
  return cachedTokenOnlyApp;
}

export function getAdminHealth() {
  const creds = resolveAdminCredentials();
  return {
    adminConfigured: Boolean(creds.serviceAccount),
    missingAdminVars: creds.missingVars,
    projectId: creds.projectId,
    databaseId: creds.databaseId,
  };
}

export function getAdminAuth(): Auth {
  return getAuth(getTokenVerifierApp());
}

export function getAdminFirestore(): Firestore {
  const app = getAdminApp();
  const { databaseId } = resolveAdminCredentials();
  return databaseId && databaseId !== '(default)'
    ? getFirestore(app, databaseId)
    : getFirestore(app);
}

export async function verifyRequestUser(
  authHeader: string | string[] | undefined
): Promise<{ uid: string; email: string; decoded: DecodedIdToken }> {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || !raw.startsWith('Bearer ')) {
    throw new ApiError(401, 'Missing Authorization Bearer token.');
  }
  const token = raw.slice('Bearer '.length).trim();
  if (!token) {
    throw new ApiError(401, 'Invalid Authorization Bearer token.');
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await getAdminAuth().verifyIdToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired Firebase ID token.');
  }

  if (!decoded.email_verified) {
    throw new ApiError(403, 'Please verify your email address first.');
  }

  return {
    uid: decoded.uid,
    email: String(decoded.email || '').toLowerCase(),
    decoded,
  };
}
