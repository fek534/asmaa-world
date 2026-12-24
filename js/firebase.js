import { FIREBASE_CONFIG, FIREBASE_VERSION, IS_MOCK } from './config.js';

const sdk = (name) => import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-${name}.js`);

const withTimeout = (promise, ms = 8000) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('timeout')), ms);
  promise.then(resolve, reject).finally(() => clearTimeout(timer));
});

function createMock() {
  const USER = 'asmaa:user';
  const profileKey = (uid) => `asmaa:profile:${uid}`;
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('asmaa-world') : null;
  let listener = () => {};
  if (channel) channel.onmessage = () => listener(read(USER));

  const setUser = (user) => {
    try {
      if (user) localStorage.setItem(USER, JSON.stringify(user));
      else localStorage.removeItem(USER);
    } catch (e) { console.warn(e); }
    listener(user);
    channel?.postMessage('auth');
  };

  return {
    onUser(fn) { listener = fn; fn(read(USER)); },
    async signIn(address) {
      const email = address.trim().toLowerCase();
      setUser({ uid: `mock-${email}`, email, name: email.split('@')[0] });
    },
    async signOut() { setUser(null); },
    async loadProfile(uid) { return read(profileKey(uid)); },
    async saveProfile(uid, data) { localStorage.setItem(profileKey(uid), JSON.stringify(data)); },
    async serverNow() { return Date.now(); }
  };
}

async function createReal() {
  const [app, auth, fs] = await Promise.all([sdk('app'), sdk('auth'), sdk('firestore')]);
  const firebase = app.initializeApp(FIREBASE_CONFIG);
  const authentication = auth.getAuth(firebase);
  const db = fs.getFirestore(firebase);
  const rt = FIREBASE_CONFIG.databaseURL ? await sdk('database') : null;
  const rtdb = rt ? rt.getDatabase(firebase) : null;

  // إعادة الاتصال تجبر Firebase على حساب فرق التوقيت من جديد
  function rtdbNow() {
    rt.goOffline(rtdb);
    rt.goOnline(rtdb);
    return new Promise((resolve, reject) => {
      let stop = () => {};
      const timer = setTimeout(() => { stop(); reject(new Error('timeout')); }, 8000);
      stop = rt.onValue(rt.ref(rtdb, '.info/connected'), (snap) => {
        if (!snap.val()) return;
        clearTimeout(timer);
        queueMicrotask(() => stop());
        rt.onValue(rt.ref(rtdb, '.info/serverTimeOffset'),
          (offset) => resolve(Date.now() + offset.val()), { onlyOnce: true });
      });
    });
  }

  async function firestoreNow(uid) {
    const ref = fs.doc(db, 'serverTime', uid);
    const started = performance.now();
    await withTimeout(fs.setDoc(ref, { t: fs.serverTimestamp() }));
    const snap = await withTimeout(fs.getDocFromServer(ref));
    return snap.data().t.toMillis() + (performance.now() - started) / 2;
  }

  return {
    onUser(fn) {
      auth.onAuthStateChanged(authentication, (u) =>
        fn(u ? { uid: u.uid, email: u.email, name: u.displayName } : null));
    },
    signIn() { return auth.signInWithPopup(authentication, new auth.GoogleAuthProvider()); },
    signOut() { return auth.signOut(authentication); },
    async loadProfile(uid) {
      const snap = await withTimeout(fs.getDoc(fs.doc(db, 'users', uid)));
      return snap.exists() ? snap.data() : null;
    },
    saveProfile(uid, data) { return withTimeout(fs.setDoc(fs.doc(db, 'users', uid), data)); },
    serverNow: (uid) => (rtdb ? rtdbNow() : firestoreNow(uid))
  };
}

export const createBackend = async () => (IS_MOCK ? createMock() : createReal());
