/**
 * Cloud/local identity link. No Firestore read, write, delete or local cloud import
 * may run unless the current Firebase user and the active, securely logged-in
 * local profile still match the exact pair established by the auth bridge.
 *
 * A binding is runtime-only, issued after successful local credential verification
 * or registration. Email equality alone NEVER creates a binding.
 */
export interface CloudIdentityUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

export interface CloudLocalUser {
  id: string;
  email: string;
}

export interface VerifiedCloudLocalBinding {
  readonly firebaseUid: string;
  readonly firebaseEmail: string;
  readonly localUserId: string;
}

export class CloudAccountMismatchError extends Error {
  constructor() {
    super('सुरक्षा कारणों से क्लाउड सिंक रोका गया: Google और सक्रिय स्थानीय खाते की पहचान मेल नहीं खाती। सही खाते में लॉगिन करें।');
    this.name = 'CloudAccountMismatchError';
  }
}

function verifiedEmail(value: string | null | undefined): string {
  if (!value || typeof value !== 'string') throw new CloudAccountMismatchError();
  const email = value.trim().toLowerCase();
  if (!email || !email.includes('@')) throw new CloudAccountMismatchError();
  return email;
}

/** Called only after successful loginUserSecure / registerUserSecure. */
export function createVerifiedCloudLocalBinding(
  firebase: CloudIdentityUser | null,
  credentialUser: CloudLocalUser | null,
  activeUser: CloudLocalUser | null,
): VerifiedCloudLocalBinding {
  if (!firebase?.emailVerified || !firebase.uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(firebase.uid) ||
      !credentialUser?.id || !activeUser?.id || credentialUser.id !== activeUser.id) {
    throw new CloudAccountMismatchError();
  }
  const firebaseEmail = verifiedEmail(firebase.email);
  if (verifiedEmail(credentialUser.email) !== firebaseEmail || verifiedEmail(activeUser.email) !== firebaseEmail) {
    throw new CloudAccountMismatchError();
  }
  return Object.freeze({
    firebaseUid: firebase.uid,
    firebaseEmail,
    localUserId: activeUser.id,
  });
}

/** Revalidated immediately before EACH cloud operation and after async boundaries. */
export function assertVerifiedCloudLocalBinding(
  binding: VerifiedCloudLocalBinding | null,
  firebase: CloudIdentityUser | null,
  activeUser: CloudLocalUser | null,
  expectedBinding?: VerifiedCloudLocalBinding,
): VerifiedCloudLocalBinding {
  if (!binding || (expectedBinding && binding !== expectedBinding) ||
      !firebase?.emailVerified || !firebase.uid ||
      firebase.uid !== binding.firebaseUid ||
      !activeUser?.id || activeUser.id !== binding.localUserId ||
      verifiedEmail(firebase.email) !== binding.firebaseEmail ||
      verifiedEmail(activeUser.email) !== binding.firebaseEmail) {
    throw new CloudAccountMismatchError();
  }
  return binding;
}
