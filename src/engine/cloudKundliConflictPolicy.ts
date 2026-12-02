/** Pure, conservative multi-device conflict policy (no Firebase dependencies). */
const SYNC_FIELDS = [
  'id', 'ownerUid', 'personName', 'birthDate', 'birthTime', 'cityName',
  'stateName', 'countryName', 'latitude', 'longitude', 'timezoneId',
  'timezoneOffset', 'ayanamsha', 'houseSystem', 'nodeType', 'notes'
] as const;

// Gender joined the cloud schema after the original tombstone/revision format.
// A missing value must keep the v1 digest byte-for-byte unchanged for legacy
// cloud records and already-persisted deletion/revision journals.
export type CloudGender = 'पुरुष' | 'स्त्री' | 'अन्य';
export function isValidCloudGender(value: unknown): value is CloudGender {
  return value === 'पुरुष' || value === 'स्त्री' || value === 'अन्य';
}
type CloudComparable = Partial<Record<typeof SYNC_FIELDS[number], unknown>> & {
  clientUpdatedAt?: unknown; gender?: unknown;
};
export type CloudWriteAction = 'create' | 'skip-identical' | 'update-acknowledged' | 'conflict';

/** The same actual birth/notes facts are synchronized regardless of server timestamps. */
export function sameCloudKundliFacts(local: CloudComparable, remote: CloudComparable): boolean {
  if (!local || !remote) return false;
  const genderMatches = local.gender === undefined && remote.gender === undefined ||
    isValidCloudGender(local.gender) && local.gender === remote.gender;
  return genderMatches && SYNC_FIELDS.every((field) => {
    const a = local[field];
    const b = remote[field];
    return typeof a === 'number' && typeof b === 'number'
      ? Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-8
      : typeof a === 'string' && typeof b === 'string' && a === b;
  });
}

/** An update is safe only when it is based on the exact cloud revision previously read. */
export function decideCloudKundliWrite(
  local: CloudComparable,
  remote: CloudComparable | null,
  acknowledgedRemoteRevision: string | null
): CloudWriteAction {
  if (!remote) return 'create';
  if (sameCloudKundliFacts(local, remote)) return 'skip-identical';
  const remoteVersion = typeof remote.clientUpdatedAt === 'string' ? remote.clientUpdatedAt : '';
  const localVersion = typeof local.clientUpdatedAt === 'string' ? local.clientUpdatedAt : '';
  if (remoteVersion && acknowledgedRemoteRevision === remoteVersion &&
      Number.isFinite(Date.parse(localVersion)) && Number.isFinite(Date.parse(remoteVersion)) &&
      Date.parse(localVersion) > Date.parse(remoteVersion)) return 'update-acknowledged';
  return 'conflict';
}

export function assertCloudKundliPayloadIsLossless(data: {
  id: string; gender?: unknown; notes?: string; calculationSettings?: { defaultDivision?: number };
}): void {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(data.id)) {
    throw new Error('क्लाउड रिकॉर्ड-ID असमर्थित है; नाम बदलकर सिंक करने की अनुमति नहीं।');
  }
  if (data.gender !== undefined && !isValidCloudGender(data.gender)) {
    throw new Error('क्लाउड कुंडली का लिंग अमान्य है; विवरण हटाकर सिंक नहीं किया जाएगा।');
  }
  if ((data.notes || '').length > 2000) {
    throw new Error('क्लाउड में ग्राहक नोट की सीमा 2,000 अक्षर है; नोट काटकर सिंक नहीं किए जाएँगे।');
  }
  if (data.calculationSettings?.defaultDivision != null && data.calculationSettings.defaultDivision !== 1) {
    throw new Error('इस कुंडली की विशेष वर्ग-चयन सेटिंग अभी क्लाउड स्कीमा में समर्थित नहीं है; स्थानीय रिकॉर्ड सुरक्षित है।');
  }
}

/** Privacy-preserving cross-device deletion fingerprint. No birth facts, name,
 * coordinates or notes are stored in the remote tombstone. Keep the ordered
 * canonical serialization stable across every client release. */
export async function fingerprintCloudKundli(data: CloudComparable): Promise<string> {
  const canonical = SYNC_FIELDS.map((field) => {
    const value = data[field];
    if (typeof value !== 'string' && !(typeof value === 'number' && Number.isFinite(value))) {
      throw new Error('अपूर्ण क्लाउड रिकॉर्ड का सुरक्षित deletion digest नहीं बन सकता।');
    }
    return value;
  });
  // Append only when present. Legacy missing-gender canonical arrays stay v1.
  if (data.gender !== undefined) {
    if (!isValidCloudGender(data.gender)) throw new Error('अमान्य क्लाउड लिंग के लिए fingerprint नहीं बनाया जा सकता।');
    canonical.push(data.gender);
  }
  if (!globalThis.crypto?.subtle) {
    throw new Error('इस डिवाइस पर SHA-256 उपलब्ध नहीं है; deletion सुरक्षित नहीं किया गया।');
  }
  const bytes = new TextEncoder().encode(JSON.stringify(canonical));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}


/** Synchronous SHA-256 used exclusively to persist a privacy-preserving
 * deletion intent BEFORE a synchronous localStorage chart removal.
 * The digest must match fingerprintCloudKundli (WebCrypto) byte-for-byte. */
export function fingerprintCloudKundliSync(data: CloudComparable): string {
  const canonical = SYNC_FIELDS.map((field) => {
    const value = data[field];
    if (typeof value !== 'string' && !(typeof value === 'number' && Number.isFinite(value))) {
      throw new Error('अपूर्ण क्लाउड रिकॉर्ड का सुरक्षित deletion digest नहीं बन सकता।');
    }
    return value;
  });
  // Keep existing SHA-256 digests compatible with gender-less cloud records.
  if (data.gender !== undefined) {
    if (!isValidCloudGender(data.gender)) throw new Error('अमान्य क्लाउड लिंग के लिए fingerprint नहीं बनाया जा सकता।');
    canonical.push(data.gender);
  }
  return sha256TextSync(JSON.stringify(canonical));
}

/** A synchronous SHA-256 digest for account-scoped profile baselines.
 * Never persist private contact values or raw customization in the journal. */
export function sha256TextSync(value: string): string {
  const source = new TextEncoder().encode(value);
  const constants = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
  ];
  const h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bitLength = BigInt(source.length) * 8n;
  const paddedLength = Math.ceil((source.length + 9) / 64) * 64;
  const bytes = new Uint8Array(paddedLength);
  bytes.set(source);
  bytes[source.length] = 0x80;
  for (let i = 0; i < 8; i++) bytes[paddedLength - 1 - i] = Number((bitLength >> BigInt(8 * i)) & 0xffn);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < bytes.length; offset += 64) {
    const w = new Uint32Array(64);
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4;
      w[i] = (bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3];
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15],7) ^ rotr(w[i - 15],18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2],17) ^ rotr(w[i - 2],19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a,b,c,d,e,f,g,z] = h;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
      const choice = (e & f) ^ (~e & g);
      const t1 = (z + s1 + choice + constants[i] + w[i]) >>> 0;
      const s0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + majority) >>> 0;
      z=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
    }
    const vars = [a,b,c,d,e,f,g,z];
    for (let i = 0; i < 8; i++) h[i] = (h[i] + vars[i]) >>> 0;
  }
  return h.map((value) => value.toString(16).padStart(8,'0')).join('');
}
