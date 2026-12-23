import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

function clip(val: unknown, max: number): string {
  return typeof val === 'string' ? val.trim().slice(0, max) : '';
}

function sanitizePayload<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    out[k] = v;
  }
  return out;
}

export async function fetchOwnedCollection<T>(
  collectionName: string,
  ownerId: string,
  maxItems = 50
): Promise<T[]> {
  try {
    const q = query(
      collection(db, collectionName),
      where('ownerId', '==', ownerId),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, collectionName);
  }
}

export async function createOwnedDoc(
  collectionName: string,
  ownerId: string,
  data: Record<string, unknown>
): Promise<string> {
  try {
    const payload = sanitizePayload({
      ...data,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const ref = await addDoc(collection(db, collectionName), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, collectionName);
  }
}

export async function updateOwnedDoc(
  collectionName: string,
  docId: string,
  ownerId: string,
  existingCreatedAt: unknown,
  patch: Record<string, unknown>
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    const payload = sanitizePayload({
      ...patch,
      ownerId,
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, collectionName, docId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function patchOwnedFields(
  collectionName: string,
  docId: string,
  patch: Record<string, unknown>
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await updateDoc(doc(db, collectionName, docId), {
      ...sanitizePayload(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteOwnedDoc(collectionName: string, docId: string): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  photoURL?: string
) {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email: clip(email, 200),
        displayName: clip(displayName || 'Workspace Owner', 120),
        photoURL: clip(photoURL || '', 500),
        workspaceName: 'Cadence Studio',
        role: 'owner',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function getWorkspaceMeta(uid: string) {
  const path = `workspaces/${uid}`;
  try {
    const ref = doc(db, 'workspaces', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Record<string, unknown>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveWorkspaceMeta(
  uid: string,
  data: { name: string; seedCompleted: boolean; autoPilotEnabled: boolean },
  exists: boolean
) {
  const path = `workspaces/${uid}`;
  try {
    const ref = doc(db, 'workspaces', uid);
    if (exists) {
      await updateDoc(ref, {
        name: clip(data.name, 120),
        seedCompleted: data.seedCompleted,
        autoPilotEnabled: data.autoPilotEnabled,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        name: clip(data.name, 120),
        seedCompleted: data.seedCompleted,
        autoPilotEnabled: data.autoPilotEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
