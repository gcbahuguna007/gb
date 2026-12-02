import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  operationType: OperationType;
  /** Whitelisted Firebase error code; no user ID, email, document ID or raw message. */
  code: string;
}

const SAFE_FIREBASE_CODES = new Set([
  'permission-denied', 'unauthenticated', 'unavailable', 'not-found',
  'already-exists', 'failed-precondition', 'resource-exhausted',
  'deadline-exceeded', 'cancelled', 'invalid-argument', 'internal',
  'auth/network-request-failed', 'auth/popup-closed-by-user',
  'auth/unauthorized-domain', 'auth/operation-not-allowed',
  'auth/user-disabled', 'auth/account-exists-with-different-credential',
]);

export function safeFirebaseErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object' || !('code' in error)) return 'unknown';
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' && SAFE_FIREBASE_CODES.has(code) ? code : 'unknown';
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  _path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    operationType,
    code: safeFirebaseErrorCode(error),
  };
  // Firestore paths, raw SDK messages and auth profiles can contain private data.
  // Keep both console diagnostics and propagated errors deliberately minimal.
  console.warn('Cloud operation failed', errInfo);
  throw new Error(`क्लाउड ${errInfo.operationType} विफल (${errInfo.code})`);
}
