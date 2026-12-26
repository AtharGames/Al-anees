// بديل Firebase في الاختبار: لا أحد مسجّل الدخول، وكل قراءة أو كتابة تفشل كأن الاتصال مقطوع.
// به لا يلمس الاختبار بيانات القراء أبداً. إن استورد backend.js دالة جديدة من Firebase فأضفها هنا.
const off = async () => { throw Object.assign(new Error("offline (test)"), { code: "unavailable" }); };
const none = () => ({});
class Provider { setCustomParameters() {} addScope() {} static credential() { return {}; } }
export const initializeApp = none, getAuth = () => ({ currentUser: null }), initializeFirestore = none, persistentLocalCache = none,
  persistentMultipleTabManager = none, doc = none, collection = none, query = none, where = none, limit = none, arrayUnion = none, arrayRemove = none, serverTimestamp = none, onSnapshot = () => () => {},
  onAuthStateChanged = (_a, cb) => { setTimeout(() => cb(null)); return () => {}; }, getRedirectResult = async () => null, signOut = async () => {},
  writeBatch = () => ({ set() {}, update() {}, delete() {}, commit: off }),
  createUserWithEmailAndPassword = off, signInWithEmailAndPassword = off, updatePassword = off, reauthenticateWithCredential = off, signInWithPopup = off,
  signInWithRedirect = off, sendPasswordResetEmail = off, getDoc = off, setDoc = off, updateDoc = off, deleteDoc = off, getDocs = off, runTransaction = off,
  getCountFromServer = off, EmailAuthProvider = Provider, GoogleAuthProvider = Provider;
