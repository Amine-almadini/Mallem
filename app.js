/*
 * Maallem main application.
 *
 * The original vanilla HTML/CSS/JS + Firebase architecture is preserved.
 * Identity is backed by Firebase Authentication. localStorage is only a
 * non-authoritative cache and never proof of authorization.
 */

let db = null;
let auth = null;
let firebaseReady = false;
let firebaseLoading = null;
let fb = null;
let authFb = null;
let initialAuthPromise = null;
let syncInterval = null;
let pendingRegistrationPassword = "";
let authListenerBound = false;

const firebaseConfig = window.MALLEM_FIREBASE_CONFIG;
const USERS_COLLECTION = "users";
const REQUESTS_COLLECTION = "requests";
const BLACKLIST_COLLECTION = "blacklist";

const WHATSAPP_DIPLOMA_NUMBER = "212717366507";
const LANG_KEY = "mallem_lang";
const SESSION_CACHE_KEY = "mallem_user";
const LEGACY_CLIENT_KEY = "mallem_client";
const LEGACY_SKIP_MIGRATION_KEY = "mallem_skip_migration";

const RESERVED_USERNAMES = new Set([
  "admin", "administrateur", "administrator", "root", "support",
  "mallem", "system", "moderator", "moderateur"
]);

const LANGUAGES = { ar: "العربية", fr: "Français", en: "English" };

const TRANSLATIONS = {
  welcomeTitle: { ar: "منصة معلم", fr: "Plateforme Mallem", en: "Mallem Platform" },
  welcomeSub: {
    ar: "أنشئ حسابك أو سجّل الدخول للعثور على حرفي موثوق في مدينتك.",
    fr: "Créez votre compte ou connectez-vous pour trouver un artisan de confiance dans votre ville.",
    en: "Create your account or sign in to find a trusted craftsman in your city."
  },
  welcomeEyebrow: {
    ar: "حرفيون موثوقون في كل المغرب",
    fr: "Artisans de confiance au Maroc",
    en: "Trusted craftsmen across Morocco"
  },
  clientLabel: { ar: "زبون", fr: "Client", en: "Client" },
  clientDesc: { ar: "ابحث عن حرفي مناسب", fr: "Trouver un artisan", en: "Find a craftsman" },
  proLabel: { ar: "حرفي", fr: "Artisan", en: "Craftsman" },
  proDesc: { ar: "سجل لحسابك المهني", fr: "Accéder à mon compte", en: "Access my account" },
  clientLoginTitle: { ar: "تسجيل دخول الزبون", fr: "Connexion Client", en: "Client Login" },
  craftsmanGateTitle: { ar: "بوابة الحرفي", fr: "Portail Artisan", en: "Craftsman Portal" },
  craftsmanGateLogin: { ar: "عندي حساب", fr: "J'ai un compte", en: "I have an account" },
  craftsmanGateRegister: { ar: "إنشاء حساب", fr: "Créer un compte", en: "Create account" },
  loginTitle: { ar: "تسجيل دخول الحرفي", fr: "Connexion Artisan", en: "Craftsman Login" },
  loginBtn: { ar: "دخول", fr: "Connexion", en: "Login" },
  registerTitle: { ar: "تسجيل حساب حرفي", fr: "Inscription Artisan", en: "Craftsman Registration" },
  registerClientTitle: { ar: "إنشاء حساب زبون", fr: "Créer un compte client", en: "Create client account" },
  nextBtn: { ar: "متابعة", fr: "Suivant", en: "Next" },
  createBtn: { ar: "إنشاء الحساب", fr: "Créer le compte", en: "Create account" },
  usernameLabel: { ar: "اسم المستخدم", fr: "Nom d'utilisateur", en: "Username" },
  passwordLabel: { ar: "كلمة المرور", fr: "Mot de passe", en: "Password" },
  confirmPasswordLabel: { ar: "تأكيد كلمة المرور", fr: "Confirmer le mot de passe", en: "Confirm password" },
  fullNameLabel: { ar: "الاسم الكامل", fr: "Nom complet", en: "Full name" },
  phoneLabel: { ar: "رقم الهاتف", fr: "Téléphone", en: "Phone" },
  cityLabel: { ar: "المدينة", fr: "Ville", en: "City" },
  whatsappLabel: { ar: "واتساب", fr: "WhatsApp", en: "WhatsApp" },
  jobLabel: { ar: "الحرفة", fr: "Métier", en: "Job" },
  addressLabel: { ar: "العنوان", fr: "Adresse", en: "Address" },
  searchPlaceholder: { ar: "اكتب اسم حرفي أو حرفة...", fr: "Rechercher un artisan...", en: "Search a craftsman..." },
  cityFilterPlaceholder: { ar: "اختر المدينة", fr: "Choisir la ville", en: "Choose city" },
  jobFilterLabel: { ar: "الحرفة", fr: "Métier", en: "Job" },
  allCities: { ar: "كل المدن", fr: "Toutes les villes", en: "All cities" },
  allJobs: { ar: "الكل", fr: "Tous", en: "All" },
  clearBtn: { ar: "مسح", fr: "Effacer", en: "Clear" },
  callBtn: { ar: "اتصال", fr: "Appeler", en: "Call" },
  whatsappBtn: { ar: "واتساب", fr: "WhatsApp", en: "WhatsApp" },
  requestBtn: { ar: "إنشاء طلب", fr: "Demander", en: "Request" },
  viewProfile: { ar: "عرض الملف", fr: "Voir le profil", en: "View profile" },
  navHome: { ar: "الرئيسية", fr: "Accueil", en: "Home" },
  navFav: { ar: "المفضلة", fr: "Favoris", en: "Favorites" },
  navHistory: { ar: "السجل", fr: "Historique", en: "History" },
  navAccount: { ar: "الإعدادات", fr: "Paramètres", en: "Settings" },
  navRequests: { ar: "الطلبات", fr: "Demandes", en: "Requests" },
  navNotes: { ar: "دفتر الملاحظات", fr: "Notes", en: "Notes" },
  settingsTitle: { ar: "الإعدادات", fr: "Paramètres", en: "Settings" },
  accountSection: { ar: "الحساب", fr: "Compte", en: "Account" },
  languageSection: { ar: "اللغة", fr: "Langue", en: "Language" },
  editInfoBtn: { ar: "تعديل المعلومات", fr: "Modifier", en: "Edit info" },
  logoutBtn: { ar: "تسجيل الخروج", fr: "Déconnexion", en: "Logout" },
  deleteBtn: { ar: "حذف الحساب", fr: "Supprimer le compte", en: "Delete account" },
  saveBtn: { ar: "حفظ التعديلات", fr: "Enregistrer les modifications", en: "Save changes" },
  cancelBtn: { ar: "إلغاء", fr: "Annuler", en: "Cancel" },
  requestsTitle: { ar: "الطلبات", fr: "Demandes", en: "Requests" },
  notesTitle: { ar: "دفتر الملاحظات", fr: "Notes", en: "Notes" },
  emptyRequests: { ar: "لا توجد طلبات جديدة حالياً.", fr: "Aucune demande pour le moment.", en: "No requests yet." },
  saveNoteBtn: { ar: "حفظ الملاحظات", fr: "Enregistrer", en: "Save notes" },
  offlineBanner: {
    ar: "لا يوجد اتصال بالإنترنت. سيتم حفظ التغييرات المحلية فقط، وقد تتطلب العمليات الحساسة اتصالاً.",
    fr: "Connexion perdue. Les changements seront limités au stockage local.",
    en: "No connection. Changes are limited to local storage."
  },
  offlineReadOnly: {
    ar: "وضع عدم الاتصال: هذه نسخة محفوظة للقراءة فقط. لا يمكن تنفيذ أي عملية على الحساب أو الخادم حتى استعادة الاتصال وتسجيل الدخول.",
    fr: "Mode hors ligne : copie en lecture seule. Aucune opération de compte ou de serveur n'est possible avant la reconnexion.",
    en: "Offline mode: read-only cached copy. Account and server operations are unavailable until you reconnect."
  },
  offlineActionBlocked: {
    ar: "تتطلب هذه العملية اتصالاً آمناً بالخدمة. تحقق من الإنترنت وحاول مرة أخرى.",
    fr: "Cette opération nécessite une connexion sécurisée au service. Vérifiez votre connexion.",
    en: "This operation needs a secure connection to the service. Check your connection and try again."
  },
  proCard: { ar: "حرفي", fr: "Artisan", en: "Craftsman" },
  unverified: { ar: "غير موثق", fr: "Non vérifié", en: "Unverified" },
  pendingVerif: { ar: "قيد المراجعة", fr: "En attente", en: "Pending" },
  verified: { ar: "موثق", fr: "Vérifié", en: "Verified" },
  noResult: { ar: "لا توجد نتائج", fr: "Aucun résultat", en: "No results" },
  emptyFav: { ar: "لم تتم إضافة أي حرفي إلى المفضلة.", fr: "Aucun favori pour le moment.", en: "No favorites yet." },
  emptyHistory: { ar: "لم تتم مشاهدة أي حرفي من قبل.", fr: "Aucun historique.", en: "No history yet." },
  blockedTitle: { ar: "تم حظر حسابك", fr: "Votre compte a été bloqué", en: "Your account has been blocked" },
  blockedNoReason: { ar: "لم يتم تقديم سبب.", fr: "Aucune raison fournie.", en: "No reason provided." },
  filterToggle: { ar: "بحث وتصفية", fr: "Recherche et filtre", en: "Search & Filter" },
  recoverBtn: { ar: "استرجاع الحساب", fr: "Récupérer le compte", en: "Recover account" },
  blockedUser: { ar: "اسم المستخدم محظور", fr: "Nom d'utilisateur bloqué", en: "Username is blocked" },
  blockedUserSuggest: { ar: "اسم المستخدم محظور، جرب اسم مستخدم آخر", fr: "Nom d'utilisateur bloqué, essayez-en un autre", en: "Username is blocked, try another username" },
  backBtn: { ar: "رجوع", fr: "Retour", en: "Back" },
  searchBtn: { ar: "بحث", fr: "Rechercher", en: "Search" },
  availableTitle: { ar: "حرفيون في مدينتك", fr: "Artisans près de vous", en: "Craftsmen near you" },
  availableSub: { ar: "ابحث بالاسم أو الحرفة أو المدينة وتواصل مع الحرفي مباشرة.", fr: "Recherchez par nom, métier ou ville et contactez l'artisan directement.", en: "Search by name, trade or city and contact the craftsman directly." },
  verifiedLabel: { ar: "موثق", fr: "Vérifié", en: "Verified" },
  traditionalLabel: { ar: "تقليدي", fr: "Traditionnel", en: "Traditional" },
  newRating: { ar: "جديد", fr: "Nouveau", en: "New" },
  recommended: { ar: "موصى به", fr: "Recommandé", en: "Recommended" },
  reviewBtn: { ar: "تقييم وإرسال ملاحظات", fr: "Noter et envoyer un avis", en: "Rate & send feedback" },
  forgotPassword: { ar: "نسيت كلمة المرور؟", fr: "Mot de passe oublié ?", en: "Forgot password?" },
  haveAccount: { ar: "عندي حساب", fr: "J'ai un compte", en: "I have an account" },
  noAccount: { ar: "إنشاء حساب جديد", fr: "Créer un compte", en: "Create account" },
  loginRequired: { ar: "يرجى تسجيل الدخول للمتابعة.", fr: "Veuillez vous connecter pour continuer.", en: "Please sign in to continue." },
  securityNote: { ar: "حسابك محمي عبر Firebase Authentication.", fr: "Votre compte est protégé par Firebase Authentication.", en: "Your account is protected by Firebase Authentication." },
  showDiploma: { ar: "عندي دبلوم مهني وبغيت التحقق", fr: "J'ai un diplôme professionnel à vérifier", en: "I have a professional diploma to verify" },
  diplomaHelp: { ar: "أرسل صورة الدبلوم عبر واتساب ليتم التحقق منها. يجب أن يطابق الاسم الموجود في الدبلوم الاسم المدخل أعلاه.", fr: "Envoyez la photo du diplôme via WhatsApp. Le nom doit correspondre.", en: "Send the diploma photo via WhatsApp. The name must match." },
  sendDiploma: { ar: "إرسال صورة الدبلوم", fr: "Envoyer le diplôme", en: "Send diploma" },
  migrateTitle: { ar: "أمّن حسابك القديم", fr: "Sécurisez votre ancien compte", en: "Secure your old account" },
  migrateSub: {
    ar: "بيانات حسابك القديم محفوظة على هذا الجهاز. أنشئ اسم مستخدم وكلمة مرور لربطها بحساب Firebase آمن، دون فقدان معلوماتك.",
    fr: "Les données de votre ancien compte sont conservées sur cet appareil. Créez un identifiant et un mot de passe pour les relier à un compte Firebase sécurisé, sans perdre vos informations.",
    en: "Your old account data is stored on this device. Create a username and password to link it to a secure Firebase account without losing your information."
  },
  migrateBtn: { ar: "تأمين الحساب", fr: "Sécuriser le compte", en: "Secure account" },
  laterBtn: { ar: "لاحقاً", fr: "Plus tard", en: "Later" },
  loading: { ar: "جارٍ التحميل...", fr: "Chargement...", en: "Loading..." },
  feedbackHelp: { ar: "مساعدة وإرسال ملاحظات", fr: "Aide et commentaires", en: "Help & feedback" },
  accountSecured: { ar: "تم تأمين حسابك بنجاح.", fr: "Votre compte est sécurisé.", en: "Your account is secured." },
  pendingRequestsNote: { ar: "ملاحظاتك الخاصة على الطلب", fr: "Vos notes privées sur la demande", en: "Your private notes on the request" }
};

const memoryStore = {};

function t(key) {
  return TRANSLATIONS[key]?.[state.lang] || TRANSLATIONS[key]?.ar || key;
}

function setLang(code) {
  if (!LANGUAGES[code]) return;
  state.lang = code;
  save(LANG_KEY, code);
  applyLanguageAttributes();
  render();
}

function applyLanguageAttributes() {
  const code = LANGUAGES[state.lang] ? state.lang : "ar";
  document.documentElement.lang = code;
  document.documentElement.dir = code === "ar" ? "rtl" : "ltr";
}

function langSwitcher() {
  const codes = Object.keys(LANGUAGES);
  const current = state.lang;
  return `<div class="lang-switcher">
    <button class="lang-current" type="button" data-action="toggleLang" aria-haspopup="menu" aria-expanded="false">${current.toUpperCase()}</button>
    <div class="lang-dropdown" role="menu">
      ${codes.map(code => `<button type="button" role="menuitem" data-action="setLang" data-value="${code}" class="${code === current ? "active" : ""}">${LANGUAGES[code]}</button>`).join("")}
    </div>
  </div>`;
}

const state = {
  lang: loadLanguage(),
  screen: "welcome",
  role: "",
  user: null,
  cachedUser: normalizeUser(load(SESSION_CACHE_KEY, null)),
  legacyClient: load(LEGACY_CLIENT_KEY, null),
  users: load("mallem_users", []).map(normalizeUser).filter(Boolean),
  requests: [],
  favorites: [],
  history: [],
  notes: "",
  isOnline: navigator.onLine !== false,
  offlineSession: false,
  editingAccount: false,
  booting: true,
  firebaseUser: null,
  register: { step: 1, role: "", data: {} },
  filters: { city: "", job: "الكل", search: "" },
  filterOpen: false,
  blocked: null
};

if (!LANGUAGES[state.lang]) state.lang = "ar";
if (state.legacyClient && state.legacyClient.role !== "client") state.legacyClient = null;

const app = document.querySelector("#app");
const toastEl = document.querySelector("#toast");

const CITIES = Array.from(new Set([
  "أكادير", "أزيلال", "آسا", "أصيلة", "أزمور", "أرفود", "بني ملال",
  "بني انصار", "بنسليمان", "برشيد", "بركان", "بئر كندوز", "بيوكرى",
  "بوجدور", "بولمان", "بوزنيقة", "الداخلة", "الدار البيضاء", "الدريوش",
  "الفنيدق", "الفقيه بن صالح", "فاس", "فكيك", "غفساي", "جرادة",
  "الجديدة", "جماعة", "الحاجب", "الحسيمة", "الحوز", "الخميسات",
  "خنيفرة", "خريبكة", "القصر الكبير", "القنيطرة", "الرشيدية",
  "الريصاني", "العروي", "العرائش", "العيون", "اليوسفية", "المضيق",
  "المحمدية", "مراكش", "مريرت", "مرتيل", "مكناس", "مديونة",
  "ميدلت", "مولاي ادريس زرهون", "الناظور", "النواصر", "الرباط",
  "آسفي", "سلا", "صفرو", "الصخيرات", "السمارة", "سطات", "سيدي بنور",
  "سيدي إفني", "سيدي قاسم", "سيدي سليمان", "الصويرة", "تاونات",
  "تارودانت", "طرفاية", "طاطا", "تازة", "تمارة", "تنغير",
  "تيفلت", "تيزنيت", "طنجة", "تطوان", "تاوريرت", "وجدة",
  "وزان", "ورزازات", "زايو", "زاكورة", "أولاد تايمة", "ايت ملول",
  "إنزكان", "قلعة السراغنة", "شيشاوة", "شفشاون", "اشتوكة آيت باها",
  "قصبة تادلة", "بنجرير", "سيدي رحال", "إيموزار", "طانطان",
  "بويزكارن", "كلميم", "العيون الشرقية", "آسا الزاك", "أوسرد"
]));

const JOBS = Array.from(new Set([
  "بناء (بنّاي)", "سمسار", "زلايجي", "صباغ", "نجار خشب", "نجار ألمنيوم",
  "حداد", "جباص", "ديكور", "كهربائي (تريسيان)", "كهرباء صناعية",
  "بلومبي", "فتح المجاري", "زجاجي", "ألمنيوم", "إصلاح الأجهزة الإلكترونية",
  "تركيب كاميرات المراقبة", "أنظمة الإنذار", "نجار", "بستنة (جارديني)",
  "التنظيف", "نقل البضائع"
]));

const DEFAULT_JOB_FILTER = "الكل";

/* --------------------------------------------------------------------------
   Small helpers
   -------------------------------------------------------------------------- */
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path>',
  home: '<path d="m3 10 9-7 9 7"></path><path d="M5 9v11h14V9"></path><path d="M9 20v-6h6v6"></path>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"></path>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path><path d="M12 7v5l3 2"></path>',
  notes: '<path d="M6 3h9l4 4v14H6z"></path><path d="M14 3v5h5"></path><path d="M9 13h6M9 17h4"></path>',
  user: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
  phone: '<path d="M6.6 3h3l1.5 4-2 1.4a15 15 0 0 0 6.5 6.5l1.4-2 4 1.5v3A2.6 2.6 0 0 1 18.4 20 15.4 15.4 0 0 1 4 5.6 2.6 2.6 0 0 1 6.6 3Z"></path>',
  chat: '<path d="M21 12a8.5 8.5 0 0 1-12.7 7.3L3 21l1.7-5.3A8.5 8.5 0 1 1 21 12Z"></path><path d="M8.5 10.5h7M8.5 14h4"></path>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"></path><circle cx="12" cy="12" r="2.5"></circle>',
  filter: '<path d="M4 5h16l-6 7v5l-4 2v-7Z"></path>',
  close: '<path d="m6 6 12 12M18 6 6 18"></path>',
  wrench: '<path d="M14.5 6.5a4.5 4.5 0 0 0-6 5.8L3 18l3 3 5.7-5.5a4.5 4.5 0 0 0 5.8-6l-2.8 2.8-3-3Z"></path>',
  check: '<path d="m4 12 5 5L20 6"></path>',
  location: '<path d="M12 21s7-5.4 7-12a7 7 0 1 0-14 0c0 6.6 7 12 7 12Z"></path><circle cx="12" cy="9" r="2.5"></circle>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"></path>',
  logout: '<path d="M10 4H5v16h5"></path><path d="M14 8l4 4-4 4M8 12h10"></path>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"></path>',
  star: '<path d="m12 3 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9Z"></path>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z"></path><path d="m9 12 2 2 4-4"></path>',
  users: '<circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20a6.5 6.5 0 0 1 13 0"></path><path d="M16 5a3.2 3.2 0 0 1 0 6.2M17.5 14.5A5.5 5.5 0 0 1 21.5 20"></path>',
  starOutline: '<path d="m12 3 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9Z"></path>'
};

function icon(name, className = "") {
  const path = ICONS[name] || "";
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function esc(value) {
  return escapeHtml(value);
}

function load(key, fallback) {
  try {
    const raw = globalThis.localStorage?.getItem(key) ?? memoryStore[key];
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.error(`Could not read ${key} from local storage.`, error);
    return fallback;
  }
}

function save(key, value) {
  const raw = JSON.stringify(value);
  memoryStore[key] = raw;
  try {
    globalThis.localStorage?.setItem(key, raw);
  } catch (error) {
    console.error(`Could not save ${key} to local storage.`, error);
  }
}

function remove(key) {
  delete memoryStore[key];
  try {
    globalThis.localStorage?.removeItem(key);
  } catch (error) {
    console.error(`Could not remove ${key} from local storage.`, error);
  }
}

// The landing page historically stored a plain language code while the app
// stored JSON. Accept both formats so neither page overwrites the preference
// with an unreadable value.
function loadLanguage() {
  try {
    const raw = globalThis.localStorage?.getItem(LANG_KEY) ?? memoryStore[LANG_KEY];
    if (!raw) return "ar";
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === "string" ? parsed : "ar";
    } catch {
      return raw;
    }
  } catch (error) {
    console.warn("Could not read the language preference.", error);
    return "ar";
  }
}

function normalizeUsername(username) {
  return String(username || "").trim().toLowerCase();
}

function usernameToAuthEmail(username) {
  const localPart = normalizeUsername(username)
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/^\.+|\.+$/g, "")
    .replace(/\.\.+/g, ".");
  if (!localPart) throw new Error("Invalid username for Firebase Auth email mapping.");
  return `${localPart}@mallem.com`;
}

function normalizeLocalPhone(phone) {
  return String(phone || "").replace(/\s|-/g, "").replace(/^\+212/, "0");
}

function normalizeUser(user) {
  if (!user || typeof user !== "object") return null;
  return {
    ...user,
    role: user.role === "pro" ? "pro" : "client",
    fullName: user.fullName || user.name || "",
    username: user.username || "",
    usernameLower: user.usernameLower || normalizeUsername(user.username),
    phone: normalizeLocalPhone(user.phone),
    whatsapp: normalizeLocalPhone(user.whatsapp || ""),
    accreditationLevel: user.accreditationLevel || "",
    hasDiploma: Boolean(user.hasDiploma),
    verified: Boolean(user.verified),
    verificationStatus: user.verificationStatus || "",
    photoURL: user.photoURL || "",
    workPhotos: Array.isArray(user.workPhotos)
      ? user.workPhotos.filter(url => safeImageUrl(url)).map(url => safeImageUrl(url))
      : []
  };
}

function displayName(user) {
  return user?.fullName || user?.username || "مستخدم منصة معلم";
}

function safeImageUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.length > 2000) return "";
  try {
    const parsed = new URL(raw, window.location.href);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    if (!parsed.hostname) return "";
    return parsed.href;
  } catch {
    return "";
  }
}

function ratingValue(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 5 ? number : 0;
}

function stars(value) {
  const rating = ratingValue(value);
  if (!rating) return "";
  return `${"★".repeat(rating)}${"☆".repeat(5 - rating)}`;
}

function whatsappLink(phone) {
  const normalized = String(phone || "").replace(/\D/g, "").replace(/^0/, "212");
  return normalized ? `https://wa.me/${normalized}` : "";
}

function openExternal(url) {
  if (!url) return;
  try {
    const parsed = new URL(url, window.location.href);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
    window.open(parsed.href, "_blank", "noopener,noreferrer");
  } catch {
    /* Ignore invalid URLs. */
  }
}

function toast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastEl.timer);
  toastEl.timer = setTimeout(() => toastEl.classList.remove("show"), 5000);
}

function fail(message) {
  toast(message);
  return false;
}

function firebaseMessage(error) {
  const code = error?.code || "";
  if (code === "permission-denied") return "ليست لديك صلاحية لتنفيذ هذه العملية.";
  if (code === "unavailable" || code === "network-request-failed") return "الاتصال بالخدمة ضعيف. حاول مرة أخرى.";
  if (code === "failed-precondition") return "الخدمة تحتاج إعداداً إضافياً. حاول لاحقاً.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "اسم المستخدم أو كلمة المرور غير صحيحين.";
  }
  if (code === "auth/email-already-in-use") return "اسم المستخدم مستخدم بالفعل. اختر اسماً آخر.";
  if (code === "auth/weak-password") return "كلمة المرور ضعيفة. استعمل 8 أحرف على الأقل.";
  if (code === "auth/too-many-requests") return "محاولات كثيرة. حاول بعد قليل.";
  if (code === "auth/requires-recent-login") return "أعد تسجيل الدخول ثم حاول مرة أخرى.";
  if (code === "auth/invalid-email") return "اسم المستخدم غير صالح.";
  if (code === "auth/network-request-failed") return "تعذر الاتصال بخدمة الحساب. تحقق من الإنترنت.";
  return "تعذر إتمام العملية. حاول مرة أخرى.";
}

function showError(prefix, error) {
  console.error(prefix, error);
  toast(`${prefix} ${firebaseMessage(error)}`);
  return false;
}

function scopeKey(base) {
  return state.user?.uid ? `${base}:${state.user.uid}` : base;
}

function loadScoped(base, fallback, allowLegacy) {
  const key = scopeKey(base);
  const scoped = load(key, undefined);
  if (scoped !== undefined) return scoped;
  if (allowLegacy) {
    const legacy = load(base, undefined);
    if (legacy !== undefined) {
      save(key, legacy);
      remove(base);
      return legacy;
    }
  }
  return fallback;
}

function saveScoped(base, value) {
  save(scopeKey(base), value);
}

function removeScoped(base) {
  remove(scopeKey(base));
}

function loadUserScopedState() {
  const cached = state.cachedUser;
  const allowLegacy = Boolean(cached && state.user && (
    cached.uid === state.user.uid ||
    cached.id === state.user.id ||
    (cached.username && normalizeUsername(cached.username) === normalizeUsername(state.user.username))
  ));
  state.favorites = loadScoped("mallem_favorites", [], allowLegacy);
  state.history = loadScoped("mallem_history", [], allowLegacy);
  state.notes = loadScoped("mallem_notes", "", allowLegacy);
  state.requests = loadScoped("mallem_requests", [], allowLegacy);
  if (!Array.isArray(state.favorites)) state.favorites = [];
  if (!Array.isArray(state.history)) state.history = [];
  if (!Array.isArray(state.requests)) state.requests = [];
  if (typeof state.notes !== "string") state.notes = "";
}

function removeUserLocalData() {
  removeScoped("mallem_favorites");
  removeScoped("mallem_history");
  removeScoped("mallem_notes");
  removeScoped("mallem_requests");
}

/* --------------------------------------------------------------------------
   Firebase bootstrap and session lifecycle
   -------------------------------------------------------------------------- */
async function initFirebase() {
  if (firebaseReady) return true;
  if (!state.isOnline) return false;
  if (firebaseLoading) return firebaseLoading;

  firebaseLoading = (async () => {
    try {
      if (!firebaseConfig) throw new Error("Firebase configuration is missing.");
      const [appModule, firestoreModule, authModule] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"),
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js")
      ]);

      fb = firestoreModule;
      authFb = authModule;
      const firebaseApp = appModule.initializeApp(firebaseConfig);
      db = firestoreModule.getFirestore(firebaseApp);
      auth = authModule.getAuth(firebaseApp);
      firebaseReady = true;
      return true;
    } catch (error) {
      firebaseLoading = null;
      console.error("Firebase initialization failed.", error);
      return false;
    }
  })();

  return firebaseLoading;
}

function waitForInitialAuth() {
  if (initialAuthPromise) return initialAuthPromise;
  if (!auth || !authFb) return Promise.resolve(null);

  initialAuthPromise = new Promise((resolve) => {
    let settled = false;
    if (!authListenerBound) {
      authListenerBound = true;
      authFb.onAuthStateChanged(auth, (user) => {
        state.firebaseUser = user;
        if (!settled) {
          settled = true;
          resolve(user);
          return;
        }
        if (!user) {
          handleSignedOut();
        }
      });
    } else {
      settled = true;
      resolve(auth.currentUser);
    }
  });
  return initialAuthPromise;
}

function handleSignedOut() {
  clearInterval(syncInterval);
  syncInterval = null;
  state.user = null;
  state.firebaseUser = null;
  state.requests = [];
  state.favorites = [];
  state.history = [];
  state.notes = "";
  state.blocked = null;
  state.booting = false;
  remove(SESSION_CACHE_KEY);
  remove("mallem_users");
  remove("mallem_blocked");
  if (!["welcome", "register", "migrate"].includes(state.screen)) state.screen = "welcome";
  render();
}

async function findBlockedEntry(uid) {
  if (!db || !uid) return null;
  try {
    const direct = await fb.getDoc(fb.doc(db, BLACKLIST_COLLECTION, uid));
    if (direct.exists()) return { ...direct.data(), docId: direct.id };
  } catch (error) {
    console.warn("Could not read direct blacklist entry.", error);
  }
  try {
    const snapshot = await fb.getDocs(fb.query(
      fb.collection(db, BLACKLIST_COLLECTION),
      fb.where("uid", "==", uid)
    ));
    if (!snapshot.empty) return { ...snapshot.docs[0].data(), docId: snapshot.docs[0].id };
  } catch (error) {
    console.warn("Could not query blacklist entry.", error);
  }
  return null;
}

async function findProfileByUid(uid) {
  if (!db || !uid) return null;
  const direct = await fb.getDoc(fb.doc(db, USERS_COLLECTION, uid));
  if (direct.exists()) {
    const data = direct.data();
    if (data.uid && data.uid !== uid) {
      throw new Error("Profile UID does not match the signed-in account.");
    }
    return normalizeUser({ ...data, docId: direct.id, id: data.id || direct.id });
  }

  // Legacy accounts were written with an auto-generated document ID. Their
  // Firebase Auth UID lives in the `uid` field, so look them up that way.
  const snapshot = await fb.getDocs(fb.query(
    fb.collection(db, USERS_COLLECTION),
    fb.where("uid", "==", uid)
  ));
  if (!snapshot.empty) {
    return normalizeUser({
      ...snapshot.docs[0].data(),
      docId: snapshot.docs[0].id,
      id: snapshot.docs[0].data().id || snapshot.docs[0].id
    });
  }
  return null;
}

function routeFromHash() {
  const page = location.hash.replace("#", "");
  return ["home", "history", "favorite", "account", "requests", "notes"].includes(page) ? page : "";
}

async function establishSession(firebaseUser, expectedRole = "") {
  if (!firebaseUser) return false;
  state.firebaseUser = firebaseUser;
  state.booting = false;

  let profile = null;
  try {
    profile = await findProfileByUid(firebaseUser.uid);
  } catch (error) {
    console.error("Could not load the Firebase user profile.", error);
  }

  if (!profile) {
    const blocked = await findBlockedEntry(firebaseUser.uid);
    if (blocked) {
      state.user = null;
      state.blocked = {
        reason: blocked.reason || t("blockedNoReason"),
        at: blocked.blacklistedAt || blocked.createdAt || ""
      };
      state.screen = "blocked";
      render();
      return false;
    }
    await authFb.signOut(auth).catch(() => {});
    state.user = null;
    fail("تعذر العثور على ملف الحساب. تواصل مع الدعم.");
    state.screen = "welcome";
    render();
    return false;
  }

  if (profile.status === "blocked") {
    state.user = null;
    state.blocked = { reason: profile.reason || t("blockedNoReason"), at: profile.blacklistedAt || "" };
    state.screen = "blocked";
    render();
    return false;
  }

  if (expectedRole && profile.role !== expectedRole) {
    await authFb.signOut(auth).catch(() => {});
    state.user = null;
    state.screen = "welcome";
    render();
    fail(expectedRole === "pro"
      ? "هذا الحساب حساب زبون. اختر الدخول كزبون."
      : "هذا الحساب حساب حرفي. اختر الدخول كحرفي.");
    return false;
  }

  state.user = normalizeUser({ ...profile, uid: firebaseUser.uid });
  state.blocked = null;
  remove("mallem_blocked");
  loadUserScopedState();
  save(SESSION_CACHE_KEY, state.user);
  state.screen = routeFromHash() || "home";
  await syncUsers({ silent: true });
  if (state.user.role === "pro") await syncRequests({ silent: true });
  startSyncInterval();
  render();
  return true;
}

function startSyncInterval() {
  clearInterval(syncInterval);
  if (!firebaseReady) return;
  syncInterval = setInterval(async () => {
    if (!state.firebaseUser || !state.user || state.blocked || state.booting) return;
    if (document.getElementById("pro-modal") || document.getElementById("gallery-overlay")) return;
    await syncUsers({ silent: true });
    if (state.user?.role === "pro") await syncRequests({ silent: true });
    render();
  }, 150000);
}

async function syncUsers(options = {}) {
  if (!db || !state.firebaseUser) return false;
  try {
    const snapshot = await fb.getDocs(fb.query(
      fb.collection(db, USERS_COLLECTION),
      fb.where("role", "==", "pro")
    ));
    state.users = snapshot.docs
      .map(item => normalizeUser({ ...item.data(), docId: item.id, id: item.data().id || item.id }))
      .filter(user => user?.role === "pro");
    save("mallem_users", state.users);

    if (state.user?.role === "pro" && !state.editingAccount) {
      const latest = state.users.find(user =>
        user.uid === state.user.uid || user.docId === state.user.docId
      );
      if (latest) {
        state.user = normalizeUser({ ...state.user, ...latest });
        save(SESSION_CACHE_KEY, state.user);
      } else {
        const blocked = await findBlockedEntry(state.user.uid);
        if (blocked) {
          showBlockedScreen(blocked);
          return true;
        }
      }
    }
    return true;
  } catch (error) {
    if (!options.silent) showError("تعذر تحميل دليل الحرفيين.", error);
    else console.error("Could not sync the craftsmen directory.", error);
    return false;
  }
}

async function syncRequests(options = {}) {
  if (!db || !state.firebaseUser || state.user?.role !== "pro" || !state.user.uid) return false;
  try {
    const snapshot = await fb.getDocs(fb.query(
      fb.collection(db, REQUESTS_COLLECTION),
      fb.where("proUid", "==", state.user.uid)
    ));
    state.requests = snapshot.docs.map(item => ({
      ...item.data(),
      docId: item.id,
      id: item.data().id || item.id
    }));
    saveScoped("mallem_requests", state.requests);
    return true;
  } catch (error) {
    if (!options.silent) showError("تعذر تحميل الطلبات.", error);
    else console.error("Could not sync requests.", error);
    return false;
  }
}

async function syncThenRender() {
  if (firebaseReady && state.firebaseUser && !state.blocked) {
    await syncUsers({ silent: true });
    if (state.user?.role === "pro") await syncRequests({ silent: true });
  }
  render();
}

function showBlockedScreen(entry) {
  state.blocked = {
    reason: entry.reason || t("blockedNoReason"),
    at: entry.blacklistedAt || entry.createdAt || ""
  };
  state.user = null;
  state.requests = [];
  clearInterval(syncInterval);
  syncInterval = null;
  state.screen = "blocked";
  render();
}

function registerOfflineCache() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("service-worker.js").catch((error) => {
    console.warn("Service worker registration failed.", error);
  });
}

function bindNetworkStatus() {
  window.addEventListener("online", async () => {
    state.isOnline = true;
    toast("تمت استعادة الاتصال بالإنترنت.");
    if (await initFirebase()) {
      const firebaseUser = auth?.currentUser;
      if (firebaseUser) {
        if (!state.user) await establishSession(firebaseUser);
        else {
          await syncUsers({ silent: true });
          if (state.user?.role === "pro") await syncRequests({ silent: true });
        }
      }
    }
    render();
  });
  window.addEventListener("offline", () => {
    state.isOnline = false;
    toast(t("offlineBanner"));
    render();
  });
}

function applyUrlFilters() {
  try {
    const params = new URLSearchParams(location.search);
    const search = params.get("q") || params.get("search");
    const city = params.get("city");
    const job = params.get("job") || params.get("trade");
    let changed = false;
    if (search) {
      state.filters.search = search.slice(0, 80);
      changed = true;
    }
    if (city && CITIES.includes(city)) {
      state.filters.city = city;
      changed = true;
    }
    if (job && (job === DEFAULT_JOB_FILTER || JOBS.includes(job))) {
      state.filters.job = job;
      changed = true;
    }
    if (changed) state.filterOpen = true;
  } catch (error) {
    console.warn("Could not apply URL filters.", error);
  }
}

async function init() {
  registerOfflineCache();
  bindNetworkStatus();
  applyLanguageAttributes();
  applyUrlFilters();
  state.booting = true;
  render();

  const firebaseAvailable = await initFirebase();
  if (!firebaseAvailable) {
    state.booting = false;
    if (state.cachedUser) {
      state.user = state.cachedUser;
      loadUserScopedState();
      state.screen = routeFromHash() || "home";
      toast(t("offlineBanner"));
      render();
    } else {
      state.screen = "welcome";
      render();
    }
    return;
  }

  const firebaseUser = await waitForInitialAuth();
  if (firebaseUser) {
    await establishSession(firebaseUser);
    return;
  }

  state.booting = false;
  state.user = null;
  remove(SESSION_CACHE_KEY);

  const skipMigration = sessionStorage.getItem(LEGACY_SKIP_MIGRATION_KEY) === "1";
  if (state.legacyClient && !skipMigration) {
    state.screen = "migrate";
  } else {
    state.screen = "welcome";
  }
  render();
}

/* --------------------------------------------------------------------------
   Rendering
   -------------------------------------------------------------------------- */
function render() {
  if (!app) return;

  if (state.booting) {
    app.innerHTML = bootScreen();
    return;
  }

  if (state.blocked) {
    app.innerHTML = blockedScreen();
    return;
  }

  const publicScreens = ["welcome", "register", "migrate"];
  if (!state.user && !publicScreens.includes(state.screen)) state.screen = "welcome";
  app.innerHTML = publicScreens.includes(state.screen) ? renderPublic() : renderPrivate();
}

function bootScreen() {
  return `<main class="welcome boot-screen">
    <section class="boot-card">
      <img src="icon.png" alt="معلم" class="brand-logo">
      <span class="boot-spinner" aria-hidden="true"></span>
      <p class="muted">${t("loading")}</p>
    </section>
  </main>`;
}

function authHeader() {
  return `<header class="auth-header">
    <a class="auth-brand" href="index.html">
      <img src="icon.png" alt="">
      <span>${t("welcomeTitle")}</span>
    </a>
    ${langSwitcher()}
  </header>`;
}

function renderPublic() {
  if (state.screen === "register") return registerScreen();
  if (state.screen === "migrate") return migrationScreen();
  return welcomeScreen();
}

function welcomeScreen() {
  return `<main class="welcome">
    ${authHeader()}
    <section class="welcome-panel">
      <div class="welcome-brand">
        <img src="icon.png" alt="معلم" class="brand-logo">
        <span class="eyebrow">${t("welcomeEyebrow")}</span>
        <h1>${t("welcomeTitle")}</h1>
        <p>${t("welcomeSub")}</p>
      </div>
      ${state.role ? roleGate(state.role) : roleChoice()}
      ${state.legacyClient ? `<button class="link-btn welcome-migration-link" type="button" data-action="startMigration">${t("migrateTitle")}</button>` : ""}
    </section>
    <footer class="auth-footer">
      <span>${t("securityNote")}</span>
      <a href="index.html">${t("welcomeTitle")}</a>
    </footer>
  </main>`;
}

function roleChoice() {
  return `<div class="role-grid">
    <article class="role-card">
      <span class="role-icon">${icon("user")}</span>
      <strong class="role-title">${t("clientLabel")}</strong>
      <span class="role-desc">${t("clientDesc")}</span>
      <div class="role-actions">
        <button class="btn primary block" type="button" data-action="chooseRegisterRole" data-value="client">${t("noAccount")}</button>
        <button class="btn ghost block" type="button" data-action="chooseLoginRole" data-value="client">${t("haveAccount")}</button>
      </div>
    </article>
    <article class="role-card">
      <span class="role-icon role-icon-accent">${icon("wrench")}</span>
      <strong class="role-title">${t("proLabel")}</strong>
      <span class="role-desc">${t("proDesc")}</span>
      <div class="role-actions">
        <button class="btn primary block" type="button" data-action="chooseLoginRole" data-value="pro">${t("haveAccount")}</button>
        <button class="btn ghost block" type="button" data-action="chooseRegisterRole" data-value="pro">${t("craftsmanGateRegister")}</button>
      </div>
    </article>
  </div>`;
}

function roleGate(role) {
  const isPro = role === "pro";
  return `<div class="auth-gate">
    <div class="auth-gate-head">
      <h2>${isPro ? t("loginTitle") : t("clientLoginTitle")}</h2>
      <p class="muted">${isPro ? t("proDesc") : t("clientDesc")}</p>
    </div>
    <form id="login-form" class="form">
      ${loginFields()}
      <button class="btn primary block" type="button" data-action="login">${t("loginBtn")}</button>
      <div class="form-links">
        <button class="link-btn" type="button" data-action="forgotPassword">${t("forgotPassword")}</button>
        <button class="link-btn" type="button" data-action="chooseRegisterRole" data-value="${role}">${t("noAccount")}</button>
      </div>
      <button class="btn ghost block" type="button" data-action="setAuthMode" data-value="">${t("backBtn")}</button>
    </form>
  </div>`;
}

function loginFields() {
  return `
    <div class="field">
      <label for="login-username">${t("usernameLabel")}</label>
      <input id="login-username" name="username" autocomplete="username" required autocapitalize="none" placeholder="exemple_user">
    </div>
    <div class="field">
      <label for="login-password">${t("passwordLabel")}</label>
      <input id="login-password" name="password" type="password" autocomplete="current-password" required>
    </div>`;
}

function registerScreen() {
  const role = state.register.role === "pro" ? "pro" : "client";
  return `<main class="welcome">
    ${authHeader()}
    <section class="welcome-panel welcome-panel-wide">
      <div class="welcome-brand welcome-brand-compact">
        <span class="eyebrow">${role === "pro" ? t("proLabel") : t("clientLabel")}</span>
        <h1>${role === "pro" ? t("registerTitle") : t("registerClientTitle")}</h1>
      </div>
      ${role === "pro" ? `<div class="steps" aria-label="steps">${[1, 2].map(n =>
        `<span class="step ${n < state.register.step ? "done" : n === state.register.step ? "current" : ""}"></span>`
      ).join("")}</div>` : ""}
      ${registerStep()}
      <p class="form-footnote">${t("securityNote")}</p>
    </section>
    <footer class="auth-footer">
      <a href="index.html">${t("welcomeTitle")}</a>
    </footer>
  </main>`;
}

function registerStep() {
  const data = state.register.data;
  const role = state.register.role === "pro" ? "pro" : "client";

  if (role === "pro" && state.register.step === 1) {
    return `<form id="register-form" class="form">
      <div class="field">
        <label for="reg-username">${t("usernameLabel")}</label>
        <input id="reg-username" name="username" required value="${esc(data.username)}" autocomplete="username" autocapitalize="none" placeholder="exemple_user">
        <span class="field-hint">هذا الاسم يُستخدم لتسجيل الدخول ولن يظهر للآخرين.</span>
      </div>
      <div class="field">
        <label for="reg-password">${t("passwordLabel")}</label>
        <input id="reg-password" name="password" type="password" required autocomplete="new-password" minlength="8">
      </div>
      <div class="field">
        <label for="reg-confirm">${t("confirmPasswordLabel")}</label>
        <input id="reg-confirm" name="confirm" type="password" required autocomplete="new-password" minlength="8">
      </div>
      <div class="actions inline">
        <button class="btn primary" type="button" data-action="nextRegister">${t("nextBtn")}</button>
        <button class="btn ghost" type="button" data-action="setAuthMode" data-value="">${t("backBtn")}</button>
      </div>
    </form>`;
  }

  const credentials = role === "client" ? `
    <div class="field">
      <label for="reg-username">${t("usernameLabel")}</label>
      <input id="reg-username" name="username" required value="${esc(data.username)}" autocomplete="username" autocapitalize="none" placeholder="exemple_user">
      <span class="field-hint">هذا الاسم يُستخدم لتسجيل الدخول ولن يظهر للآخرين.</span>
    </div>
    <div class="grid two">
      <div class="field">
        <label for="reg-password">${t("passwordLabel")}</label>
        <input id="reg-password" name="password" type="password" required autocomplete="new-password" minlength="8">
      </div>
      <div class="field">
        <label for="reg-confirm">${t("confirmPasswordLabel")}</label>
        <input id="reg-confirm" name="confirm" type="password" required autocomplete="new-password" minlength="8">
      </div>
    </div>` : "";

  return `<form id="register-form" class="form">
    ${credentials}
    <div class="field">
      <label for="reg-fullname">${t("fullNameLabel")}</label>
      <input id="reg-fullname" name="fullName" required value="${esc(data.fullName)}" autocomplete="name" placeholder="الاسم والنسب">
    </div>
    <div class="grid two">
      <div class="field">
        <label for="reg-phone">${t("phoneLabel")}</label>
        <input id="reg-phone" name="phone" inputmode="tel" required value="${esc(data.phone)}" autocomplete="tel" placeholder="06XXXXXXXX">
      </div>
      <div class="field">
        <label for="reg-city">${t("cityLabel")}</label>
        <input id="reg-city" name="city" list="cities" required value="${esc(data.city)}" autocomplete="address-level2" placeholder="${t("cityFilterPlaceholder")}">
      </div>
    </div>
    <datalist id="cities">${CITIES.map(city => `<option value="${esc(city)}"></option>`).join("")}</datalist>
    ${role === "pro" ? proFields(data) : ""}
    <div class="actions inline">
      <button class="btn primary" type="button" data-action="saveRegister">${t("createBtn")}</button>
      <button class="btn ghost" type="button" data-action="${role === "pro" ? "backRegister" : "setAuthMode"}" data-value="">${t("backBtn")}</button>
    </div>
  </form>`;
}

function proFields(data) {
  return `
    <div class="field">
      <label for="reg-whatsapp">${t("whatsappLabel")}</label>
      <input id="reg-whatsapp" name="whatsapp" inputmode="tel" required value="${esc(data.whatsapp)}" placeholder="06XXXXXXXX">
    </div>
    <div class="grid two">
      <div class="field">
        <label for="reg-job">${t("jobLabel")}</label>
        <select id="reg-job" name="job" required>
          ${JOBS.map(job => `<option value="${esc(job)}" ${data.job === job ? "selected" : ""}>${esc(job)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="reg-address">${t("addressLabel")}</label>
        <input id="reg-address" name="address" required value="${esc(data.address)}" placeholder="الحي، الشارع">
      </div>
    </div>
    <label class="checkbox">
      <input name="hasDiploma" type="checkbox" ${data.hasDiploma ? "checked" : ""}>
      <span>${t("showDiploma")}</span>
    </label>
    ${data.hasDiploma ? `<div class="diploma-section">
      <p class="field-hint">${t("diplomaHelp")}</p>
      <button class="btn light" type="button" data-action="sendDiploma">${t("sendDiploma")}</button>
    </div>` : ""}`;
}

function migrationScreen() {
  const legacy = state.legacyClient || {};
  return `<main class="welcome">
    ${authHeader()}
    <section class="welcome-panel welcome-panel-wide">
      <div class="welcome-brand welcome-brand-compact">
        <span class="eyebrow">${t("securityNote")}</span>
        <h1>${t("migrateTitle")}</h1>
        <p>${t("migrateSub")}</p>
      </div>
      <div class="legacy-summary">
        <div><span>${t("fullNameLabel")}</span><strong>${esc(legacy.fullName || "")}</strong></div>
        <div><span>${t("phoneLabel")}</span><strong dir="ltr">${esc(legacy.phone || "")}</strong></div>
        <div><span>${t("cityLabel")}</span><strong>${esc(legacy.city || "")}</strong></div>
      </div>
      <form id="migration-form" class="form">
        <div class="field">
          <label for="migration-username">${t("usernameLabel")}</label>
          <input id="migration-username" name="username" required autocomplete="username" autocapitalize="none" placeholder="exemple_user">
        </div>
        <div class="grid two">
          <div class="field">
            <label for="migration-password">${t("passwordLabel")}</label>
            <input id="migration-password" name="password" type="password" required autocomplete="new-password" minlength="8">
          </div>
          <div class="field">
            <label for="migration-confirm">${t("confirmPasswordLabel")}</label>
            <input id="migration-confirm" name="confirm" type="password" required autocomplete="new-password" minlength="8">
          </div>
        </div>
        <div class="actions inline">
          <button class="btn primary" type="button" data-action="migrateAccount">${t("migrateBtn")}</button>
          <button class="btn ghost" type="button" data-action="postponeMigration">${t("laterBtn")}</button>
        </div>
      </form>
    </section>
    <footer class="auth-footer">
      <a href="index.html">${t("welcomeTitle")}</a>
    </footer>
  </main>`;
}

function blockedScreen() {
  const reason = state.blocked?.reason || t("blockedNoReason");
  return `<main class="blocked-screen">
    <section class="blocked-card panel">
      <span class="blocked-icon">${icon("shield")}</span>
      <h1>${t("blockedTitle")}</h1>
      <p>${esc(reason)}</p>
      <div class="actions inline blocked-actions">
        <button class="btn primary" type="button" data-action="recoverAccount">${t("recoverBtn")}</button>
        <button class="btn ghost" type="button" data-action="logoutFromBlocked">${t("logoutBtn")}</button>
      </div>
    </section>
  </main>`;
}

function renderPrivate() {
  return `<div class="app-shell">${topbar()}${pageContent()}${bottomNav()}</div>`;
}

function topbar() {
  return `<header class="topbar">
    <button class="topbrand" type="button" data-action="home" aria-label="${t("navHome")}">
      <img src="icon.png" alt="">
      <span>${t("welcomeTitle")}</span>
    </button>
    <nav class="desktop-nav" aria-label="${t("navHome")}">${navButtons()}</nav>
    ${langSwitcher()}
  </header>`;
}

function navItems() {
  return [
    { key: "history", label: t("navHistory"), short: t("navHistory"), icon: "history" },
    { key: "favorite", label: t("navFav"), short: t("navFav"), icon: "heart" },
    { key: "home", label: t("navHome"), short: t("navHome"), icon: "home" },
    { key: "account", label: t("navAccount"), short: t("navAccount"), icon: "user" },
    { key: "notes", label: t("navNotes"), short: t("navNotes"), icon: "notes" }
  ];
}

function navButtons() {
  return navItems().map(item => `
    <button class="nav-btn ${state.screen === item.key ? "active" : ""}" type="button" data-action="${item.key}">
      ${icon(item.icon)}
      <span>${item.label}</span>
    </button>`).join("");
}

function bottomNav() {
  return `<nav class="bottom-nav" aria-label="${t("navHome")}">${navItems().map(item => `
    <button class="${state.screen === item.key ? "active" : ""}" type="button" data-action="${item.key}">
      <span class="ico">${icon(item.icon)}</span><span>${item.short}</span>
    </button>`).join("")}</nav>`;
}

function pageContent() {
  if (state.screen === "history") return historyPage();
  if (state.screen === "favorite") return favoritePage();
  if (state.screen === "account") return accountPage();
  if (state.screen === "requests" && state.user?.role === "pro") return requestsPage();
  if (state.screen === "notes") return notesPage();
  return homePage();
}

function homePage() {
  const pros = filteredPros();
  const verifiedCount = pros.filter(pro => pro.verified).length;
  return `<main class="page home-page fade-in">
    ${offlineNotice()}
    <section class="home-hero">
      <div class="home-hero-copy">
        <span class="eyebrow">${t("welcomeEyebrow")}</span>
        <h1>${t("availableTitle")}</h1>
        <p>${t("availableSub")}</p>
      </div>
      <form id="home-search-form" class="home-search" role="search">
        <div class="field">
          <label class="sr-only" for="home-search">${t("searchPlaceholder")}</label>
          <input id="home-search" name="search" value="${esc(state.filters.search)}" placeholder="${t("searchPlaceholder")}" autocomplete="off">
        </div>
        <button class="btn primary" type="submit">${icon("search")}<span>${t("searchBtn")}</span></button>
      </form>
      <div class="home-stats">
        <div><strong>${pros.length}</strong><span>${t("proLabel")}</span></div>
        <div><strong>${verifiedCount}</strong><span>${t("verifiedLabel")}</span></div>
        <div><strong>${CITIES.length}</strong><span>${t("cityLabel")}</span></div>
      </div>
    </section>

    <section class="results-head">
      <div>
        <h2 class="section-title">${state.filters.search || state.filters.city || state.filters.job !== DEFAULT_JOB_FILTER ? "نتائج البحث" : t("availableTitle")}</h2>
        <p class="muted small">${pros.length} ${t("proLabel")}${pros.length === 1 ? "" : ""}</p>
      </div>
      <button class="filter-toggle" type="button" data-action="toggleFilter" aria-expanded="${state.filterOpen ? "true" : "false"}">
        ${icon("filter")}
        <span>${t("filterToggle")}</span>
      </button>
    </section>

    ${state.filterOpen ? `<section class="filter-bar">
      <div class="field">
        <label for="filter-city">${t("cityLabel")}</label>
        <select id="filter-city" name="cityFilter">
          <option value="">${t("allCities")}</option>
          ${CITIES.map(city => `<option value="${esc(city)}" ${state.filters.city === city ? "selected" : ""}>${esc(city)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="filter-job">${t("jobLabel")}</label>
        <select id="filter-job" name="jobFilter">
          ${[DEFAULT_JOB_FILTER, ...JOBS].map(job => `<option value="${esc(job)}" ${state.filters.job === job ? "selected" : ""}>${esc(job === DEFAULT_JOB_FILTER ? t("allJobs") : job)}</option>`).join("")}
        </select>
      </div>
      <div class="filter-actions">
        <button class="btn primary" type="button" data-action="applyFilters">${t("searchBtn")}</button>
        <button class="btn ghost" type="button" data-action="clearFilters">${t("clearBtn")}</button>
      </div>
    </section>` : ""}

    <section class="pros-grid">
      ${pros.length ? pros.map(proCard).join("") : emptyState("search", t("noResult"), "جرّب كلمة بحث أخرى أو امسح عوامل التصفية.", `<button class="btn ghost" type="button" data-action="clearFilters">${t("clearBtn")}</button>`)}
    </section>
  </main>`;
}

function proCard(pro) {
  const name = displayName(pro);
  const photo = safeImageUrl(pro.photoURL);
  const fav = state.favorites.includes(pro.id);
  const rating = ratingValue(pro.rating);
  const badge = pro.verified
    ? `<span class="verified-badge">${t("verified")}</span>`
    : pro.verificationStatus === "pending"
      ? `<span class="badge warn">${t("pendingVerif")}</span>`
      : `<span class="trad-badge">${t("traditionalLabel")}</span>`;
  const phone = String(pro.phone || "").trim();
  const whatsapp = String(pro.whatsapp || pro.phone || "").trim();

  return `<article class="card pro-card lift">
    <div class="pro-head">
      <div class="avatar">${photo ? `<img src="${esc(photo)}" alt="${esc(name)}" loading="lazy">` : esc(name.charAt(0) || "م")}</div>
      <div class="pro-identity">
        <div class="pro-name-row">
          <strong>${esc(name)}</strong>
          ${badge}
        </div>
        <div class="meta-row">
          <span class="job-tag">${esc(pro.job || t("proCard"))}</span>
          <span class="city-tag">${icon("location")}${esc(pro.city || t("cityLabel"))}</span>
        </div>
      </div>
      <button class="icon-btn favorite-btn ${fav ? "active" : ""}" type="button" data-action="toggleFav" data-id="${esc(pro.id)}" aria-label="${t("navFav")}" aria-pressed="${fav ? "true" : "false"}">
        ${icon("heart")}
      </button>
    </div>
    <div class="pro-meta">
      ${pro.address ? `<span class="pro-address">${icon("location")}${esc(pro.address)}</span>` : ""}
      <span class="pro-rating">
        ${rating ? `${icon("star")}<span class="stars-display">${stars(rating)}</span>${rating >= 4 ? `<span class="recommended-badge">${t("recommended")}</span>` : ""}` : `<span class="muted small">${t("newRating")}</span>`}
      </span>
    </div>
    <div class="card-actions">
      <button class="btn primary" type="button" data-action="call" data-id="${esc(pro.id)}" data-value="${esc(phone)}" ${phone ? "" : "disabled"}>
        ${icon("phone")}<span>${t("callBtn")}</span>
      </button>
      <button class="btn green" type="button" data-action="whatsapp" data-id="${esc(pro.id)}" data-value="${esc(whatsapp)}" ${whatsapp ? "" : "disabled"}>
        ${icon("chat")}<span>${t("whatsappBtn")}</span>
      </button>
    </div>
    <div class="card-foot">
      <button class="btn ghost sm" type="button" data-action="reviewPro" data-id="${esc(pro.id)}" data-value="${esc(whatsapp)}" data-name="${esc(name)}">${t("reviewBtn")}</button>
      <button class="btn light sm" type="button" data-action="showPro" data-id="${esc(pro.id)}">${icon("eye")}<span>${t("viewProfile")}</span></button>
    </div>
  </article>`;
}

function renderProModal(pro) {
  const existing = document.getElementById("pro-modal");
  if (existing) existing.remove();
  const name = displayName(pro);
  const photo = safeImageUrl(pro.photoURL);
  const badge = pro.verified
    ? `<span class="verified-badge">${t("verified")}</span>`
    : pro.verificationStatus === "pending"
      ? `<span class="badge warn">${t("pendingVerif")}</span>`
      : `<span class="trad-badge">${t("traditionalLabel")}</span>`;
  const rating = ratingValue(pro.rating);
  const photos = (pro.workPhotos || []).map(safeImageUrl).filter(Boolean);

  const div = document.createElement("div");
  div.className = "modal-overlay";
  div.id = "pro-modal";
  div.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="pro-modal-title">
    <div class="modal-head">
      <div class="pro-head">
        <div class="avatar">${photo ? `<img src="${esc(photo)}" alt="${esc(name)}">` : esc(name.charAt(0) || "م")}</div>
        <div>
          <h2 id="pro-modal-title">${esc(name)}</h2>
          <div class="meta-row">${badge}</div>
        </div>
      </div>
      <button class="icon-btn" type="button" data-action="closeProModal" aria-label="${t("cancelBtn")}">${icon("close")}</button>
    </div>
    <div class="modal-body">
      <div class="field-group">
        <div class="field"><label>${t("phoneLabel")}</label><span dir="ltr">${esc(pro.phone || "-")}</span></div>
        <div class="field"><label>${t("whatsappLabel")}</label><span dir="ltr">${esc(pro.whatsapp || pro.phone || "-")}</span></div>
        <div class="field"><label>${t("addressLabel")}</label><span>${esc(pro.address || "-")}</span></div>
        <div class="field"><label>${t("cityLabel")}</label><span>${esc(pro.city || "-")}</span></div>
        <div class="field"><label>${t("jobLabel")}</label><span>${esc(pro.job || "-")}</span></div>
        <div class="field"><label>${t("verifiedLabel")}</label><span>${rating ? `<span class="stars-display">${stars(rating)}</span>` : esc(t("newRating"))}</span></div>
      </div>
      ${photos.length ? `<div class="gallery-section">
        <label class="gallery-label">صور الأعمال</label>
        <div class="gallery-thumbs">${photos.map((url, i) => `<button class="gallery-thumb-btn" type="button" data-action="openGallery" data-id="${esc(pro.id)}" data-value="${i}"><img src="${esc(url)}" alt="" loading="lazy" class="gallery-thumb"></button>`).join("")}</div>
      </div>` : ""}
    </div>
  </div>`;
  document.body.appendChild(div);
  div.addEventListener("click", (event) => {
    if (event.target === div) div.remove();
  });
}

function renderGallery(pro, index) {
  const existing = document.getElementById("gallery-overlay");
  if (existing) existing.remove();
  const photos = (pro.workPhotos || []).map(safeImageUrl).filter(Boolean);
  if (!photos.length) return;
  const safeIndex = Math.max(0, Math.min(photos.length - 1, Number(index) || 0));

  const div = document.createElement("div");
  div.className = "gallery-overlay";
  div.id = "gallery-overlay";
  div.innerHTML = `
    <button class="gallery-close" type="button" data-action="closeGallery" aria-label="${t("cancelBtn")}">${icon("close")}</button>
    <button class="gallery-nav gallery-prev" type="button" data-action="galleryPrev" data-id="${esc(pro.id)}" data-value="${safeIndex}" aria-label="previous">‹</button>
    <div class="gallery-image-wrap"><img src="${esc(photos[safeIndex])}" alt="" class="gallery-image" id="gallery-img"></div>
    <button class="gallery-nav gallery-next" type="button" data-action="galleryNext" data-id="${esc(pro.id)}" data-value="${safeIndex}" aria-label="next">›</button>
    <div class="gallery-counter">${safeIndex + 1} / ${photos.length}</div>`;
  document.body.appendChild(div);
  div.addEventListener("click", (event) => {
    if (event.target === div) div.remove();
  });
}

function historyPage() {
  const rows = state.history.map(id => state.users.find(pro => pro.id === id)).filter(Boolean);
  return pageList(t("navHistory"), rows, t("emptyHistory"), "history");
}

function favoritePage() {
  const rows = state.favorites.map(id => state.users.find(pro => pro.id === id)).filter(Boolean);
  return pageList(t("navFav"), rows, t("emptyFav"), "heart");
}

function pageList(title, rows, emptyText, iconName) {
  return `<main class="page fade-in">
    <div class="page-heading">
      <h1>${title}</h1>
      <p class="muted">${rows.length} ${t("proLabel")}</p>
    </div>
    ${rows.length ? `<section class="pros-grid">${rows.map(proCard).join("")}</section>` : emptyState(iconName, emptyText, "", `<button class="btn primary" type="button" data-action="home">${t("navHome")}</button>`)}
  </main>`;
}

function accountPage() {
  const user = state.user;
  const languageCodes = Object.keys(LANGUAGES);
  return `<main class="page account-page fade-in">
    <div class="page-heading">
      <h1>${t("settingsTitle")}</h1>
      <p class="muted">${t("securityNote")}</p>
    </div>
    <section class="grid two account-grid">
      <article class="panel account-card">
        <h2 class="section-title">${t("accountSection")}</h2>
        ${state.editingAccount ? accountForm(user) : accountInfo(user)}
      </article>
      <article class="panel settings-card">
        <h2 class="section-title">${t("languageSection")}</h2>
        <div class="lang-options">${languageCodes.map(code => `
          <button class="btn ${state.lang === code ? "primary" : "ghost"} sm" type="button" data-action="setLang" data-value="${code}">${LANGUAGES[code]}</button>
        `).join("")}</div>
        <hr>
        <button class="btn ghost block" type="button" data-action="helpWhatsapp">${icon("chat")}<span>${t("feedbackHelp")}</span></button>
        <hr>
        <div class="actions inline">
          <button class="btn primary" type="button" data-action="editAccount">${t("editInfoBtn")}</button>
          <button class="btn ghost" type="button" data-action="logout">${t("logoutBtn")}</button>
        </div>
        <div class="danger-zone">
          <p class="muted small">${t("securityNote")}</p>
          <button class="btn danger solid block" type="button" data-action="deleteAccount">${t("deleteBtn")}</button>
        </div>
      </article>
    </section>
  </main>`;
}

function accountInfo(user) {
  const photo = safeImageUrl(user.photoURL);
  const name = displayName(user);
  const verification = user.role === "pro"
    ? (user.verified ? t("verified") : user.verificationStatus === "pending" ? t("pendingVerif") : t("traditionalLabel"))
    : t("clientLabel");
  return `
    <div class="profile-head">
      <div class="avatar big">${photo ? `<img src="${esc(photo)}" alt="${esc(name)}">` : esc(name.charAt(0) || "م")}</div>
      <div>
        <strong>${esc(name)}</strong>
        <p class="muted">${user.username ? `@${esc(user.username)}` : t("clientLabel")}</p>
        <span class="${user.verified ? "verified-badge" : "trad-badge"}">${esc(verification)}</span>
      </div>
    </div>
    <div class="info-list">
      <div class="info-row"><span>${t("phoneLabel")}</span><strong dir="ltr">${esc(user.phone || "-")}</strong></div>
      ${user.role === "pro" ? `<div class="info-row"><span>${t("whatsappLabel")}</span><strong dir="ltr">${esc(user.whatsapp || "-")}</strong></div>` : ""}
      <div class="info-row"><span>${t("cityLabel")}</span><strong>${esc(user.city || "-")}</strong></div>
      ${user.role === "pro" ? `<div class="info-row"><span>${t("jobLabel")}</span><strong>${esc(user.job || "-")}</strong></div>
      <div class="info-row"><span>${t("addressLabel")}</span><strong>${esc(user.address || "-")}</strong></div>` : ""}
    </div>`;
}

function accountForm(user) {
  return `<form id="account-form" class="form">
    <div class="field">
      <label for="account-fullname">${t("fullNameLabel")}</label>
      <input id="account-fullname" name="fullName" value="${esc(displayName(user))}" autocomplete="name" required>
    </div>
    <div class="field">
      <label for="account-phone">${t("phoneLabel")}</label>
      <input id="account-phone" name="phone" value="${esc(user.phone || "")}" inputmode="tel" autocomplete="tel" required>
    </div>
    <div class="field">
      <label for="account-city">${t("cityLabel")}</label>
      <input id="account-city" name="city" list="account-cities" value="${esc(user.city || "")}" autocomplete="address-level2" required>
    </div>
    <datalist id="account-cities">${CITIES.map(city => `<option value="${esc(city)}"></option>`).join("")}</datalist>
    ${user.role === "pro" ? `<div class="field">
      <label for="account-whatsapp">${t("whatsappLabel")}</label>
      <input id="account-whatsapp" name="whatsapp" value="${esc(user.whatsapp || "")}" inputmode="tel" required>
    </div>
    <div class="field">
      <label for="account-job">${t("jobLabel")}</label>
      <select id="account-job" name="job">${JOBS.map(job => `<option value="${esc(job)}" ${user.job === job ? "selected" : ""}>${esc(job)}</option>`).join("")}</select>
    </div>
    <div class="field">
      <label for="account-address">${t("addressLabel")}</label>
      <input id="account-address" name="address" value="${esc(user.address || "")}" required>
    </div>` : ""}
    <div class="actions inline">
      <button class="btn primary" type="button" data-action="saveAccount">${t("saveBtn")}</button>
      <button class="btn ghost" type="button" data-action="cancelEdit">${t("cancelBtn")}</button>
    </div>
  </form>`;
}

function requestsPage() {
  const requests = state.requests.filter(request =>
    request.proUid ? request.proUid === state.user.uid : request.proId === state.user.id
  );
  return `<main class="page fade-in">
    <div class="page-heading">
      <h1>${t("requestsTitle")}</h1>
      <p class="muted">${t("pendingRequestsNote")}</p>
    </div>
    ${requests.length ? `<section class="requests-list">${requests.map(request => `
      <article class="panel request-card">
        <div class="request-head">
          <div>
            <strong>${esc(request.clientName || t("clientLabel"))}</strong>
            <p class="muted small">${esc(request.job || "")} · ${esc(request.city || "")}</p>
          </div>
          ${request.clientPhone ? `<a class="btn ghost sm" href="tel:${esc(String(request.clientPhone).replace(/[^\d+]/g, ""))}">${icon("phone")}${esc(request.clientPhone)}</a>` : ""}
        </div>
        <div class="field">
          <label for="request-note-${esc(request.id)}">${t("pendingRequestsNote")}</label>
          <textarea id="request-note-${esc(request.id)}" name="requestNote:${esc(request.id)}" maxlength="2000">${esc(request.note || "")}</textarea>
        </div>
        <div class="request-foot">
          <button class="btn primary sm" type="button" data-action="saveRequestNote" data-id="${esc(request.id)}">${t("saveNoteBtn")}</button>
        </div>
      </article>`).join("")}</section>` : emptyState("notes", t("emptyRequests"), "", `<button class="btn ghost" type="button" data-action="home">${t("navHome")}</button>`)}
  </main>`;
}

function notesPage() {
  return `<main class="page fade-in">
    <div class="page-heading">
      <h1>${t("notesTitle")}</h1>
      <p class="muted">${t("securityNote")}</p>
    </div>
    <section class="panel notes-panel">
      <div class="field">
        <label for="notes-textarea">${t("notesTitle")}</label>
        <textarea id="notes-textarea" name="notes" maxlength="20000">${esc(state.notes)}</textarea>
      </div>
      <button class="btn primary" type="button" data-action="saveNotes">${t("saveNoteBtn")}</button>
    </section>
  </main>`;
}

function offlineNotice() {
  return state.isOnline ? "" : `<section class="offline-banner" role="status">${t("offlineBanner")}</section>`;
}

function emptyState(iconName, title, text, action = "") {
  return `<div class="empty">
    ${icon(iconName)}
    <strong>${esc(title)}</strong>
    ${text ? `<span>${esc(text)}</span>` : ""}
    ${action}
  </div>`;
}

/* --------------------------------------------------------------------------
   Actions
   -------------------------------------------------------------------------- */
document.addEventListener("click", (event) => {
  const actionEl = event.target.closest("[data-action]");
  if (!actionEl) {
    document.querySelectorAll(".lang-dropdown.show").forEach(dropdown => dropdown.classList.remove("show"));
    return;
  }
  const { action, value, id, name } = actionEl.dataset;

  const actions = {
    toggleLang: () => {
      const switcher = actionEl.closest(".lang-switcher");
      const dropdown = switcher?.querySelector(".lang-dropdown");
      if (!dropdown) return;
      const willOpen = !dropdown.classList.contains("show");
      document.querySelectorAll(".lang-dropdown.show").forEach(item => item.classList.remove("show"));
      dropdown.classList.toggle("show", willOpen);
      actionEl.setAttribute("aria-expanded", willOpen ? "true" : "false");
      return;
    },
    setLang: () => setLang(value),
    setAuthMode: () => {
      state.role = value || "";
      state.screen = "welcome";
      render();
    },
    chooseLoginRole: () => {
      if (!["client", "pro"].includes(value)) return;
      state.role = value;
      state.screen = "welcome";
      render();
    },
    chooseRegisterRole: () => startRegister(value),
    login: () => login(),
    saveRegister: () => saveRegister(),
    nextRegister: () => nextRegister(),
    backRegister: () => {
      if (state.register.role === "pro") {
        state.register.step = 1;
        pendingRegistrationPassword = "";
        render();
      } else {
        state.screen = "welcome";
        render();
      }
    },
    migrateAccount: () => migrateLegacyAccount(),
    postponeMigration: () => {
      sessionStorage.setItem(LEGACY_SKIP_MIGRATION_KEY, "1");
      state.screen = "welcome";
      render();
    },
    startMigration: () => {
      state.screen = "migrate";
      render();
    },
    sendDiploma: () => {
      openExternal(`https://wa.me/${WHATSAPP_DIPLOMA_NUMBER}`);
    },
    forgotPassword: () => {
      openExternal(`https://wa.me/${WHATSAPP_DIPLOMA_NUMBER}`);
    },
    recoverAccount: () => {
      openExternal(`https://wa.me/${WHATSAPP_DIPLOMA_NUMBER}`);
    },
    reviewPro: () => {
      const proName = name || "الحرفي";
      openExternal(`https://wa.me/${WHATSAPP_DIPLOMA_NUMBER}?text=${encodeURIComponent(`تقييمي للحرفي ${proName} هو ... نجوم.\nملاحظاتي عليه:\n`)}`);
    },
    helpWhatsapp: () => {
      openExternal(`https://wa.me/${WHATSAPP_DIPLOMA_NUMBER}`);
    },
    logout: () => logout(),
    logoutFromBlocked: () => logout(),
    home: () => setScreen("home"),
    history: () => setScreen("history"),
    favorite: () => setScreen("favorite"),
    account: () => setScreen("account"),
    requests: () => setScreen("requests"),
    notes: () => setScreen("notes"),
    editAccount: () => { state.editingAccount = true; render(); },
    cancelEdit: () => { state.editingAccount = false; render(); },
    saveAccount: () => saveAccount(),
    deleteAccount: () => deleteAccount(),
    toggleFav: () => toggleFavorite(id),
    call: () => registerContact(id, () => {
      const phone = String(value || "").replace(/[^\d+]/g, "");
      if (phone) window.location.href = `tel:${phone}`;
    }),
    whatsapp: () => registerContact(id, () => openExternal(whatsappLink(value))),
    request: () => createRequest(id),
    saveRequestNote: () => saveRequestNote(id),
    saveNotes: () => saveNotes(),
    applyFilters: () => {
      if (state.filters.job !== DEFAULT_JOB_FILTER) {
        // keep the selected job
      }
      render();
    },
    clearFilters: () => {
      state.filters = { city: "", job: DEFAULT_JOB_FILTER, search: "" };
      state.filterOpen = false;
      try { history.replaceState(null, "", location.pathname + location.hash); } catch { /* ignore */ }
      render();
    },
    toggleFilter: () => { state.filterOpen = !state.filterOpen; render(); },
    showPro: () => {
      const pro = state.users.find(item => item.id === id);
      if (pro) renderProModal(pro);
    },
    closeProModal: () => document.getElementById("pro-modal")?.remove(),
    openGallery: () => {
      const pro = state.users.find(item => item.id === id);
      if (pro) renderGallery(pro, value);
    },
    closeGallery: () => document.getElementById("gallery-overlay")?.remove(),
    galleryPrev: () => {
      const pro = state.users.find(item => item.id === id);
      if (!pro) return;
      const current = Number(value) || 0;
      renderGallery(pro, current - 1);
    },
    galleryNext: () => {
      const pro = state.users.find(item => item.id === id);
      if (!pro) return;
      const current = Number(value) || 0;
      renderGallery(pro, current + 1);
    }
  };

  if (!actions[action]) return;
  const result = actions[action]();
  if (result?.catch) result.catch(error => showError("تعذر تنفيذ العملية.", error));
});

document.addEventListener("input", (event) => {
  const el = event.target;
  if (!el?.name) return;

  if (el.name === "search") state.filters.search = el.value;
  if (el.name === "cityFilter") state.filters.city = el.value;
  if (el.name === "notes") state.notes = el.value;
  if (el.name.startsWith("requestNote:")) {
    updateRequestNoteDraft(el.name.replace("requestNote:", ""), el.value);
  }
  if (el.closest("#register-form")) {
    if (el.name !== "password" && el.name !== "confirm") {
      state.register.data[el.name] = el.type === "checkbox" ? el.checked : el.value;
    }
  }
});

document.addEventListener("change", (event) => {
  const el = event.target;
  if (!el?.name) return;

  if (el.name === "jobFilter") {
    state.filters.job = el.value || DEFAULT_JOB_FILTER;
    render();
    return;
  }
  if (el.name === "cityFilter") {
    state.filters.city = el.value;
    return;
  }
  if (el.closest("#register-form") && el.name === "hasDiploma") {
    state.register.data.hasDiploma = el.checked;
    render();
  }
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  if (!form?.id) return;

  if (form.id === "login-form") {
    login();
    return;
  }
  if (form.id === "register-form") {
    if (state.register.role === "pro" && state.register.step === 1) nextRegister();
    else saveRegister();
    return;
  }
  if (form.id === "migration-form") {
    migrateLegacyAccount();
    return;
  }
  if (form.id === "account-form") {
    saveAccount();
    return;
  }
  if (form.id === "home-search-form") {
    const value = form.querySelector("input[name='search']")?.value || "";
    state.filters.search = value;
    render();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  document.getElementById("gallery-overlay")?.remove();
  document.getElementById("pro-modal")?.remove();
  document.querySelectorAll(".lang-dropdown.show").forEach(dropdown => dropdown.classList.remove("show"));
});

window.addEventListener("hashchange", () => {
  const page = location.hash.replace("#", "");
  const allowed = ["home", "history", "favorite", "account", "requests", "notes"];
  if (!allowed.includes(page)) return;
  if (!state.user) {
    state.screen = "welcome";
    render();
    return;
  }
  if (page === "requests" && state.user.role !== "pro") {
    state.screen = "home";
    render();
    return;
  }
  setScreen(page, false);
});

/* --------------------------------------------------------------------------
   Authentication actions
   -------------------------------------------------------------------------- */
function isValidUsername(username) {
  return /^[a-zA-Z0-9_]{3,32}$/.test(username) && !RESERVED_USERNAMES.has(username.toLowerCase());
}

function isValidFullName(fullName) {
  return /^[\p{L}\p{M}\s'’.-]{2,80}$/u.test(String(fullName || "").trim());
}

function isValidPhone(phone) {
  const normalized = normalizeLocalPhone(phone);
  const digits = normalized.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

function uuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `m-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readRegisterPassword() {
  if (state.register.role === "pro") return pendingRegistrationPassword;
  const form = document.querySelector("#register-form");
  return form?.querySelector("input[name='password']")?.value || "";
}

function readRegisterConfirmation() {
  const form = document.querySelector("#register-form");
  return form?.querySelector("input[name='confirm']")?.value || "";
}

async function login() {
  if (!state.role) return fail("يجب اختيار نوع الحساب أولاً.");
  const form = document.querySelector("#login-form");
  const username = form?.querySelector("input[name='username']")?.value.trim() || "";
  const password = form?.querySelector("input[name='password']")?.value || "";
  if (!username || !password) return fail("يرجى ملء جميع الحقول المطلوبة.");
  if (!(await initFirebase())) return fail("تعذر الاتصال بالخدمة. تحقق من الإنترنت.");

  try {
    const credential = await authFb.signInWithEmailAndPassword(
      auth,
      usernameToAuthEmail(username),
      password
    );
    return await establishSession(credential.user, state.role);
  } catch (error) {
    return showError("تعذر تسجيل الدخول.", error);
  }
}

function startRegister(role) {
  if (!["client", "pro"].includes(role)) return;
  state.register = { step: 1, role, data: {} };
  pendingRegistrationPassword = "";
  state.screen = "register";
  render();
}

async function nextRegister() {
  if (state.register.role !== "pro") return;
  const form = document.querySelector("#register-form");
  const username = form?.querySelector("input[name='username']")?.value.trim() || "";
  const password = form?.querySelector("input[name='password']")?.value || "";
  const confirm = form?.querySelector("input[name='confirm']")?.value || "";

  if (!username || !password || !confirm) return fail("يرجى ملء جميع الحقول المطلوبة.");
  if (!isValidUsername(username)) return fail("اسم المستخدم يجب أن يكون 3 إلى 32 حرفاً لاتينياً أو رقماً أو شرطة سفلية.");
  if (password.length < 8) return fail("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
  if (password.length > 128) return fail("كلمة المرور طويلة جداً.");
  if (password !== confirm) return fail("كلمة المرور وتأكيدها غير متطابقين.");

  hydrateRegisterDataFromForm();
  state.register.data.username = username;
  pendingRegistrationPassword = password;
  state.register.step = 2;
  render();
  return true;
}

function validateProfileData({ fullName, phone, city, role, whatsapp, job, address }) {
  if (!isValidFullName(fullName)) return "الإسم الكامل غير صالح.";
  if (!isValidPhone(phone)) return "رقم الهاتف غير صالح.";
  if (!CITIES.includes(city)) return "يجب اختيار مدينة من القائمة.";
  if (role === "pro") {
    if (!isValidPhone(whatsapp)) return "رقم واتساب غير صالح.";
    if (!JOBS.includes(job)) return "يجب اختيار حرفة من القائمة.";
    if (!address || String(address).trim().length < 3) return "يرجى إدخال عنوان صالح.";
    if (String(address).length > 200) return "العنوان طويل جداً.";
  }
  return "";
}

async function saveRegister() {
  const role = state.register.role === "pro" ? "pro" : "client";
  hydrateRegisterDataFromForm();
  const data = state.register.data;
  const username = String(data.username || "").trim();
  const password = readRegisterPassword();
  const confirm = readRegisterConfirmation();

  if (!username || !password) {
    if (role === "pro" && !password) {
      state.register.step = 1;
      render();
      return fail("أعد إدخال كلمة المرور.");
    }
    return fail("يرجى ملء جميع الحقول المطلوبة.");
  }
  if (!isValidUsername(username)) return fail("اسم المستخدم غير صالح أو محجوز.");
  if (password.length < 8) return fail("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
  if (password.length > 128) return fail("كلمة المرور طويلة جداً.");
  if (role === "client" && password !== confirm) return fail("كلمة المرور وتأكيدها غير متطابقين.");

  const fullName = String(data.fullName || "").trim();
  const phone = normalizeLocalPhone(data.phone);
  const city = String(data.city || "").trim();
  const whatsapp = role === "pro" ? normalizeLocalPhone(data.whatsapp) : "";
  const job = role === "pro" ? String(data.job || "") : "";
  const address = role === "pro" ? String(data.address || "").trim() : "";
  const validation = validateProfileData({ fullName, phone, city, role, whatsapp, job, address });
  if (validation) return fail(validation);

  if (!(await initFirebase())) return fail("تعذر الاتصال بالخدمة. تحقق من الإنترنت.");

  let credential;
  try {
    credential = await authFb.createUserWithEmailAndPassword(
      auth,
      usernameToAuthEmail(username),
      password
    );
  } catch (error) {
    return showError("تعذر إنشاء الحساب.", error);
  }

  const hasDiploma = role === "pro" && Boolean(data.hasDiploma);
  const profile = {
    id: uuid(),
    uid: credential.user.uid,
    role,
    username,
    usernameLower: normalizeUsername(username),
    fullName,
    phone,
    whatsapp,
    city,
    job,
    address,
    rating: "جديد",
    hasDiploma,
    verificationStatus: hasDiploma ? "pending" : "none",
    verified: false,
    status: "active",
    photoURL: "",
    workPhotos: [],
    createdAt: new Date().toISOString(),
    serverCreatedAt: fb.serverTimestamp(),
    updatedAt: fb.serverTimestamp()
  };

  try {
    await fb.setDoc(fb.doc(db, USERS_COLLECTION, credential.user.uid), profile);
  } catch (error) {
    await authFb.deleteUser(credential.user).catch(cleanupError => {
      console.error("Could not remove the Auth user after a profile write failure.", cleanupError);
    });
    return showError("تعذر حفظ ملف الحساب.", error);
  }

  pendingRegistrationPassword = "";
  state.register = { step: 1, role: "", data: {} };
  toast("تم إنشاء حسابك بنجاح.");
  return establishSession(credential.user, role);
}

async function migrateLegacyAccount() {
  const legacy = state.legacyClient;
  if (!legacy) return fail("لا يوجد حساب قديم على هذا الجهاز.");
  const form = document.querySelector("#migration-form");
  const username = form?.querySelector("input[name='username']")?.value.trim() || "";
  const password = form?.querySelector("input[name='password']")?.value || "";
  const confirm = form?.querySelector("input[name='confirm']")?.value || "";

  if (!username || !password || !confirm) return fail("يرجى ملء جميع الحقول المطلوبة.");
  if (!isValidUsername(username)) return fail("اسم المستخدم غير صالح أو محجوز.");
  if (password.length < 8) return fail("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
  if (password !== confirm) return fail("كلمة المرور وتأكيدها غير متطابقين.");

  const fullName = String(legacy.fullName || "").trim();
  const phone = normalizeLocalPhone(legacy.phone);
  const city = String(legacy.city || "").trim();
  if (!fullName || !isValidPhone(phone)) return fail("بيانات الحساب القديم غير مكتملة.");
  if (!city) return fail("بيانات الحساب القديم غير مكتملة.");

  if (!(await initFirebase())) return fail("تعذر الاتصال بالخدمة. تحقق من الإنترنت.");

  let credential;
  try {
    credential = await authFb.createUserWithEmailAndPassword(
      auth,
      usernameToAuthEmail(username),
      password
    );
  } catch (error) {
    return showError("تعذر ترقية الحساب.", error);
  }

  const profile = {
    id: legacy.id || uuid(),
    uid: credential.user.uid,
    role: "client",
    username,
    usernameLower: normalizeUsername(username),
    fullName,
    phone,
    whatsapp: "",
    city,
    job: "",
    address: "",
    rating: "جديد",
    hasDiploma: false,
    verificationStatus: "none",
    verified: false,
    status: "active",
    photoURL: "",
    workPhotos: [],
    createdAt: legacy.createdAt || new Date().toISOString(),
    serverCreatedAt: fb.serverTimestamp(),
    updatedAt: fb.serverTimestamp()
  };

  try {
    await fb.setDoc(fb.doc(db, USERS_COLLECTION, credential.user.uid), profile);
  } catch (error) {
    await authFb.deleteUser(credential.user).catch(cleanupError => {
      console.error("Could not remove the Auth user after a profile write failure.", cleanupError);
    });
    return showError("تعذر حفظ ملف الحساب.", error);
  }

  remove(LEGACY_CLIENT_KEY);
  sessionStorage.removeItem(LEGACY_SKIP_MIGRATION_KEY);
  state.legacyClient = null;
  toast(t("accountSecured"));
  return establishSession(credential.user, "client");
}

/* --------------------------------------------------------------------------
   Profile, requests and local data actions
   -------------------------------------------------------------------------- */
function hydrateRegisterDataFromForm() {
  const form = document.querySelector("#register-form");
  if (!form) return;
  const data = new FormData(form);
  for (const [key, value] of data.entries()) {
    if (key === "password" || key === "confirm") continue;
    state.register.data[key] = String(value);
  }
  for (const checkbox of form.querySelectorAll("input[type='checkbox'][name]")) {
    if (checkbox.name === "password" || checkbox.name === "confirm") continue;
    state.register.data[checkbox.name] = checkbox.checked;
  }
}

async function saveAccount() {
  if (!state.user) return fail(t("loginRequired"));
  const form = document.querySelector("#account-form");
  if (!form) return false;

  const fullName = form.querySelector("input[name='fullName']")?.value.trim() || "";
  const phone = normalizeLocalPhone(form.querySelector("input[name='phone']")?.value || "");
  const city = form.querySelector("input[name='city']")?.value.trim() || "";
  const whatsapp = state.user.role === "pro" ? normalizeLocalPhone(form.querySelector("input[name='whatsapp']")?.value || "") : "";
  const job = state.user.role === "pro" ? form.querySelector("select[name='job']")?.value || "" : "";
  const address = state.user.role === "pro" ? form.querySelector("input[name='address']")?.value.trim() || "" : "";
  const validation = validateProfileData({
    fullName, phone, city, role: state.user.role, whatsapp, job, address
  });
  if (validation) return fail(validation);

  if (!(await initFirebase())) return fail("تعذر الاتصال بالخدمة. تحقق من الإنترنت.");

  const updates = {
    fullName,
    phone,
    city,
    updatedAt: fb.serverTimestamp()
  };
  if (state.user.role === "pro") {
    updates.whatsapp = whatsapp;
    updates.job = job;
    updates.address = address;
  }

  try {
    await fb.updateDoc(
      fb.doc(db, USERS_COLLECTION, state.user.docId || state.user.uid),
      updates
    );
  } catch (error) {
    return showError("تعذر حفظ التعديلات.", error);
  }

  state.user = normalizeUser({ ...state.user, ...updates, updatedAt: new Date().toISOString() });
  save(SESSION_CACHE_KEY, state.user);
  state.users = state.users.map(item => item.uid === state.user.uid ? state.user : item);
  save("mallem_users", state.users);
  state.editingAccount = false;
  toast("تم حفظ التعديلات.");
  render();
  return true;
}

async function deleteAccount() {
  if (!state.user) return fail(t("loginRequired"));
  if (!confirm("هل أنت متأكد من حذف الحساب؟ لا يمكن استعادته بعد الحذف.")) return false;
  if (!(await initFirebase())) return fail("تعذر الاتصال بالخدمة. تحقق من الإنترنت.");

  try {
    const current = auth.currentUser;
    if (!current) return fail(t("loginRequired"));
    const email = current.email;
    if (email) {
      const password = window.prompt("أدخل كلمة المرور لتأكيد حذف الحساب:");
      if (password === null) return false;
      if (!password) return fail("كلمة المرور مطلوبة لتأكيد الحذف.");
      const credential = authFb.EmailAuthProvider.credential(email, password);
      await authFb.reauthenticateWithCredential(current, credential);
    }

    await fb.deleteDoc(fb.doc(db, USERS_COLLECTION, state.user.docId || state.user.uid));
    removeUserLocalData();
    await authFb.deleteUser(current);
    remove(SESSION_CACHE_KEY);
    remove("mallem_users");
    remove("mallem_blocked");
    state.user = null;
    state.firebaseUser = null;
    state.requests = [];
    state.favorites = [];
    state.history = [];
    state.notes = "";
    state.screen = "welcome";
    clearInterval(syncInterval);
    syncInterval = null;
    render();
    toast("تم حذف الحساب.");
    return true;
  } catch (error) {
    return showError("تعذر حذف الحساب.", error);
  }
}

async function logout() {
  clearInterval(syncInterval);
  syncInterval = null;
  state.user = null;
  state.firebaseUser = null;
  state.requests = [];
  state.favorites = [];
  state.history = [];
  state.notes = "";
  state.blocked = null;
  state.editingAccount = false;
  state.screen = "welcome";
  remove(SESSION_CACHE_KEY);
  remove("mallem_users");
  remove("mallem_blocked");
  if (authFb && auth) await authFb.signOut(auth).catch(error => console.warn("Firebase sign out failed.", error));
  render();
}

function saveNotes() {
  saveScoped("mallem_notes", state.notes);
  toast("تم حفظ الملاحظات.");
}

function updateRequestNoteDraft(id, note) {
  state.requests = state.requests.map(request => request.id === id ? { ...request, note } : request);
}

async function saveRequestNote(id) {
  const request = state.requests.find(item => item.id === id);
  if (!request) return fail("الطلب غير متوفر.");
  saveScoped("mallem_requests", state.requests);
  if (request.docId) {
    if (!(await initFirebase())) return fail("تعذر الاتصال بالخدمة. تحقق من الإنترنت.");
    try {
      await fb.updateDoc(fb.doc(db, REQUESTS_COLLECTION, request.docId), {
        note: String(request.note || "").slice(0, 2000),
        updatedAt: fb.serverTimestamp()
      });
    } catch (error) {
      return showError("تعذر حفظ ملاحظة الطلب.", error);
    }
  }
  toast("تم حفظ ملاحظات الطلب.");
  return true;
}

async function createRequest(id) {
  if (!state.user) return fail(t("loginRequired"));
  const pro = state.users.find(item => item.id === id);
  if (!pro) return fail("هذا الحرفي غير متوفر.");
  if (!state.firebaseUser) return fail(t("loginRequired"));

  if (!pro.uid || !pro.docId) {
    return fail("لا يمكن إنشاء الطلب لهذا الحساب حالياً. تواصل مع الحرفي مباشرة.");
  }

  const request = {
    id: uuid(),
    proId: pro.id,
    proUid: pro.uid,
    proDocId: pro.docId,
    clientId: state.user.id || state.user.uid,
    clientUid: state.user.uid,
    clientName: displayName(state.user),
    clientPhone: state.user.phone,
    city: state.user.city || "",
    job: pro.job || "",
    createdAt: new Date().toISOString()
  };

  if (!state.isOnline) {
    state.requests.push({ ...request, pending: true });
    saveScoped("mallem_requests", state.requests);
    toast("تم حفظ الطلب محلياً. سيتم إرساله عند توفر اتصال.");
    render();
    return true;
  }

  if (!(await initFirebase())) return fail("تعذر الاتصال بالخدمة. تحقق من الإنترنت.");
  try {
    const remote = await fb.addDoc(fb.collection(db, REQUESTS_COLLECTION), {
      ...request,
      serverCreatedAt: fb.serverTimestamp()
    });
    state.requests.push({ ...request, docId: remote.id });
    saveScoped("mallem_requests", state.requests);
    toast("تم إرسال الطلب إلى الحرفي.");
    render();
    return true;
  } catch (error) {
    return showError("تعذر إنشاء الطلب.", error);
  }
}

/* --------------------------------------------------------------------------
   Local view state
   -------------------------------------------------------------------------- */
function filteredPros() {
  const query = state.filters.search.trim().toLowerCase();
  const userCity = state.user?.city?.trim() || "";
  return state.users
    .filter(pro => pro?.role === "pro")
    .filter(pro => {
      const text = `${displayName(pro)} ${pro.username || ""} ${pro.job || ""} ${pro.city || ""} ${pro.address || ""}`.toLowerCase();
      return pro.status !== "blocked"
        && (!query || text.includes(query))
        && (!state.filters.city || pro.city === state.filters.city)
        && (state.filters.job === DEFAULT_JOB_FILTER || pro.job === state.filters.job);
    })
    .sort((a, b) => {
      if (!userCity) return 0;
      const aCity = (a.city || "").trim() === userCity ? 0 : 1;
      const bCity = (b.city || "").trim() === userCity ? 0 : 1;
      return aCity - bCity;
    });
}

function toggleFavorite(id) {
  if (!id) return;
  state.favorites = state.favorites.includes(id)
    ? state.favorites.filter(item => item !== id)
    : [...state.favorites, id];
  saveScoped("mallem_favorites", state.favorites);
  render();
}

function registerContact(id, callback) {
  if (id) {
    state.history = [id, ...state.history.filter(item => item !== id)].slice(0, 30);
    saveScoped("mallem_history", state.history);
  }
  callback();
}

function setScreen(screen, updateHash = true) {
  if (!state.user && !["welcome", "register", "migrate"].includes(screen)) {
    state.screen = "welcome";
    render();
    return;
  }
  if (screen === "requests" && state.user?.role !== "pro") screen = "home";
  state.screen = screen;
  if (updateHash && ["home", "history", "favorite", "account", "requests", "notes"].includes(screen)) {
    if (location.hash !== `#${screen}`) location.hash = screen;
  }
  syncThenRender();
}

/* --------------------------------------------------------------------------
   Start
   -------------------------------------------------------------------------- */
init();




