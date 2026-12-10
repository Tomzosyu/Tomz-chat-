/* TOMZ CHAT — Firebase connection + authentication (Phase 2). */
const TomzFirebase = (() => {
  const configured = typeof firebaseConfig !== "undefined" && firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_");
  let auth = null, db = null;
  if (configured) { firebase.initializeApp(firebaseConfig); auth = firebase.auth(); db = firebase.firestore(); }

  // Firebase Auth needs an email, so "adish" becomes a private internal address.
  const toEmail = u => `${u}.tomz.io@users.tomz-chat.local`;
  const fullName = u => `${u}.tomz.io`;

  const messages = {
    "auth/email-already-in-use": "That username is already taken. Try another one.",
    "auth/user-not-found": "Wrong username or password.",
    "auth/wrong-password": "Wrong username or password.",
    "auth/invalid-credential": "Wrong username or password.",
    "auth/invalid-login-credentials": "Wrong username or password.",
    "auth/weak-password": "Password is too weak. Use at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/network-request-failed": "Network error. Check your internet connection.",
    "auth/operation-not-allowed": "Email/Password sign-in is not enabled in your Firebase project (see README, step 3).",
    "auth/invalid-api-key": "The Firebase API key in config.js is invalid."
  };
  const friendly = e => messages[e.code] || "Something went wrong (" + (e.code || e.message) + ").";

  async function register(username, password) {
    const cred = await auth.createUserWithEmailAndPassword(toEmail(username), password);
    await cred.user.updateProfile({ displayName: username });
    return cred.user;
  }
  async function login(username, password, remember) {
    await auth.setPersistence(remember ? firebase.auth.Auth.Persistence.LOCAL : firebase.auth.Auth.Persistence.SESSION);
    return (await auth.signInWithEmailAndPassword(toEmail(username), password)).user;
  }
  const logout = () => auth.signOut();
  const onChange = cb => auth.onAuthStateChanged(cb);
  const usernameOf = user => (user.email || "").split("@")[0];

  const TS = () => firebase.firestore.FieldValue.serverTimestamp();

  // Creates the profile + claims the username the first time an account logs in.
  async function ensureProfile(user) {
    const ref = db.collection("users").doc(user.uid), snap = await ref.get();
    if (snap.exists) return snap.data();
    const u = usernameOf(user), batch = db.batch();
    batch.set(db.collection("usernames").doc(u), { uid: user.uid });
    batch.set(ref, { username: u, displayName: user.displayName || u, avatar: "", createdAt: TS() });
    await batch.commit();
    return (await ref.get()).data();
  }
  const saveProfile = (uid, changes) => db.collection("users").doc(uid).update(changes);
  const settingsRef = uid => db.collection("users").doc(uid).collection("private").doc("settings");
  const loadSettings = async uid => { const s = await settingsRef(uid).get(); return s.exists ? s.data() : null; };
  const saveSettings = (uid, data) => settingsRef(uid).set(data);
  const currentUid = () => (auth && auth.currentUser ? auth.currentUser.uid : null);

  return { ensureProfile, saveProfile, loadSettings, saveSettings, currentUid, configured, register, login, logout, onChange, friendly, fullName, usernameOf };
})();
