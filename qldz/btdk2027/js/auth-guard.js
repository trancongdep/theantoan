// Auth Guard: Google Sign-In + kiểm tra phân quyền /invites
window.AuthGuard = (() => {
  let currentUser = { email: "deptc.gvatvsld@gmail.com", role: "ADMIN", name: "Super Admin (Demo)" };

  function encodeEmail(email) {
    return (email || "").toLowerCase().replace(/\./g, ",");
  }

  function init(onReady) {
    if (window.APP_CONFIG.demoMode || !window.firebase?.apps?.length) {
      renderUserBadge();
      onReady(currentUser);
      return;
    }

    firebase.auth().onAuthStateChanged(async (user) => {
      if (!user) {
        currentUser = null;
        renderUserBadge();
        onReady(null);
        return;
      }
      const email = (user.email || "").toLowerCase();
      let role = "THI_CONG";
      if (email === window.APP_CONFIG.superAdminEmail) {
        role = "ADMIN";
      } else {
        const snap = await firebase.database().ref(`invites/${encodeEmail(email)}`).once("value");
        const val = snap.val();
        if (!val) {
          alert("Tài khoản chưa được cấp quyền trong /invites. Vui lòng liên hệ ADMIN.");
          await firebase.auth().signOut();
          return;
        }
        role = val.role || "THI_CONG";
      }
      currentUser = { email, role, name: user.displayName || email };
      renderUserBadge();
      onReady(currentUser);
    });
  }

  function signIn() {
    if (window.APP_CONFIG.demoMode) {
      alert("Đang chạy ở chế độ Demo Local (chưa cấu hình Firebase).");
      return;
    }
    const provider = new firebase.auth.GoogleAuthProvider();
    firebase.auth().signInWithPopup(provider);
  }

  function signOut() {
    if (!window.APP_CONFIG.demoMode && window.firebase?.auth) {
      firebase.auth().signOut();
    }
  }

  function renderUserBadge() {
    const el = document.getElementById("userBadge");
    if (!el) return;
    if (!currentUser) {
      el.innerHTML = `<button class="btn btn-sm btn-light" onclick="AuthGuard.signIn()"><i class="bi bi-google"></i> Đăng nhập</button>`;
    } else {
      el.innerHTML = `<span class="badge bg-light text-dark me-2">${currentUser.role}</span><span class="text-white small d-none d-md-inline">${currentUser.email}</span>`;
    }
  }

  function canSync() {
    return currentUser && ["ADMIN", "TO_TRUONG", "TO_PHO", "CBKT"].includes(currentUser.role);
  }

  return { init, signIn, signOut, canSync, getUser: () => currentUser };
})();
