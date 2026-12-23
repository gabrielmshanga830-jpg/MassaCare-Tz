import { getApps, initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  ADMIN_EMAIL,
  ADMIN_REVIEW_THERAPIST_ID,
  AppConfig,
  Booking,
  BookingStatus,
  ChatMessage,
  Conversation,
  DEFAULT_APP_CONFIG,
  LocationType,
  ProblemReport,
  ProviderApprovalStatus,
  ProviderPhoto,
  ProviderProfile,
  ReportStatus,
  Review,
  Specialty,
  UserProfile,
} from './types/massacare';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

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

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function isAdminUser(user: User | null | undefined): boolean {
  if (!user) return false;
  return (
    user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
    user.emailVerified === true
  );
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function makeConversationId(therapistId: string, clientId: string): string {
  const safeT = therapistId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const safeC = clientId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `mc_${safeT}_${safeC}`.slice(0, 128);
}

export function makeAdminReviewConversationId(providerUserId: string): string {
  return makeConversationId(ADMIN_REVIEW_THERAPIST_ID, providerUserId);
}

const UNSAFE_PAYMENT_PATTERN =
  /\b(pin|neno la siri|password|otp|namba ya benki|kadi ya benki)\b/i;
const CONTACT_SHARE_PATTERN =
  /(\bwhatsapp\b|\bwa\.me\b|\bnamba yangu\b|\bnipigie\b|\+?\d[\d\s-]{7,}\d)/i;

export function normalizeTanzaniaPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (/^0[67]\d{8}$/.test(digits)) {
    return `+255${digits.slice(1)}`;
  }
  if (/^255[67]\d{8}$/.test(digits)) {
    return `+${digits}`;
  }
  if (/^[67]\d{8}$/.test(digits)) {
    return `+255${digits}`;
  }
  return null;
}

export function phoneToAuthEmail(normalizedPhone: string): string {
  const digits = normalizedPhone.replace(/\D/g, '');
  return `tz${digits}@massacare.tz`;
}

// Real Production Authentication (Phone+Password, Email+Password, Google)
export async function loginWithGoogle() {
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider);
}

export async function loginWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithEmail(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const safeName = name.trim().slice(0, 60) || 'Mteja';
  await updateProfile(cred.user, { displayName: safeName });
  return cred;
}

export async function loginWithPhone(rawPhone: string, password: string) {
  const normalized = normalizeTanzaniaPhone(rawPhone);
  if (!normalized) {
    throw new Error('INVALID_TZ_PHONE');
  }
  return signInWithEmailAndPassword(auth, phoneToAuthEmail(normalized), password);
}

export async function registerWithPhone(
  name: string,
  rawPhone: string,
  password: string
) {
  const normalized = normalizeTanzaniaPhone(rawPhone);
  if (!normalized) {
    throw new Error('INVALID_TZ_PHONE');
  }
  const cred = await createUserWithEmailAndPassword(
    auth,
    phoneToAuthEmail(normalized),
    password
  );
  const safeName = name.trim().slice(0, 60) || 'Mteja';
  await updateProfile(cred.user, { displayName: safeName });
  return { cred, normalizedPhone: normalized };
}

export async function logoutFirebase() {
  return signOut(auth);
}

// Firestore: User Profile
export async function loadOrCreateUserProfile(
  user: User,
  defaults?: {
    name?: string;
    phone?: string;
    city?: string;
    role?: 'client' | 'therapist';
    therapistId?: string;
  }
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        userId: user.uid,
        name: String(data.name || user.displayName || 'Mteja').slice(0, 60),
        email: String(user.email || data.email || '').slice(0, 120),
        phone: String(data.phone || '').slice(0, 24),
        city: String(data.city || 'Dar es Salaam').slice(0, 40),
        role: data.role === 'therapist' ? 'therapist' : 'client',
        therapistId: data.therapistId ? String(data.therapistId).slice(0, 64) : '',
        blocked: Boolean(data.blocked),
        blockedReason: data.blockedReason ? String(data.blockedReason).slice(0, 200) : '',
        blockedAt: data.blockedAt ? toMillis(data.blockedAt) : undefined,
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      };
    }

    const isSyntheticPhoneEmail = Boolean(user.email?.endsWith('@massacare.tz'));
    const extractedPhone = isSyntheticPhoneEmail
      ? `+${(user.email || '').replace(/^tz/, '').replace(/@massacare\.tz$/, '')}`
      : '';
    const name =
      String(
        defaults?.name ||
          user.displayName ||
          (isSyntheticPhoneEmail ? extractedPhone : user.email?.split('@')[0]) ||
          'Mteja'
      )
        .trim()
        .slice(0, 60) || 'Mteja';
    const email = isSyntheticPhoneEmail
      ? ''
      : String(user.email || '').trim().slice(0, 120);
    const phone = String(defaults?.phone || extractedPhone || '').trim().slice(0, 24);
    const city = String(defaults?.city || 'Dar es Salaam').trim().slice(0, 40);
    const role: 'client' | 'therapist' =
      defaults?.role === 'therapist' ? 'therapist' : 'client';
    const therapistId = String(defaults?.therapistId || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64);

    await setDoc(ref, {
      userId: user.uid,
      name,
      email,
      phone,
      city,
      role,
      therapistId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      userId: user.uid,
      name,
      email,
      phone,
      city,
      role,
      therapistId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    name: string;
    email: string;
    phone: string;
    city: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const clean: Record<string, unknown> = {
    name: updates.name.trim().slice(0, 60) || 'Mteja',
    email: updates.email.trim().slice(0, 120),
    phone: updates.phone.trim().slice(0, 24),
    city: updates.city.trim().slice(0, 40) || 'Dar es Salaam',
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(ref, clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminAssignProviderTherapistId(
  targetUserId: string,
  therapistId: string
): Promise<void> {
  const cleanId = therapistId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `users/${targetUserId}`;
  try {
    await updateDoc(doc(db, 'users', targetUserId), {
      therapistId: cleanId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendProviderPasswordReset(email: string): Promise<void> {
  const clean = email.trim();
  if (!clean) {
    throw new Error('Weka barua pepe ya fundi.');
  }
  await sendPasswordResetEmail(auth, clean);
}

export async function changeMyProviderPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Akaunti hii haina barua pepe ya kubadili password.');
  }
  if (newPassword.trim().length < 6) {
    throw new Error('Password mpya lazima iwe na angalau herufi 6.');
  }
  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}

function getProvisionerApp() {
  const existing = getApps().find((a) => a.name === 'providerProvisioner');
  return existing || initializeApp(firebaseConfig, 'providerProvisioner');
}

export async function provisionProviderAccountByAdmin(input: {
  name: string;
  email: string;
  phone: string;
  city: string;
  password: string;
  linkedTherapistId?: string;
}): Promise<{ userId: string; email: string; therapistId: string }> {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim().slice(0, 60);
  const cleanPhone = input.phone.trim().slice(0, 24);
  const cleanCity = input.city.trim().slice(0, 40) || 'Dar es Salaam';
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Weka barua pepe sahihi ya fundi.');
  }
  if (input.password.length < 6) {
    throw new Error('Password ya fundi lazima iwe na angalau herufi 6.');
  }
  if (cleanName.length < 2) {
    throw new Error('Weka jina kamili la fundi.');
  }

  const provApp = getProvisionerApp();
  const provAuth = getAuth(provApp);
  const provDb = getFirestore(provApp, firebaseConfig.firestoreDatabaseId);
  try {
    const cred = await createUserWithEmailAndPassword(provAuth, cleanEmail, input.password);
    const uid = cred.user.uid;
    await updateProfile(cred.user, { displayName: cleanName });
    // Owner create rule allows therapistId == '' or uid; Admin then links custom therapistId if specified
    await setDoc(doc(provDb, 'users', uid), {
      userId: uid,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      city: cleanCity,
      role: 'therapist',
      therapistId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await signOut(provAuth);

    const requestedLink = (input.linkedTherapistId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const finalTherapistId = requestedLink || uid;
    if (requestedLink && requestedLink !== uid) {
      await adminAssignProviderTherapistId(uid, requestedLink);
    }

    return { userId: uid, email: cleanEmail, therapistId: finalTherapistId };
  } catch (err) {
    await signOut(provAuth).catch(() => {});
    throw err;
  }
}

function mapUserProfileDoc(id: string, data: Record<string, unknown>): UserProfile {
  return {
    userId: String(data.userId || id),
    name: String(data.name || 'Mteja'),
    email: String(data.email || ''),
    phone: String(data.phone || ''),
    city: String(data.city || 'Dar es Salaam'),
    role: data.role === 'therapist' ? 'therapist' : 'client',
    therapistId: data.therapistId ? String(data.therapistId) : '',
    blocked: Boolean(data.blocked),
    blockedReason: data.blockedReason ? String(data.blockedReason).slice(0, 200) : '',
    blockedAt: data.blockedAt ? toMillis(data.blockedAt) : undefined,
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapUserProfileDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllUsersForAdmin(
  onUpdate: (users: UserProfile[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapUserProfileDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onUpdate(list);
    },
    (err) => {
      console.error('Admin users subscription error:', err);
      onError?.(err);
    }
  );
}

export async function setUserBlockedStatus(
  targetUserId: string,
  blocked: boolean,
  reason = ''
): Promise<void> {
  const path = `users/${targetUserId}`;
  const ref = doc(db, 'users', targetUserId);
  try {
    await updateDoc(ref, {
      blocked,
      blockedReason: blocked
        ? reason.trim().slice(0, 200) || 'Akaunti imezuiwa na Admin wa MassaCare Tz.'
        : '',
      blockedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMyUserProfile(
  uid: string,
  onUpdate: (profile: Partial<UserProfile>) => void
): Unsubscribe {
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      onUpdate({
        blocked: Boolean(data.blocked),
        blockedReason: data.blockedReason ? String(data.blockedReason).slice(0, 200) : '',
        blockedAt: data.blockedAt ? toMillis(data.blockedAt) : undefined,
      });
    },
    (err) => {
      console.warn('Profile block-status subscription error:', err);
    }
  );
}

// Firestore: Bookings
function mapBookingDoc(id: string, data: Record<string, unknown>): Booking {
  return {
    id,
    userId: String(data.userId || ''),
    clientName: String(data.clientName || 'Mteja'),
    therapistId: String(data.therapistId || ''),
    therapistName: String(data.therapistName || ''),
    serviceName: String(data.serviceName || ''),
    priceTsh: Number(data.priceTsh || 0),
    durationMin: Number(data.durationMin || 60),
    date: String(data.date || ''),
    timeSlot: String(data.timeSlot || ''),
    locationType: data.locationType === 'Nyumbani' ? 'Nyumbani' : 'Studio',
    address: String(data.address || ''),
    notes: String(data.notes || ''),
    status:
      data.status === 'Imekamilika' || data.status === 'Imeghairiwa'
        ? data.status
        : 'Imethibitishwa',
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export interface CreateBookingInput {
  userId: string;
  clientName: string;
  therapistId: string;
  therapistName: string;
  serviceName: string;
  priceTsh: number;
  durationMin: number;
  date: string;
  timeSlot: string;
  locationType: LocationType;
  address: string;
  notes: string;
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  const bookingId = makeSafeId('bk');
  const path = `bookings/${bookingId}`;
  const payload = {
    userId: input.userId,
    clientName: input.clientName.trim().slice(0, 60) || 'Mteja',
    therapistId: input.therapistId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    therapistName: input.therapistName.trim().slice(0, 60),
    serviceName: input.serviceName.trim().slice(0, 80),
    priceTsh: Math.max(0, Math.min(5000000, Math.round(input.priceTsh))),
    durationMin: Math.max(15, Math.min(300, Math.round(input.durationMin))),
    date: input.date.trim().slice(0, 20),
    timeSlot: input.timeSlot.trim().slice(0, 16),
    locationType: input.locationType,
    address: input.address.trim().slice(0, 160),
    notes: input.notes.trim().slice(0, 260),
    status: 'Imethibitishwa' as BookingStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'bookings', bookingId), payload);
    const now = Date.now();
    return {
      id: bookingId,
      userId: payload.userId,
      clientName: payload.clientName,
      therapistId: payload.therapistId,
      therapistName: payload.therapistName,
      serviceName: payload.serviceName,
      priceTsh: payload.priceTsh,
      durationMin: payload.durationMin,
      date: payload.date,
      timeSlot: payload.timeSlot,
      locationType: payload.locationType,
      address: payload.address,
      notes: payload.notes,
      status: payload.status,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listMyBookings(uid: string): Promise<Booking[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllBookings(): Promise<Booking[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllBookingsForAdmin(
  onUpdate: (bookings: Booking[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'bookings'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (err) => {
      console.error('Admin bookings subscription error:', err);
      onError?.(err);
    }
  );
}

export function subscribeProviderBookings(
  providerId: string,
  onUpdate: (bookings: Booking[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeId = providerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const q = query(
    collection(db, 'bookings'),
    where('therapistId', '==', safeId),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapBookingDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (err) => {
      console.error('Provider bookings subscription error:', err);
      onError?.(err);
    }
  );
}

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBooking(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await deleteDoc(doc(db, 'bookings', bookingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Firestore: Public Reviews / Feedback
function mapReviewDoc(id: string, data: Record<string, unknown>): Review {
  return {
    id,
    userId: String(data.userId || ''),
    authorName: String(data.authorName || 'Mteja'),
    therapistId: String(data.therapistId || ''),
    rating: Math.max(1, Math.min(5, Number(data.rating || 5))),
    comment: String(data.comment || ''),
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function listReviewsForTherapist(therapistId: string): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, path),
      where('therapistId', '==', therapistId),
      where('rating', '>=', 1),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReviewDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    console.warn('Reviews query error:', error);
    return [];
  }
}

export async function listAllReviews(): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReviewDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllReviewsForAdmin(
  onUpdate: (reviews: Review[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'reviews'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapReviewDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (err) => {
      console.error('Admin reviews subscription error:', err);
      onError?.(err);
    }
  );
}

export function subscribeProviderReviews(
  providerId: string,
  onUpdate: (reviews: Review[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeId = providerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const q = query(
    collection(db, 'reviews'),
    where('therapistId', '==', safeId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapReviewDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (err) => {
      console.error('Provider reviews subscription error:', err);
      onError?.(err);
    }
  );
}

export async function createReview(input: {
  userId: string;
  authorName: string;
  therapistId: string;
  rating: number;
  comment: string;
}): Promise<Review> {
  const reviewId = makeSafeId('rv');
  const path = `reviews/${reviewId}`;
  const clean = {
    userId: input.userId,
    authorName: input.authorName.trim().slice(0, 60) || 'Mteja',
    therapistId: input.therapistId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    rating: Math.max(1, Math.min(5, Math.round(input.rating))),
    comment: input.comment.trim().slice(0, 300),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reviews', reviewId), clean);
    return {
      id: reviewId,
      userId: clean.userId,
      authorName: clean.authorName,
      therapistId: clean.therapistId,
      rating: clean.rating,
      comment: clean.comment,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteReviewInDb(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Firestore: Safety & Problem Reports
function mapReportDoc(id: string, data: Record<string, unknown>): ProblemReport {
  const status: ReportStatus =
    data.status === 'Inashughulikiwa' || data.status === 'Imetatuliwa'
      ? data.status
      : 'Imepokelewa';
  return {
    id,
    userId: String(data.userId || ''),
    reporterName: String(data.reporterName || 'Mteja'),
    therapistId: String(data.therapistId || ''),
    therapistName: String(data.therapistName || ''),
    category: String(data.category || 'Nyingine'),
    details: String(data.details || ''),
    status,
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function createProblemReport(input: {
  userId: string;
  reporterName: string;
  therapistId: string;
  therapistName: string;
  category: string;
  details: string;
}): Promise<ProblemReport> {
  const reportId = makeSafeId('rp');
  const path = `reports/${reportId}`;
  const clean = {
    userId: input.userId,
    reporterName: input.reporterName.trim().slice(0, 60) || 'Mteja',
    therapistId: input.therapistId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    therapistName: input.therapistName.trim().slice(0, 60) || 'Mtaalamu',
    category: input.category.trim().slice(0, 80) || 'Nyingine',
    details: input.details.trim().slice(0, 500),
    status: 'Imepokelewa' as ReportStatus,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reports', reportId), clean);
    return {
      id: reportId,
      userId: clean.userId,
      reporterName: clean.reporterName,
      therapistId: clean.therapistId,
      therapistName: clean.therapistName,
      category: clean.category,
      details: clean.details,
      status: clean.status,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listMyReports(uid: string): Promise<ProblemReport[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReportDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    console.warn('Reports query error:', error);
    return [];
  }
}

export async function listAllReports(): Promise<ProblemReport[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReportDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllReportsForAdmin(
  onUpdate: (reports: ProblemReport[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'reports'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapReportDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (err) => {
      console.error('Admin reports subscription error:', err);
      onError?.(err);
    }
  );
}

export async function updateReportStatusInDb(
  reportId: string,
  status: ReportStatus
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReportInDb(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Firestore: Persistent Real-Time Conversations & Messages (Client <-> Provider <-> Admin)
function mapConversationDoc(id: string, data: Record<string, unknown>): Conversation {
  const lastSenderRole =
    data.lastSenderRole === 'therapist' || data.lastSenderRole === 'system'
      ? data.lastSenderRole
      : 'client';
  return {
    id,
    conversationId: String(data.conversationId || id),
    clientId: String(data.clientId || ''),
    clientName: String(data.clientName || 'Mteja'),
    therapistId: String(data.therapistId || ''),
    therapistName: String(data.therapistName || ''),
    lastMessage: String(data.lastMessage || ''),
    lastSenderId: String(data.lastSenderId || ''),
    lastSenderRole,
    unreadByProvider: Boolean(data.unreadByProvider),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function ensureConversation(input: {
  clientId: string;
  clientName: string;
  therapistId: string;
  therapistName: string;
}): Promise<string> {
  const convId = makeConversationId(input.therapistId, input.clientId);
  const path = `conversations/${convId}`;
  const ref = doc(db, 'conversations', convId);
  try {
    let exists = false;
    try {
      const snap = await getDoc(ref);
      exists = snap.exists();
    } catch (readErr) {
      // If reading a not-yet-created doc is rejected, attempt creating it directly
      console.warn('Conversation existence check failed, attempting create:', readErr);
      exists = false;
    }

    if (!exists) {
      await setDoc(ref, {
        conversationId: convId,
        clientId: input.clientId,
        clientName: input.clientName.trim().slice(0, 60) || 'Mteja',
        therapistId: input.therapistId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
        therapistName: input.therapistName.trim().slice(0, 60) || 'Mtaalamu',
        lastMessage:
          'Mazungumzo yameanzishwa. Tafadhali zingatia sheria za usalama za MassaCare Tz.',
        lastSenderId: 'system',
        lastSenderRole: 'system',
        unreadByProvider: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await setDoc(doc(db, 'conversations', convId, 'messages', makeSafeId('sys')), {
          senderId: 'system',
          senderName: 'MassaCare Tz Usalama',
          role: 'system',
          text: 'Mazungumzo haya ni ya kitaalamu pekee. Usitume namba ya simu/WhatsApp, PIN, au maelezo ya kadi ya benki.',
          createdAt: serverTimestamp(),
        });
      } catch (sysErr) {
        console.warn('Initial safety note skipped:', sysErr);
      }
    }
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendConversationMessage(input: {
  conversationId: string;
  senderId: string;
  senderName: string;
  role: 'client' | 'therapist';
  text: string;
}): Promise<void> {
  const trimmed = input.text.trim().slice(0, 500);
  if (!trimmed) return;
  const convRef = doc(db, 'conversations', input.conversationId);
  const msgId = makeSafeId('msg');
  const msgRef = doc(db, 'conversations', input.conversationId, 'messages', msgId);
  try {
    await setDoc(msgRef, {
      senderId: input.senderId,
      senderName: input.senderName.trim().slice(0, 60) || 'Mteja',
      role: input.role,
      text: trimmed,
      createdAt: serverTimestamp(),
    });
    try {
      await updateDoc(convRef, {
        lastMessage: trimmed,
        lastSenderId: input.senderId,
        lastSenderRole: input.role,
        unreadByProvider: input.role === 'client',
        updatedAt: serverTimestamp(),
      });
    } catch (updateErr) {
      console.warn('Conversation summary update skipped:', updateErr);
    }

    if (UNSAFE_PAYMENT_PATTERN.test(trimmed)) {
      try {
        await setDoc(
          doc(db, 'conversations', input.conversationId, 'messages', makeSafeId('sys')),
          {
            senderId: 'system',
            senderName: 'MassaCare Tz Usalama',
            role: 'system',
            text: 'Tahadhari ya Usalama: Tafadhali usishiriki PIN, OTP, au neno la siri la benki/M-Pesa kupitia chat.',
            createdAt: serverTimestamp(),
          }
        );
      } catch (warnErr) {
        console.warn('Safety warning skipped:', warnErr);
      }
    } else if (CONTACT_SHARE_PATTERN.test(trimmed)) {
      try {
        await setDoc(
          doc(db, 'conversations', input.conversationId, 'messages', makeSafeId('sys')),
          {
            senderId: 'system',
            senderName: 'MassaCare Tz Usalama',
            role: 'system',
            text: 'Tahadhari: Usitume namba ya simu au WhatsApp. Kwa usalama wako, endelea na mazungumzo hapa kwenye MassaCare Tz pekee.',
            createdAt: serverTimestamp(),
          }
        );
      } catch (warnErr) {
        console.warn('Contact warning skipped:', warnErr);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${input.conversationId}/messages/${msgId}`);
  }
}

export async function postSystemMessageToConversation(
  conversationId: string,
  text: string
): Promise<void> {
  const clean = text.trim().slice(0, 500);
  if (!clean) return;
  try {
    await setDoc(doc(db, 'conversations', conversationId, 'messages', makeSafeId('sys')), {
      senderId: 'system',
      senderName: 'MassaCare Tz Usalama',
      role: 'system',
      text: clean,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not post system note:', error);
  }
}

export async function markConversationReadByProvider(
  conversationId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      unreadByProvider: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not mark conversation read:', error);
  }
}

export function subscribeConversationMessages(
  conversationId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'conversations', conversationId, 'messages'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const msgs: ChatMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          const role: 'client' | 'therapist' | 'system' =
            data.role === 'therapist' || data.role === 'system' ? data.role : 'client';
          return {
            id: d.id,
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || 'Mteja'),
            role,
            text: String(data.text || ''),
            ts: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => a.ts - b.ts);
      onUpdate(msgs);
    },
    (err) => {
      console.error('Messages subscription error:', err);
      onError?.(err);
    }
  );
}

export function subscribeProviderConversations(
  providerId: string,
  onUpdate: (conversations: Conversation[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const safeId = providerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const q = query(
    collection(db, 'conversations'),
    where('therapistId', '==', safeId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapConversationDoc(d.id, d.data() as Record<string, unknown>))
        .filter((c) => c.therapistId === safeId && c.therapistId !== ADMIN_REVIEW_THERAPIST_ID)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(list);
    },
    (err) => {
      console.error('Provider conversations subscription error:', err);
      onError?.(err);
    }
  );
}

export function subscribeAllConversationsForAdmin(
  onUpdate: (conversations: Conversation[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'conversations'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapConversationDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(list);
    },
    (err) => {
      console.error('Admin conversations subscription error:', err);
      onError?.(err);
    }
  );
}

export function subscribeClientConversations(
  clientId: string,
  onUpdate: (conversations: Conversation[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations'),
    where('clientId', '==', clientId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapConversationDoc(d.id, d.data() as Record<string, unknown>))
        .filter((c) => c.therapistId !== ADMIN_REVIEW_THERAPIST_ID)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(list);
    },
    (err) => {
      console.warn('Client conversations subscription error:', err);
    }
  );
}

// =====================================================================
// Firestore: Service Provider Onboarding Profiles, Photos & Admin Approval
// =====================================================================
const ALLOWED_SPECIALTIES: Specialty[] = [
  'Swedish',
  'Deep Tissue',
  'Hot Stone',
  'Aromatherapy',
  'Sports',
];

function parseSpecialtiesString(raw: unknown): Specialty[] {
  const text = String(raw || '');
  const list = text
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is Specialty => ALLOWED_SPECIALTIES.includes(s as Specialty));
  return list.length > 0 ? Array.from(new Set(list)).slice(0, 5) : ['Swedish'];
}

function mapProviderProfileDoc(id: string, data: Record<string, unknown>): ProviderProfile {
  const statusRaw = String(data.status || 'draft');
  const status: ProviderApprovalStatus =
    statusRaw === 'pending' || statusRaw === 'approved' || statusRaw === 'rejected'
      ? statusRaw
      : 'draft';
  return {
    userId: String(data.userId || id),
    name: String(data.name || ''),
    title: String(data.title || ''),
    city: String(data.city || 'Dar es Salaam'),
    area: String(data.area || ''),
    bio: String(data.bio || ''),
    experienceYears: Math.max(0, Math.min(50, Number(data.experienceYears || 0))),
    languages: String(data.languages || 'Kiswahili'),
    studioAvailable: Boolean(data.studioAvailable),
    studioAddress: String(data.studioAddress || ''),
    homeService: Boolean(data.homeService),
    specialties: parseSpecialtiesString(data.specialties),
    primaryServiceName: String(data.primaryServiceName || 'Swedish Relaxation Massage'),
    priceFromTsh: Math.max(1000, Math.min(5000000, Number(data.priceFromTsh || 60000))),
    durationMin: Math.max(15, Math.min(300, Number(data.durationMin || 60))),
    extraServicesNote: String(data.extraServicesNote || ''),
    coverPhoto: String(data.coverPhoto || ''),
    photoCount: Math.max(0, Math.min(5, Number(data.photoCount || 0))),
    status,
    verified: Boolean(data.verified),
    adminNote: String(data.adminNote || ''),
    submittedAtMs: data.submittedAt ? toMillis(data.submittedAt) : undefined,
    approvedAtMs: data.approvedAt ? toMillis(data.approvedAt) : undefined,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapProviderPhotoDoc(id: string, data: Record<string, unknown>): ProviderPhoto {
  return {
    id: String(data.photoId || id),
    userId: String(data.userId || ''),
    caption: String(data.caption || ''),
    dataUrl: String(data.dataUrl || ''),
    isCover: Boolean(data.isCover),
    order: Number(data.order || 0),
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function getProviderProfile(userId: string): Promise<ProviderProfile | null> {
  const path = `providerProfiles/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'providerProfiles', userId));
    if (!snap.exists()) return null;
    return mapProviderProfileDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    console.warn(`Could not read ${path}:`, error);
    return null;
  }
}

export function subscribeMyProviderProfile(
  userId: string,
  onUpdate: (profile: ProviderProfile | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'providerProfiles', userId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapProviderProfileDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      console.warn('My provider profile subscription error:', err);
    }
  );
}

export interface SaveProviderProfileInput {
  userId: string;
  name: string;
  title: string;
  city: string;
  area: string;
  bio: string;
  experienceYears: number;
  languages: string;
  studioAvailable: boolean;
  studioAddress: string;
  homeService: boolean;
  specialties: Specialty[];
  primaryServiceName: string;
  priceFromTsh: number;
  durationMin: number;
  extraServicesNote: string;
  coverPhoto: string;
  photoCount: number;
  status: 'draft' | 'pending';
}

export async function saveProviderProfile(
  input: SaveProviderProfileInput
): Promise<ProviderProfile> {
  const path = `providerProfiles/${input.userId}`;
  const ref = doc(db, 'providerProfiles', input.userId);
  const specialtiesStr = (
    input.specialties.length > 0 ? input.specialties : ['Swedish']
  )
    .slice(0, 5)
    .join(', ')
    .slice(0, 120);

  const safeCover =
    input.coverPhoto.length <= 200000 &&
    (input.coverPhoto === '' ||
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input.coverPhoto))
      ? input.coverPhoto
      : '';

  const baseFields: Record<string, unknown> = {
    name: input.name.trim().slice(0, 60),
    title: input.title.trim().slice(0, 80),
    city: input.city.trim().slice(0, 40) || 'Dar es Salaam',
    area: input.area.trim().slice(0, 60),
    bio: input.bio.trim().slice(0, 600),
    experienceYears: Math.max(0, Math.min(50, Math.round(input.experienceYears || 0))),
    languages: input.languages.trim().slice(0, 60) || 'Kiswahili',
    studioAvailable: Boolean(input.studioAvailable),
    studioAddress: input.studioAddress.trim().slice(0, 160),
    homeService: Boolean(input.homeService),
    specialties: specialtiesStr,
    primaryServiceName: input.primaryServiceName.trim().slice(0, 80),
    priceFromTsh: Math.max(1000, Math.min(5000000, Math.round(input.priceFromTsh || 50000))),
    durationMin: Math.max(15, Math.min(300, Math.round(input.durationMin || 60))),
    extraServicesNote: input.extraServicesNote.trim().slice(0, 600),
    coverPhoto: safeCover,
    photoCount: Math.max(0, Math.min(5, Math.round(input.photoCount || 0))),
    status: input.status,
    verified: false,
    updatedAt: serverTimestamp(),
  };

  if (input.status === 'pending') {
    baseFields.submittedAt = serverTimestamp();
  }

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, baseFields);
      const existingData = existingSnap.data();
      return mapProviderProfileDoc(input.userId, {
        ...existingData,
        ...baseFields,
        adminNote: String(existingData.adminNote || ''),
        createdAt: existingData.createdAt,
        updatedAt: Timestamp.now(),
        submittedAt: input.status === 'pending' ? Timestamp.now() : existingData.submittedAt,
      });
    } else {
      const createPayload = {
        ...baseFields,
        userId: input.userId,
        adminNote: '',
        createdAt: serverTimestamp(),
      };
      await setDoc(ref, createPayload);
      return mapProviderProfileDoc(input.userId, {
        ...createPayload,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        submittedAt: input.status === 'pending' ? Timestamp.now() : undefined,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listAllProviderProfiles(): Promise<ProviderProfile[]> {
  const path = 'providerProfiles';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapProviderProfileDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => {
        const rank = (s: ProviderApprovalStatus) =>
          s === 'pending' ? 0 : s === 'rejected' ? 1 : s === 'draft' ? 2 : 3;
        if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
        return (b.submittedAtMs || b.updatedAtMs) - (a.submittedAtMs || a.updatedAtMs);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllProviderProfilesForAdmin(
  onUpdate: (profiles: ProviderProfile[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'providerProfiles'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapProviderProfileDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          const rank = (s: ProviderApprovalStatus) =>
            s === 'pending' ? 0 : s === 'rejected' ? 1 : s === 'draft' ? 2 : 3;
          if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
          return (b.submittedAtMs || b.updatedAtMs) - (a.submittedAtMs || a.updatedAtMs);
        });
      onUpdate(list);
    },
    (err) => {
      console.error('Admin providerProfiles subscription error:', err);
      onError?.(err);
    }
  );
}

export async function listApprovedProviderProfiles(): Promise<ProviderProfile[]> {
  const path = 'providerProfiles';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'approved'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapProviderProfileDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.approvedAtMs || b.updatedAtMs) - (a.approvedAtMs || a.updatedAtMs));
  } catch (error) {
    console.warn('Approved providers query error:', error);
    return [];
  }
}

export async function adminReviewProviderProfile(
  targetUserId: string,
  targetName: string,
  decision: 'approved' | 'rejected' | 'pending',
  adminNote: string
): Promise<void> {
  const path = `providerProfiles/${targetUserId}`;
  const cleanNote = adminNote.trim().slice(0, 400);
  const updatePayload: Record<string, unknown> = {
    status: decision,
    verified: decision === 'approved',
    adminNote: cleanNote,
    updatedAt: serverTimestamp(),
  };
  if (decision === 'approved') {
    updatePayload.approvedAt = serverTimestamp();
  }
  try {
    await updateDoc(doc(db, 'providerProfiles', targetUserId), updatePayload);
    // Notify the provider inside their private Admin Review conversation
    try {
      const convId = await ensureConversation({
        clientId: targetUserId,
        clientName: targetName || 'Mtoa Huduma',
        therapistId: ADMIN_REVIEW_THERAPIST_ID,
        therapistName: 'Admin MassaCare Tz',
      });
      const noteText =
        decision === 'approved'
          ? `Hongera! Wasifu wako umethibitishwa na Admin na sasa unaonekana kwa wateja wote wa MassaCare Tz.${cleanNote ? ` Ujumbe: ${cleanNote}` : ''}`
          : decision === 'rejected'
            ? `Maombi yako yamerudishwa kwa marekebisho.${cleanNote ? ` Sababu: ${cleanNote}` : ' Tafadhali kagua taarifa na picha zako kisha utume tena.'}`
            : `Wasifu wako umerudishwa katika hali ya uhakiki.${cleanNote ? ` Maelezo: ${cleanNote}` : ''}`;
      await postSystemMessageToConversation(convId, noteText);
    } catch (msgErr) {
      console.warn('Could not post review decision note to chat:', msgErr);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listProviderPhotos(userId: string): Promise<ProviderPhoto[]> {
  const path = `providerProfiles/${userId}/photos`;
  try {
    const q = query(collection(db, 'providerProfiles', userId, 'photos'), limit(10));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapProviderPhotoDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (a.isCover === b.isCover ? a.order - b.order : a.isCover ? -1 : 1));
  } catch (error) {
    console.warn(`Could not list ${path}:`, error);
    return [];
  }
}

export async function uploadProviderPhoto(input: {
  userId: string;
  caption: string;
  dataUrl: string;
  isCover: boolean;
  order: number;
}): Promise<ProviderPhoto> {
  const photoId = makeSafeId('ph');
  const path = `providerProfiles/${input.userId}/photos/${photoId}`;
  const cleanCaption = input.caption.trim().slice(0, 80);
  const payload = {
    photoId,
    userId: input.userId,
    caption: cleanCaption,
    dataUrl: input.dataUrl,
    isCover: Boolean(input.isCover),
    order: Math.max(0, Math.min(10, Math.round(input.order))),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'providerProfiles', input.userId, 'photos', photoId), payload);
    return {
      id: photoId,
      userId: input.userId,
      caption: cleanCaption,
      dataUrl: input.dataUrl,
      isCover: payload.isCover,
      order: payload.order,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProviderPhoto(
  userId: string,
  photoId: string
): Promise<void> {
  const path = `providerProfiles/${userId}/photos/${photoId}`;
  try {
    await deleteDoc(doc(db, 'providerProfiles', userId, 'photos', photoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateProviderPhotoMeta(
  userId: string,
  photoId: string,
  updates: { caption?: string; isCover?: boolean; order?: number }
): Promise<void> {
  const path = `providerProfiles/${userId}/photos/${photoId}`;
  const clean: Record<string, unknown> = {};
  if (typeof updates.caption === 'string') {
    clean.caption = updates.caption.trim().slice(0, 80);
  }
  if (typeof updates.isCover === 'boolean') {
    clean.isCover = updates.isCover;
  }
  if (typeof updates.order === 'number') {
    clean.order = Math.max(0, Math.min(10, Math.round(updates.order)));
  }
  try {
    await updateDoc(doc(db, 'providerProfiles', userId, 'photos', photoId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =====================================================================
// Firestore: Admin Full CRUD (Edit/Add/Delete Providers, Chats & App CMS)
// =====================================================================
export async function adminSaveProviderProfile(input: {
  userId?: string;
  name: string;
  title: string;
  city: string;
  area: string;
  bio: string;
  experienceYears: number;
  languages: string;
  studioAvailable: boolean;
  studioAddress: string;
  homeService: boolean;
  specialties: Specialty[];
  primaryServiceName: string;
  priceFromTsh: number;
  durationMin: number;
  extraServicesNote: string;
  coverPhoto: string;
  photoCount: number;
  status: ProviderApprovalStatus;
  verified: boolean;
  adminNote: string;
}): Promise<ProviderProfile> {
  const targetId =
    input.userId && input.userId.trim()
      ? input.userId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : makeSafeId('prov');
  const path = `providerProfiles/${targetId}`;
  const ref = doc(db, 'providerProfiles', targetId);
  const specialtiesStr = (
    input.specialties.length > 0 ? input.specialties : ['Swedish']
  )
    .slice(0, 5)
    .join(', ')
    .slice(0, 120);

  const safeCover =
    input.coverPhoto.length <= 200000 &&
    (input.coverPhoto === '' ||
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(input.coverPhoto))
      ? input.coverPhoto
      : '';

  const baseFields: Record<string, unknown> = {
    name: input.name.trim().slice(0, 60),
    title: input.title.trim().slice(0, 80),
    city: input.city.trim().slice(0, 40) || 'Dar es Salaam',
    area: input.area.trim().slice(0, 60),
    bio: input.bio.trim().slice(0, 600),
    experienceYears: Math.max(0, Math.min(50, Math.round(input.experienceYears || 0))),
    languages: input.languages.trim().slice(0, 60) || 'Kiswahili',
    studioAvailable: Boolean(input.studioAvailable),
    studioAddress: input.studioAddress.trim().slice(0, 160),
    homeService: Boolean(input.homeService),
    specialties: specialtiesStr,
    primaryServiceName: input.primaryServiceName.trim().slice(0, 80),
    priceFromTsh: Math.max(1000, Math.min(5000000, Math.round(input.priceFromTsh || 50000))),
    durationMin: Math.max(15, Math.min(300, Math.round(input.durationMin || 60))),
    extraServicesNote: input.extraServicesNote.trim().slice(0, 600),
    coverPhoto: safeCover,
    photoCount: Math.max(0, Math.min(5, Math.round(input.photoCount || 0))),
    status: input.status,
    verified: input.status === 'approved' ? Boolean(input.verified) : false,
    adminNote: input.adminNote.trim().slice(0, 400),
    updatedAt: serverTimestamp(),
  };

  if (input.status === 'approved') {
    baseFields.approvedAt = serverTimestamp();
  }

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, baseFields);
      const existingData = existingSnap.data();
      return mapProviderProfileDoc(targetId, {
        ...existingData,
        ...baseFields,
        createdAt: existingData.createdAt,
        updatedAt: Timestamp.now(),
        approvedAt: input.status === 'approved' ? Timestamp.now() : existingData.approvedAt,
      });
    } else {
      const createPayload = {
        ...baseFields,
        userId: targetId,
        createdAt: serverTimestamp(),
      };
      await setDoc(ref, createPayload);
      return mapProviderProfileDoc(targetId, {
        ...createPayload,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteProviderProfile(userId: string): Promise<void> {
  const path = `providerProfiles/${userId}`;
  try {
    const photosSnap = await getDocs(
      query(collection(db, 'providerProfiles', userId, 'photos'), limit(20))
    );
    await Promise.all(photosSnap.docs.map((d) => deleteDoc(d.ref)));
    await deleteDoc(doc(db, 'providerProfiles', userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteConversationInDb(convId: string): Promise<void> {
  const path = `conversations/${convId}`;
  try {
    const msgsSnap = await getDocs(
      query(collection(db, 'conversations', convId, 'messages'), limit(200))
    );
    await Promise.all(msgsSnap.docs.map((d) => deleteDoc(d.ref)));
    await deleteDoc(doc(db, 'conversations', convId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapAppConfigDoc(data: Record<string, unknown>): AppConfig {
  return {
    heroTitle: String(data.heroTitle || DEFAULT_APP_CONFIG.heroTitle).slice(0, 120),
    heroSubtitle: String(data.heroSubtitle ?? DEFAULT_APP_CONFIG.heroSubtitle).slice(0, 240),
    safetyBannerSw: String(data.safetyBannerSw || DEFAULT_APP_CONFIG.safetyBannerSw).slice(0, 360),
    safetyBannerEn: String(data.safetyBannerEn ?? DEFAULT_APP_CONFIG.safetyBannerEn).slice(0, 360),
    adminPhoneDisplay: String(data.adminPhoneDisplay || DEFAULT_APP_CONFIG.adminPhoneDisplay).slice(0, 30),
    announcement: String(data.announcement || '').slice(0, 300),
    announcementActive: Boolean(data.announcementActive),
    citiesText: String(data.citiesText || DEFAULT_APP_CONFIG.citiesText).slice(0, 200),
    hiddenFeaturedIds: String(data.hiddenFeaturedIds || '').slice(0, 200),
    updatedAtMs: data.updatedAt ? toMillis(data.updatedAt) : undefined,
  };
}

export function subscribeAppConfig(onUpdate: (cfg: AppConfig) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'appConfig', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(DEFAULT_APP_CONFIG);
        return;
      }
      onUpdate(mapAppConfigDoc(snap.data() as Record<string, unknown>));
    },
    () => {
      onUpdate(DEFAULT_APP_CONFIG);
    }
  );
}

export async function saveAppConfig(cfg: AppConfig): Promise<void> {
  const path = 'appConfig/main';
  try {
    await setDoc(doc(db, 'appConfig', 'main'), {
      heroTitle: cfg.heroTitle.trim().slice(0, 120) || DEFAULT_APP_CONFIG.heroTitle,
      heroSubtitle: cfg.heroSubtitle.trim().slice(0, 240),
      safetyBannerSw:
        cfg.safetyBannerSw.trim().slice(0, 360) || DEFAULT_APP_CONFIG.safetyBannerSw,
      safetyBannerEn: cfg.safetyBannerEn.trim().slice(0, 360),
      adminPhoneDisplay:
        cfg.adminPhoneDisplay.trim().slice(0, 30) || DEFAULT_APP_CONFIG.adminPhoneDisplay,
      announcement: cfg.announcement.trim().slice(0, 300),
      announcementActive: Boolean(cfg.announcementActive),
      citiesText: cfg.citiesText.trim().slice(0, 200) || DEFAULT_APP_CONFIG.citiesText,
      hiddenFeaturedIds: cfg.hiddenFeaturedIds.trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
