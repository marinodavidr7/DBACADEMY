import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type User } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
  type FirestoreSettings,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function initDb(): Firestore {
  const settings: FirestoreSettings = {
    experimentalAutoDetectLongPolling: true,
    ignoreUndefinedProperties: true,
  };
  try {
    return initializeFirestore(app, settings, firebaseConfig.firestoreDatabaseId);
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = initDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
export const storage = getStorage(app);

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

export const AUTHORIZED_ADMIN_EMAILS = [
  'marinodavidr7@gmail.com',
  'oscarmuse.dbacademy@gmail.com',
] as const;

export const AUTHORIZED_ADMIN_EMAIL = AUTHORIZED_ADMIN_EMAILS[0];

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  const normalized = email?.trim().toLowerCase();
  return Boolean(normalized && AUTHORIZED_ADMIN_EMAILS.includes(normalized as (typeof AUTHORIZED_ADMIN_EMAILS)[number]));
}

export function isPlaceholderCampusEmail(email?: string | null): boolean {
  if (!email) return true;
  const normalized = email.trim().toLowerCase();
  return (
    !normalized ||
    normalized === 'user@dbacademy.campus' ||
    normalized === 'estudiante@dbacademy.app' ||
    normalized === 'user@dbacademy.app' ||
    normalized.endsWith('@dbacademy.campus')
  );
}

export function resolveFirebaseUserEmail(firebaseUser?: User | null): string {
  if (!firebaseUser) return '';
  if (!isPlaceholderCampusEmail(firebaseUser.email)) {
    return firebaseUser.email!.trim().slice(0, 200);
  }
  const providerMatch = firebaseUser.providerData?.find(
    (p) => !isPlaceholderCampusEmail(p?.email)
  );
  if (providerMatch?.email) {
    return providerMatch.email.trim().slice(0, 200);
  }
  return '';
}

export async function assertPlatformAdminWrite(
  actionLabel: string,
  sessionUser?: User | null
): Promise<User> {
  const currentUser = auth.currentUser ?? sessionUser ?? null;
  if (!currentUser) {
    throw new Error(
      `Acceso denegado (${actionLabel}): inicia sesión con la cuenta administradora Marinodavidr7@gmail.com.`
    );
  }
  if (sessionUser && currentUser.uid !== sessionUser.uid) {
    throw new Error(
      `Acceso denegado (${actionLabel}): la sesión activa no coincide con el usuario autenticado.`
    );
  }
  if (!isAuthorizedAdminEmail(currentUser.email)) {
    throw new Error(
      `Permiso denegado (${actionLabel}): solo el correo Marinodavidr7@gmail.com tiene permisos de escritura, edición o eliminación.`
    );
  }

  const tokenResult = await currentUser.getIdTokenResult();
  const claimEmail =
    typeof tokenResult.claims.email === 'string'
      ? tokenResult.claims.email
      : currentUser.email;

  if (!isAuthorizedAdminEmail(claimEmail)) {
    throw new Error(
      `Validación de token denegada (${actionLabel}): solo Marinodavidr7@gmail.com puede modificar o eliminar contenido.`
    );
  }

  return currentUser;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  // Log completo solo en consola (incluye contexto de auth para depuración).
  console.error('Firestore Error:', errInfo);
  // No exponer authInfo/email/IDs en el mensaje mostrado al usuario.
  throw new Error(JSON.stringify({ error: errInfo.error, operationType, path }));
}

export function isFirestoreOfflineError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const msg = (
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : ''
  ).toLowerCase();
  const name = error instanceof Error ? error.name.toLowerCase() : '';
  const code =
    error && typeof error === 'object' ? (error as { code?: unknown }).code : undefined;
  return (
    name === 'aborterror' ||
    msg.includes('the client is offline') ||
    msg.includes("backend didn't respond") ||
    msg.includes('networkerror when attempting to fetch resource') ||
    msg.includes('failed to fetch') ||
    msg.includes('load failed') ||
    msg.includes('network request failed') ||
    msg.includes('the internet connection appears to be offline') ||
    msg.includes('err_network') ||
    msg.includes('the operation was aborted') ||
    msg.includes('429') ||
    msg.includes('rate exceeded') ||
    msg.includes('too many requests') ||
    code === 'unavailable'
  );
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

void testConnection();
