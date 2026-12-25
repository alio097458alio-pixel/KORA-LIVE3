(() => {
  const $ = (s) => document.querySelector(s);
  const state = { matches: [], page: 1, hasNext: false, filter: "all", league: "all", search: "", selected: null, hls: null };
  const config = window.KORA_CONFIG || {};
  const grid = $("#matchesGrid");
  const notice = $("#notice");

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const safeURL = (value) => {
    try { const u = new URL(value); return ["https:","http:"].includes(u.protocol) ? u.href : ""; }
    catch { return ""; }
  };
  const todayDDMMYYYY = () => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2,"0")}${String(d.getMonth()+1).padStart(2,"0")}${d.getFullYear()}`;
  };
  const formatTime = (stamp) => {
    const n = Number(stamp);
    if (!Number.isFinite(n)) return "--:--";
    return new Intl.DateTimeFormat("ar-EG",{hour:"2-digit",minute:"2-digit"}).format(new Date(n < 1e12 ? n*1000 : n));
  };
  const isLive = (m) => String(m.match_status || "").toLowerCase() === "live";
  const teamName = (m, side) => m[side === "home" ? "home_team_name" : "away_team_name"] || (side === "home" ? "الفريق الأول" : "الفريق الثاني");
  const teamLogo = (m, side) => safeURL(m[side === "home" ? "home_team_logo" : "away_team_logo"]);
  const score = (m, side) => m[side === "home" ? "homeTeamScore" : "awayTeamScore"];
  const statusText = (m) => {
    const s = String(m.match_status || "").toLowerCase();
    if (s === "live") return "مباشر الآن";
    if (s === "vs") return "لم تبدأ";
    if (s === "finished" || s === "ft" || s === "done") return "انتهت";
    return s ? escapeHTML(s) : "موعد المباراة";
  };
  const placeholderLogo = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='29' fill='%231b4938'/%3E%3Ctext x='32' y='42' font-size='28' text-anchor='middle' fill='%23d9b66b'%3E⚽%3C/text%3E%3C/svg%3E";

  async function requestMatches({reset=false, status, date}={}) {
    if (!config.apiUrl) {
      renderSetup();
      return;
    }
    if (reset) { state.page = 1; state.matches = []; }
    if (state.page === 1) {
      grid.innerHTML = `<div class="loading-state"><span class="loader"></span><b>جاري تحميل المباريات</b><small>لحظات ونعود إليك...</small></div>`;
    }
    notice.hidden = true;
    try {
      const params = new URLSearchParams({page:String(state.page)});
      if (status) params.set("status",status);
      if (date) params.set("date",date);
      const response = await fetch(`${config.apiUrl}?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
      const rows = Array.isArray(data.matches) ? data.matches : [];
      state.matches = reset || state.page === 1 ? rows : state.matches.concat(rows);
      state.hasNext = Boolean(data.pagination && data.pagination.hasNext);
      render();
      $("#lastUpdate").textContent = new Intl.DateTimeFormat("ar-EG",{hour:"2-digit",minute:"2-digit"}).format(new Date());
    } catch (err) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-icon">!</div><b>تعذر تحميل المباريات</b><small>${escapeHTML(err.message)}</small></div>`;
      notice.hidden = false;
      notice.textContent = "تحقق من نشر Firebase Function وإعداد رابطها، ثم راجع حالة اشتراك RapidAPI.";
    }
  }

  function renderSetup() {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">⚙</div><b>الموقع جاهز للاتصال بمصدر المباريات</b><small>باقي إعداد رابط Firebase Function في الملف assets/js/config.js ثم نشر الموقع.</small></div>`;
    notice.hidden = false;
    notice.textContent = "لم يتم إعداد رابط API بعد. مفتاح RapidAPI يجب أن يبقى محفوظًا داخل Firebase Secret وليس في ملفات الموقع.";
    $("#liveCount").textContent = "—"; $("#allCount").textContent = "—";
  }

  function getFiltered() {
    return state.matches.filter(m => {
      const live = isLive(m);
      if (state.filter === "live" && !live) return false;
      if (state.filter === "today" && !m.match_time) return false;
      const league = m.league_name || "بطولة أخرى";
      if (state.league !== "all" && league !== state.league) return false;
      const q = state.search.trim().toLocaleLowerCase();
      if (q && ![teamName(m,"home"),teamName(m,"away"),league].join(" ").toLocaleLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderLeagueFilters() {
    const leagues = [...new Set(state.matches.map(m => m.league_name || "بطولة أخرى"))];
    $("#leagueFilters").innerHTML = `<button class="league-chip ${state.league==="all"?"active":""}" data-league="all">كل البطولات</button>` +
      leagues.map(l => `<button class="league-chip ${state.league===l?"active":""}" data-league="${escapeHTML(l)}">${escapeHTML(l)}</button>`).join("");
    $("#leagueFilters").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      state.league = b.dataset.league; renderLeagueFilters(); renderCards();
    }));
  }

  function renderCards() {
    const rows = getFiltered();
    if (!rows.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-icon">⚽</div><b>لا توجد مباريات مطابقة</b><small>جرّب تغيير البحث أو اختيار تصنيف آخر.</small></div>`;
      return;
    }
    grid.innerHTML = rows.map((m, i) => {
      const live = isLive(m);
      const leagueLogo = safeURL(m.league_logo);
      const hLogo = teamLogo(m,"home") || placeholderLogo;
      const aLogo = teamLogo(m,"away") || placeholderLogo;
      const hs = score(m,"home"), as = score(m,"away");
      const hasScore = hs !== undefined && as !== undefined && hs !== null && as !== null && hs !== "" && as !== "";
      const scoreHTML = hasScore ? `${escapeHTML(hs)} - ${escapeHTML(as)}` : "VS";
      return `<article class="match-card" data-index="${state.matches.indexOf(m)}" tabindex="0" role="button" aria-label="تفاصيل مباراة ${escapeHTML(teamName(m,"home"))} و${escapeHTML(teamName(m,"away"))}">
        <div class="match-meta"><span class="league-name">${leagueLogo?`<img src="${leagueLogo}" alt="">`:""}${escapeHTML(m.league_name || "بطولة أخرى")}</span>
        <span class="${live?"live-label":"status-label"}">${live?'<i class="pulse"></i>':""}${statusText(m)}</span></div>
        <div class="teams-row">
          <div class="team"><img src="${hLogo}" alt="" onerror="this.src='${placeholderLogo}'"><b>${escapeHTML(teamName(m,"home"))}</b></div>
          <div class="score">${scoreHTML}<small>${formatTime(m.match_time)}</small></div>
          <div class="team away"><img src="${aLogo}" alt="" onerror="this.src='${placeholderLogo}'"><b>${escapeHTML(teamName(m,"away"))}</b></div>
        </div>
        <div class="card-bottom"><span>${live?"تغطية مباشرة":"تفاصيل المباراة"}</span><span class="watch-hint">التفاصيل والسيرفرات ←</span></div>
      </article>`;
    }).join("");
    grid.querySelectorAll(".match-card").forEach(card => {
      const open = () => openMatch(state.matches[Number(card.dataset.index)]);
      card.addEventListener("click",open);
      card.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}});
    });
  }

  function render() {
    $("#liveCount").textContent = state.matches.filter(isLive).length;
    $("#allCount").textContent = state.matches.length;
    renderLeagueFilters(); renderCards();
    $("#loadMore").hidden = !state.hasNext;
  }

  function stopPlayer() {
    if (state.hls) { state.hls.destroy(); state.hls = null; }
    const old = $("#matchVideo");
    if (old) { old.pause(); old.removeAttribute("src"); old.load(); }
  }

  function openMatch(m) {
    if (!m) return;
    state.selected = m;
    const servers = Array.isArray(m.servers) ? m.servers : [];
    const hasScore = score(m,"home") != null && score(m,"away") != null;
    const hLogo = teamLogo(m,"home") || placeholderLogo, aLogo = teamLogo(m,"away") || placeholderLogo;
    $("#modalContent").innerHTML = `
      <div class="modal-league">${escapeHTML(m.league_name || "مباراة كرة قدم")} · ${statusText(m)}</div>
      <div class="modal-teams">
        <div class="modal-team"><img src="${hLogo}" alt=""><b>${escapeHTML(teamName(m,"home"))}</b></div>
        <div class="modal-score">${hasScore?`${escapeHTML(score(m,"home"))} - ${escapeHTML(score(m,"away"))}`:"VS"}<small>${formatTime(m.match_time)}</small></div>
        <div class="modal-team"><img src="${aLogo}" alt=""><b>${escapeHTML(teamName(m,"away"))}</b></div>
      </div>
      <h3 class="server-title">مصادر المشاهدة المتاحة (${servers.length})</h3>
      ${servers.length ? `<div class="server-list">${servers.map((s,i)=>`<button class="server-btn" data-server="${i}">${escapeHTML(s.name || `سيرفر ${i+1}`)}<small>${escapeHTML(s.type || "مصدر بث")}</small></button>`).join("")}</div>` : `<div class="empty-state"><b>لا توجد مصادر بث متاحة حاليًا</b><small>قد تظهر المصادر قبل بداية المباراة أو عند تحديث بيانات المزود.</small></div>`}
      <div class="player-wrap" id="playerWrap"><div class="player-placeholder"><b>اختر أحد السيرفرات للبدء</b>سيظهر مشغل الفيديو هنا إذا كان المصدر مدعومًا في المتصفح.</div></div>
      <p class="player-note">قد تتطلب بعض المصادر ترويسة Referer أو دعم DRM أو تطبيق تشغيل متوافق؛ لا يمكن تشغيل كل أنواع الروابط مباشرة داخل المتصفح.</p>`;
    $("#matchModal").hidden = false;
    document.body.style.overflow = "hidden";
    stopPlayer();
    $("#modalContent").querySelectorAll("[data-server]").forEach(btn => btn.addEventListener("click",()=>playServer(servers[Number(btn.dataset.server)],btn)));
  }

  function playServer(server, button) {
    stopPlayer();
    $("#modalContent").querySelectorAll(".server-btn").forEach(b=>b.classList.remove("active"));
    button.classList.add("active");
    const url = safeURL(server && server.url);
    const type = String(server && server.type || "").toLowerCase();
    if (!url) {
      $("#playerWrap").innerHTML = `<div class="player-placeholder"><b>رابط المصدر غير صالح</b>لم يتم توفير رابط HTTP أو HTTPS صالح.</div>`;
      return;
    }
    if (type === "drm" || url.includes(".mpd") || url.includes("drmLicense")) {
      $("#playerWrap").innerHTML = `<div class="player-placeholder"><b>هذا المصدر محمي بنظام DRM</b>يحتاج إلى مشغل متوافق وإعداد ترخيص صحيح. لن نحاول تجاوز الحماية.</div>`;
      return;
    }
    if (type === "referer" || (server.header && server.header.referer)) {
      $("#playerWrap").innerHTML = `<div class="player-placeholder"><b>المصدر يحتاج Referer</b>المتصفح لا يسمح بفرض بعض ترويسات المصدر من صفحة الموقع. استخدم مشغلًا/خادمًا متوافقًا ومصرحًا به.</div>`;
      return;
    }
    $("#playerWrap").innerHTML = `<video id="matchVideo" controls playsinline preload="metadata"></video>`;
    const video = $("#matchVideo");
    if (url.includes(".m3u8") && window.Hls && Hls.isSupported()) {
      state.hls = new Hls();
      state.hls.loadSource(url); state.hls.attachMedia(video);
      state.hls.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal) toast("تعذر تشغيل المصدر؛ جرّب سيرفرًا آخر.");});
    } else if (video.canPlayType("application/vnd.apple.mpegurl") || !url.includes(".m3u8")) {
      video.src = url;
    } else {
      $("#playerWrap").innerHTML = `<div class="player-placeholder"><b>المتصفح لا يدعم صيغة هذا المصدر</b>جرّب سيرفرًا آخر أو جهازًا يدعم HLS.</div>`;
    }
    video.play().catch(()=>{});
  }

  function closeModal() {
    $("#matchModal").hidden = true; document.body.style.overflow = ""; stopPlayer();
  }
  let toastTimer;
  function toast(message) {
    const el=$("#toast"); el.textContent=message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2600);
  }

  document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
    document.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));
    tab.classList.add("active"); state.filter=tab.dataset.filter; renderCards();
  }));
  $("#searchInput").addEventListener("input",e=>{state.search=e.target.value;renderCards();});
  $("#loadMore").addEventListener("click",()=>{state.page++;requestMatches();});
  $("#closeModal").addEventListener("click",closeModal);
  $("#matchModal").addEventListener("click",e=>{if(e.target.id==="matchModal")closeModal();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
  $("#themeBtn").addEventListener("click",()=>document.body.classList.toggle("light"));
  $("#mobileMenu").addEventListener("click",()=>document.querySelector(".main-nav").classList.toggle("open"));
  $("#year").textContent=new Date().getFullYear();
  $("#todayLabel").textContent=new Intl.DateTimeFormat("ar-EG",{weekday:"long",day:"numeric",month:"long"}).format(new Date());
  requestMatches({reset:true,date:todayDDMMYYYY()});
  // تحديث دوري معتدل، مع تقليل عدد الطلبات.
  setInterval(()=>{if(config.apiUrl){state.page=1;requestMatches({reset:true,date:todayDDMMYYYY()});}},120000);
})();
