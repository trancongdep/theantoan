/**
 * firebase-auth.js — Firebase Authentication (Google Sign-In) & Realtime Database
 * (Khóa phiên làm việc tránh 2 người sửa trùng 1 ảnh + Nhật ký hiệu chỉnh).
 * KHÔNG sử dụng Firestore.
 */
window.FirebaseService = (function () {
  let app = null;
  let auth = null;
  let db = null;
  let currentUser = null;
  let currentLockRef = null;

  function isConfigured() {
    const cfg = window.APP_CONFIG && window.APP_CONFIG.FIREBASE_CONFIG;
    return !!(cfg && cfg.apiKey && !cfg.apiKey.includes('REPLACE_WITH'));
  }

  function init(onAuthChange) {
    if (!isConfigured() || typeof firebase === 'undefined') {
      console.warn('Firebase chưa được cấu hình — chạy ở chế độ Demo/Local Admin.');
      currentUser = { email: window.APP_CONFIG.ADMIN_EMAIL, displayName: 'Local Admin', uid: 'local' };
      onAuthChange(currentUser);
      return;
    }
    app = firebase.apps.length ? firebase.app() : firebase.initializeApp(window.APP_CONFIG.FIREBASE_CONFIG);
    auth = firebase.auth();
    db = firebase.database();

    auth.onAuthStateChanged(user => {
      currentUser = user;
      onAuthChange(user);
    });
  }

  async function signInWithGoogle() {
    if (!auth) return currentUser;
    const provider = new firebase.auth.GoogleAuthProvider();
    const res = await auth.signInWithPopup(provider);
    return res.user;
  }

  async function signOut() {
    releaseLock();
    if (auth) await auth.signOut();
  }

  function getUserEmail() {
    return currentUser ? currentUser.email : '';
  }

  /**
   * Khóa bản ghi trên Firebase Realtime Database trong 5 phút để tránh 2 người sửa trùng.
   */
  async function acquireLock(recordId, onConflict) {
    releaseLock();
    if (!db || !currentUser || !recordId) return true;

    const safeId = recordId.replace(/[.#$/\[\]]/g, '_');
    const ns = (window.APP_CONFIG && window.APP_CONFIG.RTDB_NAMESPACE) || 'deheus_audit_2026';
    const ref = db.ref(`${ns}/locks/${safeId}`);
    const snap = await ref.once('value');
    const val = snap.val();
    const now = Date.now();

    if (val && val.uid !== currentUser.uid && val.expiresAt > now) {
      if (onConflict) onConflict(val.email);
      return false;
    }

    await ref.set({
      uid: currentUser.uid,
      email: currentUser.email,
      lockedAt: now,
      expiresAt: now + 5 * 60 * 1000
    });
    ref.onDisconnect().remove();
    currentLockRef = ref;
    return true;
  }

  function releaseLock() {
    if (currentLockRef) {
      currentLockRef.remove().catch(() => {});
      currentLockRef = null;
    }
  }

  async function logAudit(recordId, summary) {
    if (!db || !currentUser) return;
    const ns = (window.APP_CONFIG && window.APP_CONFIG.RTDB_NAMESPACE) || 'deheus_audit_2026';
    await db.ref(`${ns}/audit_logs`).push({
      recordId: recordId,
      email: currentUser.email,
      summary: summary,
      timestamp: Date.now()
    });
  }

  return {
    init,
    signInWithGoogle,
    signOut,
    getUserEmail,
    acquireLock,
    releaseLock,
    logAudit
  };
})();
