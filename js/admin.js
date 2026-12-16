// js/admin.js
import { auth, db } from "./firebase-config.js";
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  ref, onValue, set, update, remove, push, get
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

const loginSection = document.getElementById("loginSection");
const adminPanel   = document.getElementById("adminPanel");
const loginMsg     = document.getElementById("loginMsg");

// ✅ تسجيل الدخول
document.getElementById("loginBtn").addEventListener("click", async () => {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (e) {
    loginMsg.textContent = "❌ " + e.message;
  }
});

// ✅ التحقق من الأدمن عند تغير الحالة
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    loginSection.classList.remove("hidden");
    adminPanel.classList.add("hidden");
    return;
  }
  // تحقق إذا UID موجود في قائمة الأدمن
  const adminSnap = await get(ref(db, `kora-plus/admins/${user.uid}`));
  if (adminSnap.val() === true) {
    loginSection.classList.add("hidden");
    adminPanel.classList.remove("hidden");
    loadMatches();
  } else {
    loginMsg.textContent = "⛔ ليس لديك صلاحيات أدمن";
    await signOut(auth);
  }
});

// ✅ إضافة / تعديل
document.getElementById("saveBtn").addEventListener("click", async () => {
  const id = document.getElementById("matchId").value.trim();
  const match = {
    homeTeam:  document.getElementById("homeTeam").value,
    awayTeam:  document.getElementById("awayTeam").value,
    homeLogo:  document.getElementById("homeLogo").value,
    awayLogo:  document.getElementById("awayLogo").value,
    homeScore: Number(document.getElementById("homeScore").value) || 0,
    awayScore: Number(document.getElementById("awayScore").value) || 0,
    minute:    document.getElementById("minute").value,
    status:    document.getElementById("status").value,
    league:    document.getElementById("league").value,
    date:      document.getElementById("date").value,
    streamUrl: document.getElementById("streamUrl").value
  };

  if (!match.homeTeam || !match.awayTeam) return alert("أدخل أسماء الفرق");

  const key = id || push(ref(db, "kora-plus/matches")).key;
  await set(ref(db, `kora-plus/matches/${key}`), match);
  alert("✅ تم الحفظ");
  clearForm();
});

function clearForm() {
  ["matchId","homeTeam","awayTeam","homeLogo","awayLogo","minute","league","date","streamUrl"]
    .forEach(id => document.getElementById(id).value = "");
  document.getElementById("homeScore").value = 0;
  document.getElementById("awayScore").value = 0;
}

// ✅ عرض القائمة للمسؤول
function loadMatches() {
  const list = document.getElementById("adminMatches");
  onValue(ref(db, "kora-plus/matches"), (snap) => {
    list.innerHTML = "";
    const data = snap.val() || {};
    Object.entries(data).forEach(([id, m]) => {
      const row = document.createElement("div");
      row.className = "admin-row";
      row.innerHTML = `
        <span>${m.homeTeam} ${m.homeScore ?? 0} - ${m.awayScore ?? 0} ${m.awayTeam}</span>
        <span class="badge ${m.status}">${m.status}</span>
        <button data-edit="${id}">✏️ تعديل</button>
        <button data-del="${id}" class="danger">🗑 حذف</button>
      `;
      list.appendChild(row);
    });

    // أحداث التعديل/الحذف
    list.querySelectorAll("[data-edit]").forEach(btn => {
      btn.onclick = () => {
        const m = data[btn.dataset.edit];
        document.getElementById("matchId").value = btn.dataset.edit;
        document.getElementById("homeTeam").value = m.homeTeam;
        document.getElementById("awayTeam").value = m.awayTeam;
        document.getElementById("homeLogo").value = m.homeLogo || "";
        document.getElementById("awayLogo").value = m.awayLogo || "";
        document.getElementById("homeScore").value = m.homeScore ?? 0;
        document.getElementById("awayScore").value = m.awayScore ?? 0;
        document.getElementById("minute").value = m.minute || "";
        document.getElementById("status").value = m.status;
        document.getElementById("league").value = m.league || "";
        document.getElementById("date").value = m.date || "";
        document.getElementById("streamUrl").value = m.streamUrl || "";
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
    });

    list.querySelectorAll("[data-del]").forEach(btn => {
      btn.onclick = async () => {
        if (confirm("هل أنت متأكد من الحذف؟")) {
          await remove(ref(db, `kora-plus/matches/${btn.dataset.del}`));
        }
      };
    });
  });
}
