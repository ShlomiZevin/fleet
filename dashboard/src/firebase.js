import { initializeApp } from 'firebase/app';
import { getFirestore, collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';

const app = initializeApp({
  apiKey: 'AIzaSyB90ncysHNU-fqHfe9dEudVR2sweXQGM90',
  authDomain: 'boostmind-b052c.firebaseapp.com',
  projectId: 'boostmind-b052c',
});

export const db = getFirestore(app);
export const sessionsCol = collection(db, 'fleet_sessions');

export function watchSessions(cb) {
  return onSnapshot(sessionsCol, (snap) => {
    const rows = [];
    snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
    cb(rows);
  });
}

export function archiveSession(id) {
  return updateDoc(doc(db, 'fleet_sessions', id), { archived: true, updatedAt: Date.now() });
}

// Edit any session-set value from the dashboard.
export function updateSession(id, patch) {
  return updateDoc(doc(db, 'fleet_sessions', id), { ...patch, updatedAt: Date.now() });
}
