import { auth, db } from "./firebase-config.js";
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  ref, onValue, set, remove, push, update, get
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

const ADMIN_PHONE = "01152800730";     // ← رقمك (هو نفسه كلمة السر)
const EMAIL_SUFFIX = "@koraplus.app";
const ADMIN_PASSWORD = "01152800730";  // ← كلمة السر = رقم التليفون
/* ====== عناصر الصفحة ====== */
const loginScreen = document.getElementById("loginScreen");
const dashboard   = document.getElementById("dashboard");
const loginMsg    = document.getElementById("loginMsg");
const loginBtn    = document.getElementById("loginBtn");

/* ====== تسجيل الدخول ====== */
loginBtn.addEventListener("click", async () => {
  const phone = document.getElementById("phone").value.trim();
  const pass  = document.getElementById("password").value.trim();

 loginBtn.addEventListener("click", async () => {
  const phone = document.getElementById("phone").value.trim();
  const pass  = document.getElementById("password").value.trim();

  if (!phone || !pass) {
    setMsg("⚠️ املأ البيانات كاملة", "error");
    return;
  }

  // التحقق: الرقم لازم يكون رقمك + كلمة السر لازم تكون نفس الرقم
  if (phone !== ADMIN_PHONE || pass !== ADMIN_PASSWORD) {
    setMsg("⛔ البيانات غير صحيحة", "error");
    return;
  }

  try {
    setMsg("⏳ جاري التحقق...", "");
    await signInWithEmailAndPassword(auth, phone + EMAIL_SUFFIX, pass);
    setMsg("✅ تم الدخول بنجاح", "success");
  } catch (e) {
    const msgs = {
      "auth/invalid-credential": "بيانات غير صحيحة",
      "auth/wrong-password": "كلمة المرور خاطئة",
      "auth/user-not-found": "الحساب غير موجود في Firebase",
      "auth/invalid-email": "صيغة الرقم خاطئة"
    };
    setMsg("❌ " + (msgs[e.code] || "تعذّر تسجيل الدخول"), "error");
  }
});
function setMsg(text, cls = "") {
  loginMsg.textContent = text;
  loginMsg.className = "msg " + cls;
}

/* ====== مراقبة الحالة ====== */
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    loginScreen.classList.remove("hidden");
    dashboard.classList.add("hidden");
    return;
  }
  // تحقق من الرقم
  if (!user.email.startsWith(ADMIN_PHONE)) {
    await signOut(auth);
    return;
  }
  loginScreen.classList.add("hidden");
  dashboard.classList.remove("hidden");
  initDashboard();
});

/* ====== التبويبات ====== */
document.querySelectorAll(".nav-item").forEach(item => {
  item.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(i => i.classList.remove("active"));
    item.classList.add("active");

    const tab = item.dataset.tab;
    document.getElementById("tabMatches").classList.toggle("hidden", tab !== "matches");
    document.getElementById("tabAdd").classList.toggle("hidden", tab !== "add");
    document.getElementById("pageTitle").textContent =
      tab === "matches" ? "📋 إدارة المباريات" : "➕ إضافة مباراة";
  });
});

/* ====== خروج ====== */
document.getElementById("logoutBtn").addEventListener("click", () => signOut(auth));

/* ====== بيانات المباريات ====== */
let allMatches = {};

function initDashboard() {
  onValue(ref(db, "kora-plus/matches"), (snap) => {
    allMatches = snap.val() || {};
    renderList();
    updateStats();
  });
}

/* ====== الإحصائيات ====== */
function updateStats() {
  const arr = Object.values(allMatches);
  document.getElementById("statTotal").textContent    = arr.length;
  document.getElementById("statLive").textContent     = arr.filter(m => m.status === "live").length;
  document.getElementById("statUpcoming").textContent = arr.filter(m => m.status === "upcoming").length;
  document.getElementById("statFinished").textContent = arr.filter(m => m.status === "finished").length;
}

/* ====== قائمة المباريات ====== */
function renderList() {
  const list = document.getElementById("matchesList");
  const entries = Object.entries(allMatches);

  if (!entries.length) {
    list.innerHTML = `<div class="admin-match-row" style="justify-content:center;color:#888">
      لا توجد مباريات — أضف أول مباراة من تبويب "إضافة مباراة"
    </div>`;
    return;
  }

  list.innerHTML = "";
  entries.forEach(([id, m]) => {
    const row = document.createElement("div");
    row.className = "admin-match-row";
    row.innerHTML = `
      <div class="row-teams">
        <span>${m.homeTeam || "?"}</span>
        <span class="row-score">${m.homeScore ?? 0} - ${m.awayScore ?? 0}</span>
        <span>${m.awayTeam || "?"}</span>
      </div>
      <span class="row-badge ${m.status}">
        ${{ live: "مباشر", upcoming: "قادمة", finished: "انتهت" }[m.status] || m.status}
      </span>
      <div class="row-actions">
        <button class="btn-edit" data-edit="${id}">✏️ تعديل</button>
        <button class="btn-delete" data-delete="${id}">🗑️ حذف</button>
      </div>
    `;
    list.appendChild(row);
  });

  list.querySelectorAll("[data-edit]").forEach(btn => {
    btn.onclick = () => editMatch(btn.dataset.edit);
  });
  list.querySelectorAll("[data-delete]").forEach(btn => {
    btn.onclick = () => deleteMatch(btn.dataset.delete);
  });
}

/* ====== إضافة/تعديل ====== */
document.getElementById("matchForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const match = {
    homeTeam:  document.getElementById("homeTeam").value.trim(),
    awayTeam:  document.getElementById("awayTeam").value.trim(),
    homeLogo:  document.getElementById("homeLogo").value.trim(),
    awayLogo:  document.getElementById("awayLogo").value.trim(),
    homeScore: Number(document.getElementById("homeScore").value) || 0,
    awayScore: Number(document.getElementById("awayScore").value) || 0,
    minute:    document.getElementById("minute").value.trim(),
    league:    document.getElementById("league").value.trim(),
    date:      document.getElementById("date").value.trim(),
    status:    document.getElementById("status").value,
    streamUrl: document.getElementById("streamUrl").value.trim()
  };

  const editId = document.getElementById("editId").value;
  const key = editId || push(ref(db, "kora-plus/matches")).key;

  try {
    await set(ref(db, `kora-plus/matches/${key}`), match);
    alert("✅ تم الحفظ بنجاح");
    resetForm();
    // التبديل لتبويب المباريات
    document.querySelector('[data-tab="matches"]').click();
  } catch (err) {
    alert("❌ فشل الحفظ: " + err.message);
  }
});

function editMatch(id) {
  const m = allMatches[id];
  if (!m) return;

  document.getElementById("editId").value      = id;
  document.getElementById("homeTeam").value    = m.homeTeam || "";
  document.getElementById("awayTeam").value    = m.awayTeam || "";
  document.getElementById("homeLogo").value    = m.homeLogo || "";
  document.getElementById("awayLogo").value    = m.awayLogo || "";
  document.getElementById("homeScore").value   = m.homeScore ?? 0;
  document.getElementById("awayScore").value   = m.awayScore ?? 0;
  document.getElementById("minute").value      = m.minute || "";
  document.getElementById("league").value      = m.league || "";
  document.getElementById("date").value        = m.date || "";
  document.getElementById("status").value      = m.status || "live";
  document.getElementById("streamUrl").value   = m.streamUrl || "";

  document.querySelector('[data-tab="add"]').click();
  document.getElementById("pageTitle").textContent = "✏️ تعديل مباراة";
}

async function deleteMatch(id) {
  if (!confirm("هل أنت متأكد من حذف هذه المباراة؟")) return;
  await remove(ref(db, `kora-plus/matches/${id}`));
}

/* ====== Reset ====== */
document.getElementById("resetForm").addEventListener("click", resetForm);
function resetForm() {
  document.getElementById("matchForm").reset();
  document.getElementById("editId").value = "";
  document.getElementById("homeScore").value = 0;
  document.getElementById("awayScore").value = 0;
  document.getElementById("pageTitle").textContent = "➕ إضافة مباراة";
}
