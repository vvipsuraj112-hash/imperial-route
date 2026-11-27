import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;
export const BOOTSTRAPPED_ADMIN_EMAIL = 'imperialroute111@gmail.com';

export function formatFirebaseAuthError(err: unknown, currentHostname?: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const host =
    currentHostname ||
    (typeof window !== 'undefined' ? window.location.hostname : 'this domain');

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${host}" is not allowlisted for Google popup sign-in in Firebase Console (Project: ${FIREBASE_PROJECT_ID}). Add "${host}", "imperialroute.com", and "www.imperialroute.com" under Firebase Authentication -> Settings -> Authorized Domains, OR register/sign in directly using Email & Password below.`;
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please Sign In or use Reset Password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email address or password. Please check your details or use Reset Password.';
    case 'auth/user-not-found':
      return 'No account found with this email address. Please create a new account first.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups or use Email & Password registration/sign-in.';
    case 'auth/operation-not-allowed':
      return `Email/Password Sign-In is not enabled yet in Firebase Console (Project: ${FIREBASE_PROJECT_ID}). Enable "Email/Password" under Firebase Authentication -> Sign-in method -> Add new provider.`;
    case 'auth/network-request-failed':
      return 'Network connection error while contacting authentication service. Please try again.';
    default:
      if (rawMessage.includes('OPERATION_NOT_ALLOWED') || rawMessage.includes('PASSWORD_LOGIN_DISABLED')) {
        return `Email/Password Sign-In is not enabled yet in Firebase Console (Project: ${FIREBASE_PROJECT_ID}). Enable "Email/Password" under Firebase Authentication -> Sign-in method.`;
      }
      return rawMessage || 'Authentication failed. Please try again.';
  }
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
