import { db } from "./firebase-config.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

const grid       = document.getElementById("matchesGrid");
const emptyState = document.getElementById("emptyState");
const modal      = document.getElementById("streamModal");
const frame      = document.getElementById("streamFrame");
const modalTitle = document.getElementById("modalTitle");
const modalEvents= document.getElementById("modalEvents");
const tabs       = document.querySelectorAll(".tab");

let allMatches = [];
let currentFilter = "all";

/* ====== الاستماع اللحظي ====== */
onValue(ref(db, "kora-plus/matches"), (snap) => {
  const data = snap.val() || {};
  allMatches = Object.entries(data).map(([id, m]) => ({ id, ...m }));
  render();
});

/* ====== الفلترة ====== */
tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    tabs.forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    currentFilter = tab.dataset.filter;
    render();
  });
});

/* ====== الرسم ====== */
function render() {
  const filtered = currentFilter === "all"
    ? allMatches
    : allMatches.filter(m => m.status === currentFilter);

  grid.innerHTML = "";
  emptyState.classList.toggle("hidden", filtered.length > 0);

  filtered.forEach(m => grid.appendChild(createCard(m)));
}

/* ====== الكارت ====== */
function createCard(m) {
  const card = document.createElement("div");
  card.className = "match-card";

  const isLive     = m.status === "live";
  const isUpcoming = m.status === "upcoming";
  const statusText = { live: "مباشر", upcoming: "قادمة", finished: "انتهت" }[m.status] || "";

  card.innerHTML = `
    <span class="status-badge status-${m.status}">${statusText}</span>
    <span class="league-badge">${m.league || "دوري"}</span>

    <div class="teams-row">
      <div class="team">
        <img src="${m.homeLogo || 'https://via.placeholder.com/62/1a1c2e/00e676?text=H'}" alt="" />
        <span class="team-name">${m.homeTeam || "الفريق الأول"}</span>
      </div>

      <div class="score-center">
        ${isUpcoming
          ? `<div class="score vs">VS</div><div class="minute">${m.date || ""}</div>`
          : `<div class="score">${m.homeScore ?? 0} - ${m.awayScore ?? 0}</div>
             ${isLive ? `<div class="minute">${m.minute ? "د " + m.minute : "مباشر"}</div>` : ""}`
        }
      </div>

      <div class="team">
        <img src="${m.awayLogo || 'https://via.placeholder.com/62/1a1c2e/00e676?text=A'}" alt="" />
        <span class="team-name">${m.awayTeam || "الفريق الثاني"}</span>
      </div>
    </div>

    <button class="watch-btn" ${(!isLive || !m.streamUrl) ? "disabled" : ""}>
      ▶ ${isLive && m.streamUrl ? "مشاهدة مباشرة" : isUpcoming ? "لم تبدأ بعد" : "انتهت"}
    </button>
  `;

  if (isLive && m.streamUrl) {
    card.querySelector(".watch-btn").addEventListener("click", () => openStream(m));
  }
  return card;
}

/* ====== Modal المشاهدة ====== */
function openStream(m) {
  modalTitle.textContent = `${m.homeTeam} × ${m.awayTeam}`;
  frame.src = m.streamUrl;

  modalEvents.innerHTML = "";
  if (m.events) {
    Object.values(m.events).forEach(ev => {
      const div = document.createElement("div");
      div.className = `event-item ${ev.type}`;
      const icons = { goal: "⚽", yellow: "🟨", red: "🟥" };
      div.textContent = `${icons[ev.type] || ""} د${ev.minute} — ${ev.player} (${ev.team === "home" ? m.homeTeam : m.awayTeam})`;
      modalEvents.appendChild(div);
    });
  }
  modal.classList.remove("hidden");
}

document.getElementById("closeModal").addEventListener("click", () => {
  modal.classList.add("hidden");
  frame.src = "";
});
modal.addEventListener("click", e => { if (e.target === modal) {
  modal.classList.add("hidden");
  frame.src = "";
}});
document.getElementById("closeModal").addEventListener("click", () => {
  modal.classList.add("hidden");
  frame.src = "";
});
