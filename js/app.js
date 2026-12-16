// js/app.js
import { db } from "./firebase-config.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";

const liveEl     = document.getElementById("liveMatches");
const upcomingEl = document.getElementById("upcomingMatches");
const finishedEl = document.getElementById("finishedMatches");
const modal      = document.getElementById("streamModal");
const frame      = document.getElementById("streamFrame");
const modalTitle = document.getElementById("modalTitle");

const matchesRef = ref(db, "kora-plus/matches");

onValue(matchesRef, (snapshot) => {
  const data = snapshot.val() || {};
  const matches = Object.entries(data).map(([id, m]) => ({ id, ...m }));

  liveEl.innerHTML     = "";
  upcomingEl.innerHTML = "";
  finishedEl.innerHTML = "";

  matches.forEach((m) => {
    const card = createMatchCard(m);
    if (m.status === "live")      liveEl.appendChild(card);
    else if (m.status === "upcoming") upcomingEl.appendChild(card);
    else if (m.status === "finished") finishedEl.appendChild(card);
  });
});

function createMatchCard(m) {
  const card = document.createElement("div");
  card.className = "match-card";
  card.innerHTML = `
    <div class="league">${m.league || "دوري"}</div>
    <div class="teams">
      <div class="team">
        <img src="${m.homeLogo || 'https://via.placeholder.com/60'}" alt="" />
        <span>${m.homeTeam}</span>
      </div>
      <div class="score-box">
        <div class="score">${m.homeScore ?? 0} - ${m.awayScore ?? 0}</div>
        <div class="minute">${m.minute || m.date || ""}</div>
      </div>
      <div class="team">
        <img src="${m.awayLogo || 'https://via.placeholder.com/60'}" alt="" />
        <span>${m.awayTeam}</span>
      </div>
    </div>
    ${m.status === "live" ? `<button class="watch-btn" data-url="${m.streamUrl || ''}" data-title="${m.homeTeam} vs ${m.awayTeam}">▶ مشاهدة</button>` : ""}
  `;

  // ربط زر المشاهدة
  const btn = card.querySelector(".watch-btn");
  if (btn) {
    btn.addEventListener("click", () => {
      modalTitle.textContent = btn.dataset.title;
      frame.src = btn.dataset.url;
      modal.classList.remove("hidden");
    });
  }
  return card;
}

document.getElementById("closeModal").addEventListener("click", () => {
  modal.classList.add("hidden");
  frame.src = "";
});
