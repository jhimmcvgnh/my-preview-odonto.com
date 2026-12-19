(() => {
  const DB_PREFIX = "dc_admin_db_v2::acc::";
  const LEGACY_DB_PREFIX = "dc_admin_db_v1::";

  const CRM_STAGES = [
    { id: "novo", label: "Novo Lead" },
    { id: "avaliacao", label: "Avaliação Agendada" },
    { id: "orcamento", label: "Orçamento Enviado" },
    { id: "tratamento", label: "Em Tratamento" },
    { id: "concluido", label: "Concluído / Retorno" }
  ];

  const CLINIC_UNITS = [
    "São Paulo, SP",
    "Rio de Janeiro, RJ",
    "Belo Horizonte, MG",
    "Curitiba, PR"
  ];

  const SERVICES_LIST = [
    "Implantes dentários Straumann",
    "Diagnóstico completo & Planejamento clínico",
    "Próteses & Restaurações",
    "Odontologia Ortopédica",
    "Lentes & Facetas de Porcelana",
    "Alinhadores Invisíveis & Clareamento"
  ];

  const STATUS_APPT = ["Agendada", "Confirmada", "Em Atendimento", "Concluída", "Cancelada"];

  const TOOTH_STATES = [
    { id: "normal", label: "Saudável", color: "#ffffff", border: "#c7d3df" },
    { id: "carie", label: "Cárie / Restauração", color: "#fbe6e6", border: "#b94a48" },
    { id: "canal", label: "Endodontia / Canal", color: "#fdf0d5", border: "#b57c18" },
    { id: "implante", label: "Implante", color: "#e3ecf7", border: "#2c5f9e" },
    { id: "protese", label: "Prótese / Lente", color: "#e6f4ea", border: "#287d4f" },
    { id: "ausente", label: "Ausente / Extração", color: "#e5e8ec", border: "#6b7687" }
  ];

  const FDI_UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  const FDI_LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

  let panelEl = null;
  let passModalEl = null;
  let navObserver = null;
  let activeTab = "dashboard";
  let selectedPatientId = null;
  let crmViewMode = "kanban";
  let toastTimer = null;
  let animRafIds = [];
  let animTimerIds = [];

  const STAGE_THEMES = {
    novo: { color: "#f43f5e", soft: "rgba(244, 63, 94, 0.14)", grad: "linear-gradient(135deg, #fb7185, #e11d48)" },
    avaliacao: { color: "#3b82f6", soft: "rgba(59, 130, 246, 0.14)", grad: "linear-gradient(135deg, #60a5fa, #2563eb)" },
    orcamento: { color: "#f59e0b", soft: "rgba(245, 158, 11, 0.16)", grad: "linear-gradient(135deg, #fbbf24, #d97706)" },
    tratamento: { color: "#6366f1", soft: "rgba(99, 102, 241, 0.15)", grad: "linear-gradient(135deg, #818cf8, #4f46e5)" },
    concluido: { color: "#10b981", soft: "rgba(16, 185, 129, 0.15)", grad: "linear-gradient(135deg, #34d399, #059669)" }
  };

  function cancelAnimations() {
    while (animRafIds.length) {
      const id = animRafIds.pop();
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(id);
    }
    while (animTimerIds.length) {
      clearTimeout(animTimerIds.pop());
    }
  }

  function prefersReducedMotion() {
    try {
      return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      return false;
    }
  }

  function triggerLoadingSweep() {
    if (!panelEl) return;
    const loader = panelEl.querySelector("#wl-adm-loader");
    const body = panelEl.querySelector("#wl-adm-body");
    if (loader) {
      loader.classList.remove("wl-loading-active");
      void loader.offsetWidth;
      loader.classList.add("wl-loading-active");
    }
    if (body) {
      body.classList.remove("wl-body-anim");
      void body.offsetWidth;
      body.classList.add("wl-body-anim");
    }
  }

  function animateDynamicElements(container) {
    cancelAnimations();
    if (!container) return;
    const reduced = prefersReducedMotion();

    // Animar barras horizontais e aneis SVG
    container.querySelectorAll("[data-bar-pct]").forEach((bar) => {
      const pct = Math.max(0, Math.min(100, Number(bar.getAttribute("data-bar-pct")) || 0));
      if (reduced) {
        bar.style.width = pct + "%";
        return;
      }
      bar.style.width = "0%";
      const tId = setTimeout(() => {
        if (bar.isConnected) bar.style.width = pct + "%";
      }, 45);
      animTimerIds.push(tId);
    });

    container.querySelectorAll("[data-ring-pct]").forEach((circle) => {
      const pct = Math.max(0, Math.min(100, Number(circle.getAttribute("data-ring-pct")) || 0));
      const circum = Number(circle.getAttribute("data-ring-c")) || 94.2;
      const targetOffset = circum - (circum * pct) / 100;
      if (reduced) {
        circle.style.strokeDashoffset = String(targetOffset);
        return;
      }
      circle.style.strokeDashoffset = String(circum);
      const tId = setTimeout(() => {
        if (circle.isConnected) circle.style.strokeDashoffset = String(targetOffset);
      }, 65);
      animTimerIds.push(tId);
    });

    if (reduced || typeof requestAnimationFrame !== "function") return;

    // Animar contadores inteiros e monetarios
    const numNodes = [...container.querySelectorAll("[data-anim-num], [data-anim-money]")];
    if (!numNodes.length) return;

    const specs = numNodes.map((el) => {
      const isMoney = el.hasAttribute("data-anim-money");
      const target = Number(el.getAttribute(isMoney ? "data-anim-money" : "data-anim-num")) || 0;
      return { el, isMoney, target };
    });

    const duration = 560;
    let startTs = null;

    function tick(now) {
      if (!container.isConnected) return;
      if (startTs === null) startTs = now;
      const elapsed = now - startTs;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);

      for (const s of specs) {
        if (!s.el.isConnected) continue;
        const currVal = progress >= 1 ? s.target : s.target * eased;
        s.el.textContent = s.isMoney ? formatMoney(currVal) : String(Math.round(currVal));
      }

      if (progress < 1) {
        animRafIds.push(requestAnimationFrame(tick));
      }
    }

    animRafIds.push(requestAnimationFrame(tick));
  }

  function initialsFromName(name) {
    const parts = String(name || "C").trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return String(parts[0] || "C").slice(0, 2).toUpperCase();
  }

  function resetViewState() {
    activeTab = "dashboard";
    selectedPatientId = null;
    crmViewMode = "kanban";
    filters.apptStatus = "Todos";
    filters.apptSearch = "";
    filters.apptUnit = "Todas";
    filters.crmSearch = "";
    filters.crmUnit = "Todas";
    filters.patientSearch = "";
    filters.financeFilter = "Todos";
  }

  const filters = {
    apptStatus: "Todos",
    apptSearch: "",
    apptUnit: "Todas",
    crmSearch: "",
    crmUnit: "Todas",
    patientSearch: "",
    financeFilter: "Todos"
  };

  function todayISO(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split("T")[0];
  }

  function formatDateBR(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso || "—";
    const [y, m, d] = iso.slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  }

  function formatMoney(v) {
    const n = Number(v) || 0;
    return "R$ " + n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function waHref(phone) {
    const digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return "https://wa.me/";
    const withCC = digits.startsWith("55") ? digits : "55" + digits;
    return "https://wa.me/" + withCC;
  }

  function getScopeKey() {
    const wl = window.__clinicWhiteLabel;
    const accId = wl && typeof wl.getAccountId === "function" ? wl.getAccountId() : null;
    if (!accId) return null;
    return DB_PREFIX + String(accId).trim();
  }

  function createEmptyDb() {
    return {
      unreadSiteCount: 0,
      appointments: [],
      leads: [],
      patients: [],
      finances: [],
      team: []
    };
  }

  function loadDb() {
    const key = getScopeKey();
    if (!key) return createEmptyDb();
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.appointments) && Array.isArray(parsed.leads)) {
          return parsed;
        }
      }
      const wl = window.__clinicWhiteLabel;
      const loginEmail = wl && typeof wl.getLoginEmail === "function" ? wl.getLoginEmail() : "";
      if (loginEmail) {
        const legacyKey = LEGACY_DB_PREFIX + String(loginEmail).trim().toLowerCase();
        const legacyRaw = window.localStorage.getItem(legacyKey);
        if (legacyRaw) {
          const parsedLegacy = JSON.parse(legacyRaw);
          if (parsedLegacy && Array.isArray(parsedLegacy.appointments) && Array.isArray(parsedLegacy.leads)) {
            window.localStorage.setItem(key, JSON.stringify(parsedLegacy));
            window.localStorage.removeItem(legacyKey);
            return parsedLegacy;
          }
        }
      }
    } catch {}
    const fresh = createEmptyDb();
    saveDb(fresh);
    return fresh;
  }

  function saveDb(db) {
    const key = getScopeKey();
    if (!key) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(db));
    } catch {}
  }

  function extractUnitShort(clinicStr) {
    const str = String(clinicStr || "");
    const found = CLINIC_UNITS.find((u) => str.includes(u.split(",")[0]));
    return found || str.split("—")[0].trim() || CLINIC_UNITS[0];
  }

  function estimateServiceValue(service) {
    const s = String(service || "").toLowerCase();
    if (s.includes("implant")) return 5800;
    if (s.includes("lente") || s.includes("faceta")) return 9600;
    if (s.includes("ortop")) return 6200;
    if (s.includes("prót") || s.includes("prot") || s.includes("restaur")) return 3900;
    if (s.includes("alinh") || s.includes("clarea")) return 4800;
    return 850;
  }

  function pickDoctorForUnit(db, clinicStr) {
    const unit = extractUnitShort(clinicStr);
    const match = (db.team || []).find((t) => t.unit === unit);
    return match ? match.name : (db.team && db.team[0] ? db.team[0].name : "Equipe Clínica");
  }

  function upsertPatientFromSubmission(db, { name, phone, email, clinic, date, note }) {
    const cleanPhone = String(phone || "").replace(/\D/g, "");
    const cleanName = String(name || "").trim();
    const unit = extractUnitShort(clinic);
    let existing = db.patients.find(
      (p) =>
        (cleanPhone && String(p.phone || "").replace(/\D/g, "") === cleanPhone) ||
        p.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (!existing) {
      existing = {
        id: "pt-" + Date.now(),
        name: cleanName,
        phone: phone || "—",
        email: email || "—",
        document: "Cadastro via Site · Particular",
        unit,
        allergies: "A confirmar na triagem",
        lastVisit: date || todayISO(0),
        teeth: {},
        evolutions: note ? [{ date: todayISO(0), note }] : []
      };
      db.patients.unshift(existing);
    } else {
      if (email && existing.email === "—") existing.email = email;
      if (date) existing.lastVisit = date;
      if (note) {
        existing.evolutions = existing.evolutions || [];
        existing.evolutions.unshift({ date: todayISO(0), note });
      }
    }
    return existing;
  }

  function saveBooking(payload) {
    const db = loadDb();
    const id = "ap-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
    const unit = extractUnitShort(payload.clinic);
    const doctor = pickDoctorForUnit(db, payload.clinic);

    const appt = {
      id,
      code: payload.code || "DC-" + Math.floor(100000 + Math.random() * 900000),
      name: payload.name,
      phone: payload.phone,
      email: payload.email || "—",
      clinic: payload.clinic || unit,
      service: payload.service || SERVICES_LIST[0],
      doctor,
      date: payload.date || todayISO(0),
      slot: payload.slot || "Manhã (09:00 - 12:00)",
      status: "Agendada",
      source: payload.source || "Site · Agendamento",
      notes: payload.notes || "Agendado pelo site.",
      createdAt: new Date().toISOString(),
      isSiteNew: payload.isSiteNew !== false
    };
    db.appointments.unshift(appt);

    if (appt.isSiteNew) {
      db.unreadSiteCount = (Number(db.unreadSiteCount) || 0) + 1;
    }

    // Cria/atualiza Lead automaticamente no Funil CRM
    const cleanPhone = String(appt.phone || "").replace(/\D/g, "");
    const existingLead = db.leads.find(
      (l) =>
        (cleanPhone && String(l.phone || "").replace(/\D/g, "") === cleanPhone) ||
        l.name.toLowerCase() === appt.name.toLowerCase()
    );
    if (existingLead) {
      if (existingLead.stage === "novo") existingLead.stage = "avaliacao";
      existingLead.service = appt.service;
      existingLead.unit = unit;
      existingLead.updatedAt = appt.date;
      existingLead.notes = `Consulta ${appt.code} (${formatDateBR(appt.date)} · ${appt.slot}). ${appt.notes || ""}`.trim();
    } else {
      db.leads.unshift({
        id: "ld-" + Date.now(),
        name: appt.name,
        phone: appt.phone,
        email: appt.email,
        unit,
        service: appt.service,
        value: estimateServiceValue(appt.service),
        stage: "avaliacao",
        source: appt.source,
        notes: `Agendamento ${appt.code} em ${formatDateBR(appt.date)}. ${appt.notes || ""}`.trim(),
        updatedAt: appt.date
      });
    }

    upsertPatientFromSubmission(db, {
      name: appt.name,
      phone: appt.phone,
      email: appt.email,
      clinic: appt.clinic,
      date: appt.date,
      note: `Solicitação via site (${appt.code}): ${appt.service} em ${formatDateBR(appt.date)}. ${appt.notes || ""}`.trim()
    });

    saveDb(db);
    updateNavBadges();
    if (panelEl) renderPanelContent();
    return appt;
  }

  function saveContactLead(payload) {
    const db = loadDb();
    const unit = extractUnitShort(payload.clinic);
    const lead = {
      id: "ld-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      name: payload.name,
      phone: payload.phone,
      email: "—",
      unit,
      service: "Avaliação Clínica (Fale Conosco)",
      value: 1800,
      stage: "novo",
      source: payload.source || "Site · Fale Conosco",
      notes: `${payload.notes ? payload.notes + " · " : ""}${payload.visitDate ? "Preferência: " + payload.visitDate : "Contato enviado pelo rodapé."}`,
      updatedAt: todayISO(0)
    };
    db.leads.unshift(lead);
    db.unreadSiteCount = (Number(db.unreadSiteCount) || 0) + 1;

    upsertPatientFromSubmission(db, {
      name: lead.name,
      phone: lead.phone,
      email: "",
      clinic: unit,
      date: todayISO(0),
      note: `Contato via site: ${lead.notes}`
    });

    saveDb(db);
    updateNavBadges();
    if (panelEl) renderPanelContent();
    return lead;
  }

  function showToast(msg) {
    if (!panelEl) return;
    let t = panelEl.querySelector("#wl-admin-toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("wl-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (t) t.classList.remove("wl-show");
    }, 2800);
  }

  function updateNavBadges() {
    const db = loadDb();
    const n = Number(db.unreadSiteCount) || 0;
    document.querySelectorAll(".wl-nav-badge").forEach((el) => {
      if (n > 0) {
        el.textContent = n > 99 ? "99+" : String(n);
        el.style.display = "inline-flex";
      } else {
        el.textContent = "";
        el.style.display = "none";
      }
    });
  }

  function ensureAdminTriggers() {
    updateNavBadges();
  }

  function closePasswordModal() {
    if (passModalEl && passModalEl.parentNode) {
      passModalEl.parentNode.removeChild(passModalEl);
    }
    passModalEl = null;
  }

  function requestAdminAccess(tab = "dashboard") {
    const wl = window.__clinicWhiteLabel;
    if (!wl || typeof wl.isAuthenticated !== "function" || !wl.isAuthenticated()) {
      return;
    }
    if (panelEl && panelEl.isConnected) {
      activeTab = tab;
      renderPanelContent();
      return;
    }
    if (passModalEl && passModalEl.isConnected) {
      const inp = passModalEl.querySelector("#wl-adm-pass-input");
      if (inp) inp.focus();
      return;
    }

    const brand = getBrandInfo();
    const loginEmail = wl.getLoginEmail ? wl.getLoginEmail() : brand.email;

    const modal = document.createElement("div");
    modal.id = "wl-admin-pass-modal";
    modal.className = "wl-pass-overlay";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Senha para acessar o Painel Admin");
    modal.innerHTML = `
      <div class="wl-pass-card">
        <button type="button" class="wl-adm-close wl-pass-close" id="wl-adm-pass-close" aria-label="Fechar">×</button>
        <span class="wl-pass-eyebrow">Acesso Restrito · Painel Admin</span>
        <h2 class="wl-pass-title">Digite sua senha</h2>
        <p class="wl-pass-desc">
          Para acessar os dados exclusivos de <strong>${esc(brand.name)}</strong> (${esc(loginEmail)}), informe a mesma senha usada ao criar seu login.
        </p>
        <form id="wl-adm-pass-form" class="wl-pass-form" novalidate>
          <div class="wl-pass-input-wrap">
            <input id="wl-adm-pass-input" class="wl-pass-input" type="password" autocomplete="current-password" placeholder="Senha do login" required>
            <button type="button" class="wl-pass-toggle-btn" id="wl-adm-pass-toggle">Mostrar</button>
          </div>
          <div id="wl-adm-pass-err" class="wl-pass-err" style="display:none;"></div>
          <div class="wl-pass-actions">
            <button type="button" class="wl-adm-btn-sec" id="wl-adm-pass-cancel">Cancelar</button>
            <button type="submit" class="wl-adm-btn-pri" id="wl-adm-pass-submit">Entrar no Painel</button>
          </div>
        </form>
      </div>
    `;
    (document.documentElement || document.body).appendChild(modal);
    passModalEl = modal;

    const input = modal.querySelector("#wl-adm-pass-input");
    const errBox = modal.querySelector("#wl-adm-pass-err");
    const toggleBtn = modal.querySelector("#wl-adm-pass-toggle");

    toggleBtn.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      toggleBtn.textContent = show ? "Ocultar" : "Mostrar";
      input.focus();
    });

    modal.querySelector("#wl-adm-pass-close").addEventListener("click", closePasswordModal);
    modal.querySelector("#wl-adm-pass-cancel").addEventListener("click", closePasswordModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closePasswordModal();
    });

    modal.querySelector("#wl-adm-pass-form").addEventListener("submit", (e) => {
      e.preventDefault();
      errBox.style.display = "none";
      errBox.textContent = "";
      const res = wl.verifyActivePassword ? wl.verifyActivePassword(input.value) : { ok: false, message: "Validação indisponível." };
      if (!res.ok) {
        errBox.textContent = res.message || "Senha incorreta.";
        errBox.style.display = "block";
        input.value = "";
        input.focus();
        return;
      }
      input.value = "";
      closePasswordModal();
      openUnlockedPanel(tab);
    });

    setTimeout(() => {
      if (input && input.isConnected) input.focus();
    }, 30);
  }

  function startNavWatcher() {
    document.addEventListener("click", (e) => {
      if (e.target.closest("#wl-open-admin-nav")) {
        e.stopPropagation();
        requestAdminAccess("dashboard");
      }
    });
  }

  function openUnlockedPanel(tab = "dashboard") {
    activeTab = tab;
    const db = loadDb();
    if (db.unreadSiteCount > 0) {
      db.unreadSiteCount = 0;
      saveDb(db);
      updateNavBadges();
    }

    if (!panelEl || !panelEl.isConnected) {
      panelEl = document.createElement("div");
      panelEl.id = "wl-admin-panel";
      panelEl.setAttribute("role", "dialog");
      panelEl.setAttribute("aria-modal", "true");
      panelEl.setAttribute("aria-label", "Painel Administrativo e CRM");
      (document.documentElement || document.body).appendChild(panelEl);
    }

    document.documentElement.classList.add("wl-admin-open");
    renderPanelShell();
  }

  function closePanel() {
    cancelAnimations();
    closePasswordModal();
    document.documentElement.classList.remove("wl-admin-open");
    if (panelEl && panelEl.parentNode) {
      panelEl.parentNode.removeChild(panelEl);
    }
    panelEl = null;
  }

  function onSessionChange() {
    closePanel();
    resetViewState();
    ensureAdminTriggers();
  }

  function getBrandInfo() {
    const wl = window.__clinicWhiteLabel;
    return {
      name: wl && wl.getBrandName ? wl.getBrandName() : "clínica dental",
      email: wl && wl.getBrandEmail ? wl.getBrandEmail() : "contato@clinicadental.com.br",
      loginEmail: wl && wl.getLoginEmail ? wl.getLoginEmail() : ""
    };
  }

  function renderPanelShell() {
    if (!panelEl) return;
    const brand = getBrandInfo();
    const tabs = [
      {
        id: "dashboard",
        label: "Dashboard",
        shortLabel: "Dashboard",
        dockLabel: "Início",
        icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>`
      },
      {
        id: "agenda",
        label: "Consultas",
        shortLabel: "Consultas",
        dockLabel: "Agenda",
        icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
      },
      {
        id: "crm",
        label: "CRM · Funil",
        shortLabel: "CRM · Funil",
        dockLabel: "CRM",
        icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>`
      },
      {
        id: "pacientes",
        label: "Pacientes & Odontograma",
        shortLabel: "Pacientes",
        dockLabel: "Pacientes",
        icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`
      },
      {
        id: "financeiro",
        label: "Financeiro",
        shortLabel: "Financeiro",
        dockLabel: "Caixa",
        icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`
      },
      {
        id: "equipe",
        label: "Equipe & White Label",
        shortLabel: "Equipe",
        dockLabel: "Config",
        icon: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`
      }
    ];

    panelEl.innerHTML = `
      <div class="wl-adm-bg-orbs" aria-hidden="true">
        <span class="wl-orb wl-orb-1"></span>
        <span class="wl-orb wl-orb-2"></span>
        <span class="wl-orb wl-orb-3"></span>
      </div>

      <div class="wl-adm-shell">
        <header class="wl-adm-topbar">
          <div class="wl-adm-brand">
            <div class="wl-adm-brand-logo">
              <img src="images/logo-outline.png" alt="Logo" width="26" height="26">
            </div>
            <div class="wl-adm-brand-txt">
              <strong id="wl-adm-brand-name">${esc(brand.name)}</strong>
              <span>CRM · Clínica</span>
            </div>
          </div>

          <nav class="wl-adm-pill-nav" aria-label="Navegação Principal">
            ${tabs
              .map(
                (t) =>
                  `<button type="button" class="wl-adm-nav-btn ${activeTab === t.id ? "wl-active" : ""}" data-tab="${t.id}">${t.shortLabel}</button>`
              )
              .join("")}
          </nav>

          <div class="wl-adm-topbar-actions">
            <button type="button" class="wl-glass-icon-btn" id="wl-adm-top-search" title="Buscar em Consultas" aria-label="Buscar consultas">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </button>
            <button type="button" class="wl-glass-icon-btn" id="wl-adm-top-lead" title="Novo Lead no CRM" aria-label="Novo Lead no CRM">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
            </button>
            <button type="button" class="wl-adm-btn-pri" id="wl-adm-quick-appt">+ Nova<span class="wl-hide-xs"> Consulta</span></button>
            <button type="button" class="wl-adm-btn-sec wl-mob-only" id="wl-adm-mob-site">Site</button>
            <button type="button" class="wl-glass-icon-btn wl-mob-only" id="wl-adm-top-logout" title="Sair / Trocar Clínica" aria-label="Sair">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            </button>
            <div class="wl-adm-user-avatar" title="${esc(brand.loginEmail || brand.email)}">${esc(initialsFromName(brand.name))}</div>
            <button type="button" class="wl-adm-close" id="wl-adm-close" aria-label="Fechar painel">×</button>
          </div>
        </header>

        <div class="wl-adm-layout">
          <aside class="wl-adm-rail" aria-label="Barra rápida lateral">
            <button type="button" class="wl-rail-circle wl-rail-back" id="wl-adm-back-site" title="Voltar ao Site" aria-label="Voltar ao Site">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>

            <div class="wl-rail-group">
              ${tabs
                .map(
                  (t) =>
                    `<button type="button" class="wl-rail-circle wl-adm-rail-btn ${activeTab === t.id ? "wl-active" : ""}" data-tab="${t.id}" title="${t.label}" aria-label="${t.label}">${t.icon}</button>`
                )
                .join("")}
            </div>

            <div class="wl-rail-foot">
              <button type="button" class="wl-rail-circle wl-rail-logout" id="wl-adm-logout" title="Sair / Trocar Clínica" aria-label="Sair">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              </button>
            </div>
          </aside>

          <main class="wl-adm-workspace">
            <div id="wl-adm-loader" class="wl-top-loader" aria-hidden="true"><span class="wl-top-loader-bar"></span></div>

            <div class="wl-adm-hero-header">
              <div class="wl-adm-hero-title-wrap">
                <strong id="wl-adm-view-title">Visão Geral da Clínica</strong>
                <div class="wl-adm-hero-sub">
                  <span class="wl-live-dot"></span>
                  <span id="wl-adm-brand-email">${esc(brand.email)}</span>
                  <span class="wl-adm-topbar-brand">· ${esc(brand.name)}</span>
                </div>
              </div>
              <div id="wl-adm-hero-strip" class="wl-adm-hero-strip"></div>
            </div>

            <div id="wl-adm-body" class="wl-adm-body"></div>
          </main>
        </div>

        <nav id="wl-adm-mob-dock" class="wl-adm-mob-dock" aria-label="Navegação mobile">
          ${tabs
            .map(
              (t) =>
                `<button type="button" class="wl-dock-btn ${activeTab === t.id ? "wl-active" : ""}" data-tab="${t.id}" aria-label="${t.label}">${t.icon}<span>${t.dockLabel}</span></button>`
            )
            .join("")}
        </nav>
      </div>
      <div id="wl-admin-toast" class="wl-admin-toast" role="status" aria-live="polite"></div>
      <div id="wl-adm-submodal" class="wl-adm-submodal" style="display:none;"></div>
    `;

    panelEl.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-tab");
        if (activeTab !== "pacientes") selectedPatientId = null;
        renderPanelContent();
      });
    });

    const handleLogout = () => {
      closePanel();
      if (window.__clinicWhiteLabel && window.__clinicWhiteLabel.logout) {
        window.__clinicWhiteLabel.logout();
      }
    };

    panelEl.querySelector("#wl-adm-close").addEventListener("click", closePanel);
    panelEl.querySelector("#wl-adm-back-site").addEventListener("click", closePanel);
    panelEl.querySelector("#wl-adm-mob-site").addEventListener("click", closePanel);
    panelEl.querySelector("#wl-adm-logout").addEventListener("click", handleLogout);
    const mobLogout = panelEl.querySelector("#wl-adm-top-logout");
    if (mobLogout) mobLogout.addEventListener("click", handleLogout);
    panelEl.querySelector("#wl-adm-quick-appt").addEventListener("click", () => openSubModalAppt());
    panelEl.querySelector("#wl-adm-top-search").addEventListener("click", () => {
      activeTab = "agenda";
      renderPanelContent();
      setTimeout(() => {
        const s = panelEl && panelEl.querySelector("#wl-appt-search");
        if (s) s.focus();
      }, 40);
    });
    panelEl.querySelector("#wl-adm-top-lead").addEventListener("click", () => openSubModalLead());

    renderPanelContent();
  }

  function renderHeroStageStrip(db) {
    if (!panelEl) return;
    const strip = panelEl.querySelector("#wl-adm-hero-strip");
    if (!strip) return;

    strip.innerHTML = CRM_STAGES.map((st, idx) => {
      const count = db.leads.filter((l) => l.stage === st.id).length;
      const theme = STAGE_THEMES[st.id] || STAGE_THEMES.novo;
      const abbr = st.label.split(" ")[0].slice(0, 2).toUpperCase();
      return `
        <button type="button" class="wl-strip-avatar" data-jump="crm" title="${esc(st.label)}: ${count} paciente(s)" style="--stagger:${idx * 55}ms">
          <span class="wl-strip-circle" style="background:${theme.grad};">${abbr}</span>
          <span class="wl-strip-badge" style="background:${theme.color};" data-anim-num="${count}">${count}</span>
          <small class="wl-strip-lbl">${esc(st.label.split(" ")[0])}</small>
        </button>
      `;
    }).join("");

    strip.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-jump");
        renderPanelContent();
      });
    });
  }

  function renderPanelContent() {
    if (!panelEl) return;
    const brand = getBrandInfo();
    const titleMap = {
      dashboard: "Jornada & Visão Geral",
      agenda: "Agenda & Consultas",
      crm: "CRM · Funil de Pacientes",
      pacientes: "Pacientes & Odontograma",
      financeiro: "Orçamentos & Financeiro",
      equipe: "Equipe & White Label"
    };

    const titleEl = panelEl.querySelector("#wl-adm-view-title");
    if (titleEl) titleEl.textContent = titleMap[activeTab] || "Painel";
    const bn = panelEl.querySelector("#wl-adm-brand-name");
    if (bn) bn.textContent = brand.name;
    const tb = panelEl.querySelector(".wl-adm-topbar-brand");
    if (tb) tb.textContent = "· " + brand.name;
    const be = panelEl.querySelector("#wl-adm-brand-email");
    if (be) be.textContent = brand.email;
    const av = panelEl.querySelector(".wl-adm-user-avatar");
    if (av) av.textContent = initialsFromName(brand.name);

    panelEl.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.classList.toggle("wl-active", btn.getAttribute("data-tab") === activeTab);
    });

    const body = panelEl.querySelector("#wl-adm-body");
    if (!body) return;

    const db = loadDb();
    triggerLoadingSweep();
    renderHeroStageStrip(db);

    if (activeTab === "dashboard") renderDashboard(body, db);
    else if (activeTab === "agenda") renderAgenda(body, db);
    else if (activeTab === "crm") renderCRM(body, db);
    else if (activeTab === "pacientes") renderPatients(body, db);
    else if (activeTab === "financeiro") renderFinances(body, db);
    else if (activeTab === "equipe") renderTeamAndSettings(body, db);

    const heroStrip = panelEl.querySelector("#wl-adm-hero-strip");
    animateDynamicElements(panelEl.querySelector(".wl-adm-workspace"));
    if (heroStrip) heroStrip.classList.add("wl-strip-ready");
  }

  function renderDashboard(body, db) {
    const activeAppts = db.appointments.filter((a) => a.status !== "Cancelada");
    const siteAppts = db.appointments.filter((a) => String(a.source || "").includes("Site"));
    const openLeads = db.leads.filter((l) => l.stage !== "concluido");
    const paidSum = db.finances.filter((f) => f.status === "Pago").reduce((s, f) => s + Number(f.amount || 0), 0);
    const pipelineSum = db.leads.filter((l) => l.stage !== "concluido").reduce((s, l) => s + Number(l.value || 0), 0);
    const openInvoices = db.finances.filter((f) => f.status === "Aberto").length;

    const unitColors = ["#3b82f6", "#6366f1", "#10b981", "#f59e0b"];
    const unitCounts = CLINIC_UNITS.map((u, idx) => {
      const city = u.split(",")[0];
      const count = db.appointments.filter((a) => String(a.clinic).includes(city) && a.status !== "Cancelada").length;
      return { unit: u, count, color: unitColors[idx % unitColors.length] };
    });
    const maxUnitCount = Math.max(1, ...unitCounts.map((x) => x.count));

    const stageCounts = CRM_STAGES.map((st) => ({
      id: st.id,
      label: st.label,
      count: db.leads.filter((l) => l.stage === st.id).length,
      color: (STAGE_THEMES[st.id] || STAGE_THEMES.novo).color
    }));
    const maxStageCount = Math.max(1, ...stageCounts.map((x) => x.count));

    const totalApptPct = db.appointments.length ? Math.round((activeAppts.length / db.appointments.length) * 100) : 72;
    const totalLeadPct = db.leads.length ? Math.round((openLeads.length / db.leads.length) * 100) : 64;
    const totalPtPct = Math.min(100, Math.max(28, db.patients.length * 22));
    const totalFinPct = Math.min(100, Math.max(30, paidSum > 0 ? 85 : 24));

    const journeyCols = [
      { id: "novo", title: "Chegada & Triagem", subtitle: "Site & Recepção" },
      { id: "avaliacao", title: "Avaliação 3D", subtitle: "Diagnóstico" },
      { id: "orcamento", title: "Orçamento", subtitle: "Planejamento" },
      { id: "tratamento", title: "Tratamento Ativo", subtitle: "Em Execução" }
    ];

    body.innerHTML = `
      <div class="wl-kpi-grid">
        <div class="wl-kpi-card wl-kpi-blue" style="--stagger:0ms">
          <div class="wl-kpi-top">
            <span class="wl-kpi-icon" style="background:rgba(59,130,246,0.14);color:#2563eb;">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </span>
            <svg class="wl-ring-svg" viewBox="0 0 36 36" width="38" height="38" aria-hidden="true">
              <circle class="wl-ring-bg" cx="18" cy="18" r="15"></circle>
              <circle class="wl-ring-fg" cx="18" cy="18" r="15" stroke="#3b82f6" data-ring-pct="${totalApptPct}" data-ring-c="94.2" style="stroke-dasharray:94.2;stroke-dashoffset:94.2;"></circle>
            </svg>
          </div>
          <span class="wl-kpi-lbl">Consultas Ativas</span>
          <strong class="wl-kpi-val" data-anim-num="${activeAppts.length}">${activeAppts.length}</strong>
          <span class="wl-kpi-sub"><i class="wl-dot-mini" style="background:#3b82f6"></i>${siteAppts.length} recebida(s) pelo site</span>
        </div>

        <div class="wl-kpi-card wl-kpi-indigo" style="--stagger:60ms">
          <div class="wl-kpi-top">
            <span class="wl-kpi-icon" style="background:rgba(99,102,241,0.14);color:#4f46e5;">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>
            </span>
            <svg class="wl-ring-svg" viewBox="0 0 36 36" width="38" height="38" aria-hidden="true">
              <circle class="wl-ring-bg" cx="18" cy="18" r="15"></circle>
              <circle class="wl-ring-fg" cx="18" cy="18" r="15" stroke="#6366f1" data-ring-pct="${totalLeadPct}" data-ring-c="94.2" style="stroke-dasharray:94.2;stroke-dashoffset:94.2;"></circle>
            </svg>
          </div>
          <span class="wl-kpi-lbl">Leads no Funil CRM</span>
          <strong class="wl-kpi-val" data-anim-num="${openLeads.length}">${openLeads.length}</strong>
          <span class="wl-kpi-sub"><i class="wl-dot-mini" style="background:#6366f1"></i>Potencial: ${formatMoney(pipelineSum)}</span>
        </div>

        <div class="wl-kpi-card wl-kpi-coral" style="--stagger:120ms">
          <div class="wl-kpi-top">
            <span class="wl-kpi-icon" style="background:rgba(244,63,94,0.14);color:#e11d48;">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
            </span>
            <svg class="wl-ring-svg" viewBox="0 0 36 36" width="38" height="38" aria-hidden="true">
              <circle class="wl-ring-bg" cx="18" cy="18" r="15"></circle>
              <circle class="wl-ring-fg" cx="18" cy="18" r="15" stroke="#f43f5e" data-ring-pct="${totalPtPct}" data-ring-c="94.2" style="stroke-dasharray:94.2;stroke-dashoffset:94.2;"></circle>
            </svg>
          </div>
          <span class="wl-kpi-lbl">Pacientes Cadastrados</span>
          <strong class="wl-kpi-val" data-anim-num="${db.patients.length}">${db.patients.length}</strong>
          <span class="wl-kpi-sub"><i class="wl-dot-mini" style="background:#f43f5e"></i>Com prontuário e odontograma</span>
        </div>

        <div class="wl-kpi-card wl-kpi-emerald" style="--stagger:180ms">
          <div class="wl-kpi-top">
            <span class="wl-kpi-icon" style="background:rgba(16,185,129,0.14);color:#059669;">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            </span>
            <svg class="wl-ring-svg" viewBox="0 0 36 36" width="38" height="38" aria-hidden="true">
              <circle class="wl-ring-bg" cx="18" cy="18" r="15"></circle>
              <circle class="wl-ring-fg" cx="18" cy="18" r="15" stroke="#10b981" data-ring-pct="${totalFinPct}" data-ring-c="94.2" style="stroke-dasharray:94.2;stroke-dashoffset:94.2;"></circle>
            </svg>
          </div>
          <span class="wl-kpi-lbl">Receita Confirmada</span>
          <strong class="wl-kpi-val" data-anim-money="${paidSum}">${formatMoney(paidSum)}</strong>
          <span class="wl-kpi-sub"><i class="wl-dot-mini" style="background:#10b981"></i>${openInvoices} parcela(s) em aberto</span>
        </div>
      </div>

      <section class="wl-glass-journey" style="--stagger:210ms">
        <div class="wl-box-head">
          <div>
            <h3>Fluxo da Jornada de Pacientes</h3>
            <span class="wl-sub-txt">Acompanhe cada paciente da entrada pelo site até a conclusão clínica</span>
          </div>
          <div class="wl-circle-actions">
            <button type="button" class="wl-glass-circle-act" id="wl-dash-add-lead" title="Adicionar Lead" aria-label="Adicionar Lead">+</button>
            <button type="button" class="wl-glass-circle-act" data-jump="crm" title="Abrir Funil CRM Completo" aria-label="Abrir CRM">↗</button>
            <button type="button" class="wl-glass-circle-act" data-jump="agenda" title="Ver Agenda" aria-label="Ver Agenda">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </button>
          </div>
        </div>

        <div class="wl-journey-grid">
          <div class="wl-journey-flow-wrap">
            <svg class="wl-flow-svg" viewBox="0 0 900 180" preserveAspectRatio="none" aria-hidden="true">
              <path class="wl-flow-path wl-flow-blue" d="M 190 55 C 225 55, 225 90, 255 90" />
              <path class="wl-flow-path wl-flow-coral" d="M 190 125 C 225 125, 225 90, 255 90" />
              <path class="wl-flow-path wl-flow-indigo" d="M 435 90 C 468 90, 468 55, 500 55" />
              <path class="wl-flow-path wl-flow-amber" d="M 435 90 C 468 90, 468 130, 500 130" />
              <path class="wl-flow-path wl-flow-emerald" d="M 685 90 C 718 90, 718 90, 750 90" />
            </svg>

            <div class="wl-journey-cols">
              ${journeyCols
                .map((col, idx) => {
                  const items = db.leads.filter((l) => l.stage === col.id);
                  const theme = STAGE_THEMES[col.id] || STAGE_THEMES.novo;
                  return `
                  <div class="wl-j-col" style="--stagger:${230 + idx * 55}ms">
                    <div class="wl-j-cards">
                      ${
                        items.length === 0
                          ? `<button type="button" class="wl-j-empty-card" data-jump="crm">
                              <span class="wl-j-plus" style="color:${theme.color};">+</span>
                              <span>Sem itens em ${esc(col.title)}</span>
                            </button>`
                          : items
                              .slice(0, 2)
                              .map(
                                (item) => `
                              <div class="wl-j-card" data-jump="crm">
                                <span class="wl-j-avatar" style="background:${theme.grad};">${esc(initialsFromName(item.name))}</span>
                                <div class="wl-j-info">
                                  <strong>${esc(item.name)}</strong>
                                  <span>${esc(item.service)}</span>
                                </div>
                                <span class="wl-j-check" style="color:${theme.color};">✓</span>
                              </div>`
                              )
                              .join("")
                      }
                    </div>
                    <div class="wl-j-col-foot">
                      <span class="wl-dot-mini" style="background:${theme.color};"></span>
                      <span>${esc(col.title)}</span>
                    </div>
                  </div>`;
                })
                .join("")}
            </div>
          </div>

          <div class="wl-quick-tiles-box">
            <div class="wl-quick-tiles">
              <button type="button" class="wl-tile-btn wl-tile-dark" id="wl-tile-appt">
                <strong>Nova<br>Consulta</strong>
                <span>Agenda rápida</span>
              </button>
              <button type="button" class="wl-tile-btn" id="wl-tile-lead">
                <i class="wl-tile-dot" style="background:#f43f5e;"></i>
                <strong>Novo Lead<br>CRM</strong>
                <span>Funil comercial</span>
              </button>
              <button type="button" class="wl-tile-btn" id="wl-tile-patient">
                <i class="wl-tile-dot" style="background:#3b82f6;"></i>
                <strong>Cadastrar<br>Paciente</strong>
                <span>Odontograma FDI</span>
              </button>
              <button type="button" class="wl-tile-btn" id="wl-tile-fin">
                <i class="wl-tile-dot" style="background:#10b981;"></i>
                <strong>Lançar<br>Orçamento</strong>
                <span>Financeiro</span>
              </button>
              <button type="button" class="wl-tile-btn" id="wl-tile-doc">
                <i class="wl-tile-dot" style="background:#6366f1;"></i>
                <strong>Adicionar<br>Dentista</strong>
                <span>Corpo clínico</span>
              </button>
              <button type="button" class="wl-tile-btn" data-jump="equipe">
                <i class="wl-tile-dot" style="background:#f59e0b;"></i>
                <strong>White<br>Label</strong>
                <span>Identidade</span>
              </button>
            </div>
            <div class="wl-j-col-foot" style="justify-content:center;margin-top:0.55rem;">
              <span>Ações Rápidas</span>
            </div>
          </div>
        </div>
      </section>

      <div class="wl-dash-grid">
        <section class="wl-panel-box" style="--stagger:300ms">
          <div class="wl-box-head">
            <h3>Agendamentos Recentes & Recebidos do Site</h3>
            <div class="wl-circle-actions">
              <button type="button" class="wl-glass-circle-act" id="wl-dash-add-appt" title="Nova Consulta" aria-label="Nova Consulta">+</button>
              <button type="button" class="wl-link-btn" data-jump="agenda">Ver agenda</button>
            </div>
          </div>
          <div class="wl-list-rows">
            ${
              db.appointments.slice(0, 6).length === 0
                ? `<p class="wl-empty">Nenhuma consulta registrada ainda.</p>`
                : db.appointments
                    .slice(0, 6)
                    .map(
                      (a, idx) => `
                  <div class="wl-row-item" style="--stagger:${320 + idx * 45}ms">
                    <div class="wl-row-main">
                      <div class="wl-row-top">
                        <strong>${esc(a.name)}</strong>
                        ${String(a.source || "").includes("Site") ? `<span class="wl-tag wl-tag-site">Site</span>` : `<span class="wl-tag">${esc(a.source)}</span>`}
                        <span class="wl-badge wl-st-${a.status.toLowerCase().replace(/[^a-z]/g, "")}">${esc(a.status)}</span>
                      </div>
                      <p class="wl-row-meta">${esc(a.service)} · ${formatDateBR(a.date)} (${esc(a.slot)}) · ${esc(extractUnitShort(a.clinic))}</p>
                    </div>
                    <div class="wl-row-actions">
                      ${
                        a.status === "Agendada"
                          ? `<button type="button" class="wl-mini-btn" data-confirm-appt="${a.id}">Confirmar</button>`
                          : ""
                      }
                      <a class="wl-mini-btn wl-wa" href="${waHref(a.phone)}" target="_blank" rel="noopener">WhatsApp</a>
                    </div>
                  </div>`
                    )
                    .join("")
            }
          </div>
        </section>

        <section class="wl-panel-box" style="--stagger:340ms">
          <div class="wl-box-head">
            <h3>Funil CRM & Volume por Unidade</h3>
            <button type="button" class="wl-link-btn" data-jump="crm">Abrir CRM</button>
          </div>

          <div class="wl-bars-block">
            <p class="wl-bars-title">Etapas do Funil</p>
            ${stageCounts
              .map(
                (st) => `
              <div class="wl-bar-row">
                <span class="wl-bar-lbl"><i class="wl-dot-mini" style="background:${st.color};"></i>${esc(st.label)}</span>
                <div class="wl-bar-track"><div class="wl-bar-fill" data-bar-pct="${Math.round((st.count / maxStageCount) * 100)}" style="width:${Math.round((st.count / maxStageCount) * 100)}%;background:${st.color};"></div></div>
                <strong class="wl-bar-num" data-anim-num="${st.count}">${st.count}</strong>
              </div>`
              )
              .join("")}
          </div>

          <div class="wl-bars-block" style="margin-top:1.15rem;">
            <p class="wl-bars-title">Consultas por Unidade</p>
            ${unitCounts
              .map(
                (u) => `
              <div class="wl-bar-row">
                <span class="wl-bar-lbl"><i class="wl-dot-mini" style="background:${u.color};"></i>${esc(u.unit)}</span>
                <div class="wl-bar-track"><div class="wl-bar-fill" data-bar-pct="${Math.round((u.count / maxUnitCount) * 100)}" style="width:${Math.round((u.count / maxUnitCount) * 100)}%;background:${u.color};"></div></div>
                <strong class="wl-bar-num" data-anim-num="${u.count}">${u.count}</strong>
              </div>`
              )
              .join("")}
          </div>
        </section>
      </div>
    `;

    body.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-jump");
        renderPanelContent();
      });
    });

    const bAppt = body.querySelector("#wl-tile-appt");
    if (bAppt) bAppt.addEventListener("click", () => openSubModalAppt());
    const bDashAppt = body.querySelector("#wl-dash-add-appt");
    if (bDashAppt) bDashAppt.addEventListener("click", () => openSubModalAppt());
    const bLead = body.querySelector("#wl-tile-lead");
    if (bLead) bLead.addEventListener("click", () => openSubModalLead());
    const bDashLead = body.querySelector("#wl-dash-add-lead");
    if (bDashLead) bDashLead.addEventListener("click", () => openSubModalLead());
    const bPt = body.querySelector("#wl-tile-patient");
    if (bPt) bPt.addEventListener("click", () => openSubModalPatient());
    const bFin = body.querySelector("#wl-tile-fin");
    if (bFin) bFin.addEventListener("click", () => openSubModalFinance());
    const bDoc = body.querySelector("#wl-tile-doc");
    if (bDoc) bDoc.addEventListener("click", () => openSubModalDoctor());

    body.querySelectorAll("[data-confirm-appt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-confirm-appt");
        const curr = loadDb();
        const item = curr.appointments.find((x) => x.id === id);
        if (item) {
          item.status = "Confirmada";
          saveDb(curr);
          showToast(`Consulta de ${item.name} confirmada.`);
          renderPanelContent();
        }
      });
    });
  }

  function renderAgenda(body, db) {
    const q = filters.apptSearch.trim().toLowerCase();
    const list = db.appointments.filter((a) => {
      if (filters.apptStatus !== "Todos" && a.status !== filters.apptStatus) return false;
      if (filters.apptUnit !== "Todas" && !String(a.clinic).includes(filters.apptUnit.split(",")[0])) return false;
      if (q && !(`${a.name} ${a.code} ${a.service} ${a.phone}`.toLowerCase().includes(q))) return false;
      return true;
    });

    body.innerHTML = `
      <div class="wl-toolbar">
        <div class="wl-toolbar-left">
          <input id="wl-appt-search" class="wl-ctrl-input" type="search" placeholder="Buscar paciente, código DC ou tratamento..." value="${esc(filters.apptSearch)}">
          <select id="wl-appt-status" class="wl-ctrl-select">
            ${["Todos", ...STATUS_APPT].map((s) => `<option value="${s}" ${filters.apptStatus === s ? "selected" : ""}>${s}</option>`).join("")}
          </select>
          <select id="wl-appt-unit" class="wl-ctrl-select">
            <option value="Todas">Todas unidades</option>
            ${CLINIC_UNITS.map((u) => `<option value="${u}" ${filters.apptUnit === u ? "selected" : ""}>${u}</option>`).join("")}
          </select>
        </div>
        <button type="button" class="wl-adm-btn-pri" id="wl-btn-new-appt">+ Agendar Consulta</button>
      </div>

      <div class="wl-panel-box">
        ${
          list.length === 0
            ? `<div class="wl-empty-cta">
                <p class="wl-empty">${q || filters.apptStatus !== "Todos" || filters.apptUnit !== "Todas" ? "Nenhuma consulta encontrada para os filtros selecionados." : "Nenhuma consulta registrada nesta conta ainda."}</p>
                <div class="wl-empty-actions">
                  ${q || filters.apptStatus !== "Todos" || filters.apptUnit !== "Todas" ? `<button type="button" class="wl-adm-btn-sec" id="wl-empty-clear-appt">Limpar filtros</button>` : ""}
                  <button type="button" class="wl-adm-btn-pri wl-sm" id="wl-empty-new-appt">+ Agendar Consulta</button>
                </div>
              </div>`
            : `<div class="wl-table-wrap">
                <table class="wl-table">
                  <thead>
                    <tr>
                      <th>Código / Origem</th>
                      <th>Paciente & Contato</th>
                      <th>Tratamento & Profissional</th>
                      <th>Data & Unidade</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list
                      .map(
                        (a) => `
                      <tr>
                        <td data-label="Código / Origem">
                          <strong>${esc(a.code || "—")}</strong>
                          <div class="wl-sub-txt">${esc(a.source || "Site")}</div>
                        </td>
                        <td data-label="Paciente" class="wl-td-main">
                          <strong>${esc(a.name)}</strong>
                          <div class="wl-sub-txt">${esc(a.phone)}${a.email && a.email !== "—" ? " · " + esc(a.email) : ""}</div>
                          ${a.notes ? `<div class="wl-note-txt">${esc(a.notes)}</div>` : ""}
                        </td>
                        <td data-label="Tratamento">
                          <strong>${esc(a.service)}</strong>
                          <div class="wl-sub-txt">${esc(a.doctor || "Especialista")}</div>
                        </td>
                        <td data-label="Data & Unidade">
                          <strong>${formatDateBR(a.date)}</strong>
                          <div class="wl-sub-txt">${esc(a.slot)} · ${esc(extractUnitShort(a.clinic))}</div>
                        </td>
                        <td data-label="Status">
                          <select class="wl-inline-select" data-appt-status="${a.id}">
                            ${STATUS_APPT.map((s) => `<option value="${s}" ${a.status === s ? "selected" : ""}>${s}</option>`).join("")}
                          </select>
                        </td>
                        <td data-label="Ações">
                          <div class="wl-tbl-actions">
                            <a class="wl-mini-btn wl-wa" href="${waHref(a.phone)}" target="_blank" rel="noopener">WhatsApp</a>
                            <button type="button" class="wl-mini-btn wl-danger" data-del-appt="${a.id}">Excluir</button>
                          </div>
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    const clrAppt = body.querySelector("#wl-empty-clear-appt");
    if (clrAppt) {
      clrAppt.addEventListener("click", () => {
        filters.apptSearch = "";
        filters.apptStatus = "Todos";
        filters.apptUnit = "Todas";
        renderPanelContent();
      });
    }
    const empAppt = body.querySelector("#wl-empty-new-appt");
    if (empAppt) empAppt.addEventListener("click", () => openSubModalAppt());

    body.querySelector("#wl-appt-search").addEventListener("input", (e) => {
      filters.apptSearch = e.target.value;
      renderPanelContent();
      const el = panelEl.querySelector("#wl-appt-search");
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    });
    body.querySelector("#wl-appt-status").addEventListener("change", (e) => {
      filters.apptStatus = e.target.value;
      renderPanelContent();
    });
    body.querySelector("#wl-appt-unit").addEventListener("change", (e) => {
      filters.apptUnit = e.target.value;
      renderPanelContent();
    });
    body.querySelector("#wl-btn-new-appt").addEventListener("click", () => openSubModalAppt());

    body.querySelectorAll("[data-appt-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const id = sel.getAttribute("data-appt-status");
        const curr = loadDb();
        const appt = curr.appointments.find((x) => x.id === id);
        if (appt) {
          appt.status = sel.value;
          saveDb(curr);
          showToast(`Status atualizado para ${sel.value}.`);
        }
      });
    });

    body.querySelectorAll("[data-del-appt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del-appt");
        const curr = loadDb();
        curr.appointments = curr.appointments.filter((x) => x.id !== id);
        saveDb(curr);
        showToast("Consulta removida da agenda.");
        renderPanelContent();
      });
    });
  }

  function renderCRM(body, db) {
    const q = filters.crmSearch.trim().toLowerCase();
    const list = db.leads.filter((l) => {
      if (filters.crmUnit !== "Todas" && !String(l.unit).includes(filters.crmUnit.split(",")[0])) return false;
      if (q && !(`${l.name} ${l.service} ${l.phone} ${l.source}`.toLowerCase().includes(q))) return false;
      return true;
    });

    body.innerHTML = `
      <div class="wl-toolbar">
        <div class="wl-toolbar-left">
          <input id="wl-crm-search" class="wl-ctrl-input" type="search" placeholder="Buscar lead, telefone ou serviço..." value="${esc(filters.crmSearch)}">
          <select id="wl-crm-unit" class="wl-ctrl-select">
            <option value="Todas">Todas unidades</option>
            ${CLINIC_UNITS.map((u) => `<option value="${u}" ${filters.crmUnit === u ? "selected" : ""}>${u}</option>`).join("")}
          </select>
          <div class="wl-seg-btns">
            <button type="button" class="wl-seg-btn ${crmViewMode === "kanban" ? "wl-active" : ""}" data-crm-view="kanban">Kanban</button>
            <button type="button" class="wl-seg-btn ${crmViewMode === "list" ? "wl-active" : ""}" data-crm-view="list">Lista</button>
          </div>
        </div>
        <button type="button" class="wl-adm-btn-pri" id="wl-btn-new-lead">+ Novo Lead CRM</button>
      </div>

      ${
        crmViewMode === "kanban"
          ? `<div id="wl-crm-stage-pills" class="wl-crm-jump-bar" aria-label="Etapas do funil">
              ${CRM_STAGES.map((st) => {
                const cnt = list.filter((l) => l.stage === st.id).length;
                const th = STAGE_THEMES[st.id] || STAGE_THEMES.novo;
                return `<button type="button" class="wl-crm-jump-pill" data-scroll-stage="${st.id}"><i class="wl-dot-mini" style="background:${th.color};"></i>${esc(st.label.split(" ")[0])} <strong>${cnt}</strong></button>`;
              }).join("")}
            </div>
            <div class="wl-kanban">
              ${CRM_STAGES.map((stage) => {
                const items = list.filter((l) => l.stage === stage.id);
                const sum = items.reduce((s, x) => s + Number(x.value || 0), 0);
                const theme = STAGE_THEMES[stage.id] || STAGE_THEMES.novo;
                return `
                  <div class="wl-kb-col wl-kb-col-${stage.id}" data-kb-stage="${stage.id}">
                    <div class="wl-kb-head">
                      <div>
                        <strong><i class="wl-dot-mini" style="background:${theme.color};"></i>${esc(stage.label)}</strong>
                        <span data-anim-money="${sum}">${formatMoney(sum)}</span>
                      </div>
                      <span class="wl-kb-count" style="background:${theme.soft};color:${theme.color} !important;" data-anim-num="${items.length}">${items.length}</span>
                    </div>
                    <div class="wl-kb-cards">
                      ${
                        items.length === 0
                          ? `<p class="wl-kb-empty">Sem leads nesta etapa</p>`
                          : items
                              .map(
                                (l) => `
                            <article class="wl-kb-card">
                              <div class="wl-kb-card-top">
                                <strong>${esc(l.name)}</strong>
                                <span class="wl-tag ${String(l.source || "").includes("Site") ? "wl-tag-site" : ""}">${esc(l.source)}</span>
                              </div>
                              <p class="wl-kb-service">${esc(l.service)}</p>
                              <p class="wl-kb-meta">${esc(l.unit)} · <strong>${formatMoney(l.value)}</strong></p>
                              ${l.notes ? `<p class="wl-kb-note">${esc(l.notes)}</p>` : ""}
                              <div class="wl-kb-move">
                                <select class="wl-inline-select" data-lead-stage="${l.id}">
                                  ${CRM_STAGES.map((st) => `<option value="${st.id}" ${l.stage === st.id ? "selected" : ""}>${st.label}</option>`).join("")}
                                </select>
                              </div>
                              <div class="wl-kb-foot">
                                <a class="wl-mini-btn wl-wa" href="${waHref(l.phone)}" target="_blank" rel="noopener">WhatsApp</a>
                                <button type="button" class="wl-mini-btn" data-lead-book="${l.id}">Agendar</button>
                                <button type="button" class="wl-mini-btn wl-danger" data-lead-del="${l.id}">×</button>
                              </div>
                            </article>`
                              )
                              .join("")
                      }
                    </div>
                  </div>`;
              }).join("")}
            </div>`
          : `<div class="wl-panel-box">
              ${
                list.length === 0
                  ? `<div class="wl-empty-cta">
                      <p class="wl-empty">Nenhum lead no funil ainda.</p>
                      <button type="button" class="wl-adm-btn-pri wl-sm" id="wl-empty-new-lead">+ Novo Lead CRM</button>
                    </div>`
                  : `<div class="wl-table-wrap">
                      <table class="wl-table">
                        <thead>
                          <tr>
                            <th>Lead</th>
                            <th>Procedimento</th>
                            <th>Unidade</th>
                            <th>Valor Estimado</th>
                            <th>Etapa</th>
                            <th>Ações</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${list
                            .map(
                              (l) => `
                            <tr>
                              <td data-label="Lead" class="wl-td-main"><strong>${esc(l.name)}</strong><div class="wl-sub-txt">${esc(l.phone)} · ${esc(l.source)}</div></td>
                              <td data-label="Procedimento">${esc(l.service)}</td>
                              <td data-label="Unidade">${esc(l.unit)}</td>
                              <td data-label="Valor"><strong>${formatMoney(l.value)}</strong></td>
                              <td data-label="Etapa">
                                <select class="wl-inline-select" data-lead-stage="${l.id}">
                                  ${CRM_STAGES.map((st) => `<option value="${st.id}" ${l.stage === st.id ? "selected" : ""}>${st.label}</option>`).join("")}
                                </select>
                              </td>
                              <td data-label="Ações">
                                <div class="wl-tbl-actions">
                                  <a class="wl-mini-btn wl-wa" href="${waHref(l.phone)}" target="_blank" rel="noopener">WhatsApp</a>
                                  <button type="button" class="wl-mini-btn" data-lead-book="${l.id}">Agendar</button>
                                  <button type="button" class="wl-mini-btn wl-danger" data-lead-del="${l.id}">Excluir</button>
                                </div>
                              </td>
                            </tr>`
                            )
                            .join("")}
                        </tbody>
                      </table>
                    </div>`
              }
            </div>`
      }
    `;

    body.querySelectorAll("[data-scroll-stage]").forEach((pill) => {
      pill.addEventListener("click", () => {
        const stId = pill.getAttribute("data-scroll-stage");
        const col = body.querySelector(`[data-kb-stage="${stId}"]`);
        if (col && typeof col.scrollIntoView === "function") {
          col.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        }
        body.querySelectorAll(".wl-crm-jump-pill").forEach((p) => p.classList.toggle("wl-active", p === pill));
      });
    });
    const empLead = body.querySelector("#wl-empty-new-lead");
    if (empLead) empLead.addEventListener("click", () => openSubModalLead());

    body.querySelector("#wl-crm-search").addEventListener("input", (e) => {
      filters.crmSearch = e.target.value;
      renderPanelContent();
      const el = panelEl.querySelector("#wl-crm-search");
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    });
    body.querySelector("#wl-crm-unit").addEventListener("change", (e) => {
      filters.crmUnit = e.target.value;
      renderPanelContent();
    });
    body.querySelectorAll("[data-crm-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        crmViewMode = btn.getAttribute("data-crm-view");
        renderPanelContent();
      });
    });
    body.querySelector("#wl-btn-new-lead").addEventListener("click", () => openSubModalLead());

    body.querySelectorAll("[data-lead-stage]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const id = sel.getAttribute("data-lead-stage");
        const curr = loadDb();
        const lead = curr.leads.find((x) => x.id === id);
        if (lead) {
          lead.stage = sel.value;
          lead.updatedAt = todayISO(0);
          saveDb(curr);
          showToast(`${lead.name} movido no funil.`);
          renderPanelContent();
        }
      });
    });

    body.querySelectorAll("[data-lead-book]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const curr = loadDb();
        const lead = curr.leads.find((x) => x.id === btn.getAttribute("data-lead-book"));
        if (lead) openSubModalAppt(lead);
      });
    });

    body.querySelectorAll("[data-lead-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-lead-del");
        const curr = loadDb();
        curr.leads = curr.leads.filter((x) => x.id !== id);
        saveDb(curr);
        showToast("Lead removido do CRM.");
        renderPanelContent();
      });
    });
  }

  function renderPatients(body, db) {
    const q = filters.patientSearch.trim().toLowerCase();
    const list = db.patients.filter(
      (p) => !q || `${p.name} ${p.phone} ${p.email} ${p.unit}`.toLowerCase().includes(q)
    );

    if (selectedPatientId) {
      const patient = db.patients.find((p) => p.id === selectedPatientId);
      if (patient) {
        renderPatientDetail(body, patient);
        return;
      }
      selectedPatientId = null;
    }

    body.innerHTML = `
      <div class="wl-toolbar">
        <div class="wl-toolbar-left">
          <input id="wl-pt-search" class="wl-ctrl-input" type="search" placeholder="Buscar paciente por nome, WhatsApp ou unidade..." value="${esc(filters.patientSearch)}">
        </div>
        <button type="button" class="wl-adm-btn-pri" id="wl-btn-new-patient">+ Novo Paciente</button>
      </div>

      <div class="wl-patients-grid">
        ${
          list.length === 0
            ? `<div class="wl-panel-box wl-empty-cta" style="grid-column:1 / -1;">
                <p class="wl-empty">${q ? "Nenhum paciente encontrado na busca." : "Nenhum paciente cadastrado nesta conta ainda."}</p>
                <button type="button" class="wl-adm-btn-pri wl-sm" id="wl-empty-new-pt">+ Cadastrar Primeiro Paciente</button>
              </div>`
            : list
                .map((p) => {
                  const marked = Object.keys(p.teeth || {}).length;
                  return `
                <div class="wl-panel-box wl-pt-card">
                  <div class="wl-pt-head">
                    <div>
                      <h4>${esc(p.name)}</h4>
                      <span>${esc(p.unit)}</span>
                    </div>
                    <span class="wl-tag">${marked} dente(s) mapeado(s)</span>
                  </div>
                  <p class="wl-pt-info">${esc(p.phone)} · ${esc(p.email)}</p>
                  <p class="wl-pt-allergy">Alertas/Anamnese: ${esc(p.allergies || "Nenhuma")}</p>
                  <div class="wl-pt-foot">
                    <span>Última visita: ${formatDateBR(p.lastVisit)}</span>
                    <button type="button" class="wl-adm-btn-pri wl-sm" data-open-pt="${p.id}">Prontuário & Odontograma</button>
                  </div>
                </div>`;
                })
                .join("")
        }
      </div>
    `;

    const empPt = body.querySelector("#wl-empty-new-pt");
    if (empPt) empPt.addEventListener("click", () => openSubModalPatient());

    body.querySelector("#wl-pt-search").addEventListener("input", (e) => {
      filters.patientSearch = e.target.value;
      renderPanelContent();
      const el = panelEl.querySelector("#wl-pt-search");
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    });
    body.querySelector("#wl-btn-new-patient").addEventListener("click", () => openSubModalPatient());
    body.querySelectorAll("[data-open-pt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedPatientId = btn.getAttribute("data-open-pt");
        renderPanelContent();
      });
    });
  }

  function renderPatientDetail(body, patient) {
    const teethMap = patient.teeth || {};
    function renderToothBtn(num) {
      const stId = teethMap[num] || "normal";
      const st = TOOTH_STATES.find((t) => t.id === stId) || TOOTH_STATES[0];
      return `<button type="button" class="wl-tooth-btn" data-tooth="${num}" style="background:${st.color};border-color:${st.border};" title="Dente ${num}: ${st.label}"><span>${num}</span><small>${stId === "normal" ? "•" : st.label.slice(0, 3)}</small></button>`;
    }

    body.innerHTML = `
      <div class="wl-toolbar">
        <button type="button" class="wl-adm-btn-sec" id="wl-pt-back">← Voltar para Pacientes</button>
        <div class="wl-tbl-actions">
          <a class="wl-adm-btn-sec" href="${waHref(patient.phone)}" target="_blank" rel="noopener">Enviar WhatsApp</a>
          <button type="button" class="wl-adm-btn-pri" id="wl-pt-book">Agendar Retorno</button>
        </div>
      </div>

      <div class="wl-panel-box" style="margin-bottom:1rem;">
        <div class="wl-pt-detail-head">
          <div>
            <h3>${esc(patient.name)}</h3>
            <p class="wl-row-meta">${esc(patient.document)} · ${esc(patient.unit)}</p>
            <p class="wl-row-meta">Contato: ${esc(patient.phone)} · ${esc(patient.email)}</p>
          </div>
          <div class="wl-allergy-box">
            <label for="wl-pt-allergy-inp">Alertas Médicos / Alergias</label>
            <div class="wl-inline-edit">
              <input id="wl-pt-allergy-inp" class="wl-ctrl-input" type="text" value="${esc(patient.allergies || "")}">
              <button type="button" class="wl-adm-btn-sec" id="wl-save-allergy">Salvar</button>
            </div>
          </div>
        </div>
      </div>

      <div class="wl-panel-box" style="margin-bottom:1rem;">
        <div class="wl-box-head">
          <h3>Odontograma Interativo (Notação FDI)</h3>
          <span class="wl-sub-txt">Clique em qualquer dente para alternar o registro clínico</span>
        </div>
        <div class="wl-tooth-legend">
          ${TOOTH_STATES.map((s) => `<span><i style="background:${s.color};border-color:${s.border};"></i>${s.label}</span>`).join("")}
        </div>
        <div class="wl-odonto-grid">
          <div class="wl-odonto-arch">
            <span class="wl-arch-label">Arco Superior</span>
            <div class="wl-teeth-row">${FDI_UPPER.map(renderToothBtn).join("")}</div>
          </div>
          <div class="wl-odonto-arch">
            <span class="wl-arch-label">Arco Inferior</span>
            <div class="wl-teeth-row">${FDI_LOWER.map(renderToothBtn).join("")}</div>
          </div>
        </div>
      </div>

      <div class="wl-panel-box">
        <div class="wl-box-head">
          <h3>Evolução Clínica & Anotações</h3>
        </div>
        <form id="wl-evo-form" class="wl-evo-form">
          <input id="wl-evo-note" class="wl-ctrl-input" type="text" placeholder="Descreva procedimento executado, medicação ou próximo passo..." required>
          <button type="submit" class="wl-adm-btn-pri">Registrar Evolução</button>
        </form>
        <div class="wl-evo-list">
          ${
            !patient.evolutions || patient.evolutions.length === 0
              ? `<p class="wl-empty">Nenhuma evolução clínica registrada ainda.</p>`
              : patient.evolutions
                  .map(
                    (ev) => `<div class="wl-evo-item"><strong>${formatDateBR(ev.date)}</strong><p>${esc(ev.note)}</p></div>`
                  )
                  .join("")
          }
        </div>
      </div>
    `;

    body.querySelector("#wl-pt-back").addEventListener("click", () => {
      selectedPatientId = null;
      renderPanelContent();
    });
    body.querySelector("#wl-pt-book").addEventListener("click", () => openSubModalAppt(patient));
    body.querySelector("#wl-save-allergy").addEventListener("click", () => {
      const val = body.querySelector("#wl-pt-allergy-inp").value.trim();
      const curr = loadDb();
      const target = curr.patients.find((x) => x.id === patient.id);
      if (target) {
        target.allergies = val || "Nenhuma";
        saveDb(curr);
        showToast("Alerta médico salvo no prontuário.");
      }
    });

    body.querySelectorAll("[data-tooth]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const num = Number(btn.getAttribute("data-tooth"));
        const curr = loadDb();
        const target = curr.patients.find((x) => x.id === patient.id);
        if (!target) return;
        target.teeth = target.teeth || {};
        const currState = target.teeth[num] || "normal";
        const nextIdx = (TOOTH_STATES.findIndex((s) => s.id === currState) + 1) % TOOTH_STATES.length;
        const nextState = TOOTH_STATES[nextIdx];
        if (nextState.id === "normal") delete target.teeth[num];
        else target.teeth[num] = nextState.id;
        saveDb(curr);
        showToast(`Dente ${num}: ${nextState.label}`);
        renderPanelContent();
      });
    });

    body.querySelector("#wl-evo-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = body.querySelector("#wl-evo-note");
      const text = inp.value.trim();
      if (!text) return;
      const curr = loadDb();
      const target = curr.patients.find((x) => x.id === patient.id);
      if (target) {
        target.evolutions = target.evolutions || [];
        target.evolutions.unshift({ date: todayISO(0), note: text });
        target.lastVisit = todayISO(0);
        saveDb(curr);
        showToast("Evolução clínica salva.");
        renderPanelContent();
      }
    });
  }

  function renderFinances(body, db) {
    const paid = db.finances.filter((f) => f.status === "Pago").reduce((s, f) => s + Number(f.amount || 0), 0);
    const open = db.finances.filter((f) => f.status === "Aberto").reduce((s, f) => s + Number(f.amount || 0), 0);
    const quote = db.finances.filter((f) => f.status === "Orçamento").reduce((s, f) => s + Number(f.amount || 0), 0);
    const list = db.finances.filter((f) => filters.financeFilter === "Todos" || f.status === filters.financeFilter);

    body.innerHTML = `
      <div class="wl-kpi-grid wl-kpi-3">
        <div class="wl-kpi-card wl-kpi-emerald">
          <span class="wl-kpi-lbl">Recebido</span>
          <strong class="wl-kpi-val" data-anim-money="${paid}">${formatMoney(paid)}</strong>
        </div>
        <div class="wl-kpi-card wl-kpi-amber">
          <span class="wl-kpi-lbl">Em Aberto / Parcelado</span>
          <strong class="wl-kpi-val" data-anim-money="${open}">${formatMoney(open)}</strong>
        </div>
        <div class="wl-kpi-card wl-kpi-indigo">
          <span class="wl-kpi-lbl">Orçamentos Enviados</span>
          <strong class="wl-kpi-val" data-anim-money="${quote}">${formatMoney(quote)}</strong>
        </div>
      </div>

      <div class="wl-toolbar">
        <div class="wl-seg-btns">
          ${["Todos", "Pago", "Aberto", "Orçamento"]
            .map(
              (f) =>
                `<button type="button" class="wl-seg-btn ${filters.financeFilter === f ? "wl-active" : ""}" data-fin-filter="${f}">${f}</button>`
            )
            .join("")}
        </div>
        <button type="button" class="wl-adm-btn-pri" id="wl-btn-new-fin">+ Novo Orçamento / Recebimento</button>
      </div>

      <div class="wl-panel-box">
        ${
          list.length === 0
            ? `<div class="wl-empty-cta">
                <p class="wl-empty">Nenhum lançamento financeiro nesta conta ainda.</p>
                <button type="button" class="wl-adm-btn-pri wl-sm" id="wl-empty-new-fin">+ Lançar Orçamento / Recebimento</button>
              </div>`
            : `<div class="wl-table-wrap">
                <table class="wl-table">
                  <thead>
                    <tr>
                      <th>Paciente</th>
                      <th>Procedimento / Plano</th>
                      <th>Unidade</th>
                      <th>Data</th>
                      <th>Valor</th>
                      <th>Status</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${list
                      .map(
                        (f) => `
                      <tr>
                        <td data-label="Paciente" class="wl-td-main"><strong>${esc(f.patient)}</strong></td>
                        <td data-label="Procedimento">${esc(f.procedure)}</td>
                        <td data-label="Unidade">${esc(f.unit)}</td>
                        <td data-label="Data">${formatDateBR(f.date)}</td>
                        <td data-label="Valor"><strong>${formatMoney(f.amount)}</strong></td>
                        <td data-label="Status">
                          <select class="wl-inline-select" data-fin-status="${f.id}">
                            ${["Pago", "Aberto", "Orçamento"].map((s) => `<option value="${s}" ${f.status === s ? "selected" : ""}>${s}</option>`).join("")}
                          </select>
                        </td>
                        <td data-label="Ações">
                          <div class="wl-tbl-actions">
                            ${f.status !== "Pago" ? `<button type="button" class="wl-mini-btn" data-fin-pay="${f.id}">Receber</button>` : ""}
                            <button type="button" class="wl-mini-btn wl-danger" data-fin-del="${f.id}">Excluir</button>
                          </div>
                        </td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    const empFin = body.querySelector("#wl-empty-new-fin");
    if (empFin) empFin.addEventListener("click", () => openSubModalFinance());

    body.querySelectorAll("[data-fin-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filters.financeFilter = btn.getAttribute("data-fin-filter");
        renderPanelContent();
      });
    });
    body.querySelector("#wl-btn-new-fin").addEventListener("click", () => openSubModalFinance());
    body.querySelectorAll("[data-fin-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const curr = loadDb();
        const item = curr.finances.find((x) => x.id === sel.getAttribute("data-fin-status"));
        if (item) {
          item.status = sel.value;
          saveDb(curr);
          showToast("Status financeiro atualizado.");
          renderPanelContent();
        }
      });
    });
    body.querySelectorAll("[data-fin-pay]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const curr = loadDb();
        const item = curr.finances.find((x) => x.id === btn.getAttribute("data-fin-pay"));
        if (item) {
          item.status = "Pago";
          saveDb(curr);
          showToast(`Pagamento de ${item.patient} confirmado.`);
          renderPanelContent();
        }
      });
    });
    body.querySelectorAll("[data-fin-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-fin-del");
        const curr = loadDb();
        curr.finances = curr.finances.filter((x) => x.id !== id);
        saveDb(curr);
        showToast("Lançamento removido.");
        renderPanelContent();
      });
    });
  }

  function renderTeamAndSettings(body, db) {
    const brand = getBrandInfo();
    body.innerHTML = `
      <div class="wl-dash-grid">
        <section class="wl-panel-box">
          <div class="wl-box-head">
            <h3>Configuração White Label da Clínica</h3>
          </div>
          <form id="wl-settings-form" class="wl-form-col">
            <div class="wl-adm-field">
              <label>Login exclusivo desta conta (dados isolados)</label>
              <input class="wl-ctrl-input" type="email" value="${esc(brand.loginEmail || brand.email)}" disabled style="opacity:0.75;">
            </div>
            <div class="wl-adm-field">
              <label for="wl-set-brand">Nome exibido no site (Topo e Rodapé)</label>
              <input id="wl-set-brand" class="wl-ctrl-input" type="text" maxlength="44" value="${esc(brand.name)}" required>
            </div>
            <div class="wl-adm-field">
              <label for="wl-set-email">E-mail de contato exibido no site</label>
              <input id="wl-set-email" class="wl-ctrl-input" type="email" value="${esc(brand.email)}" required>
            </div>
            <div class="wl-tbl-actions">
              <button type="submit" class="wl-adm-btn-pri">Aplicar White Label Agora</button>
              <button type="button" class="wl-adm-btn-sec" id="wl-export-json">Exportar Dados (JSON)</button>
              <button type="button" class="wl-adm-btn-sec" id="wl-adm-settings-logout">Sair / Trocar Clínica</button>
            </div>
          </form>
        </section>

        <section class="wl-panel-box">
          <div class="wl-box-head">
            <h3>Corpo Clínico & Especialistas</h3>
            <button type="button" class="wl-adm-btn-pri wl-sm" id="wl-btn-new-doc">+ Adicionar</button>
          </div>
          <div class="wl-list-rows">
            ${
              db.team.length === 0
                ? `<p class="wl-empty">Nenhum especialista cadastrado nesta conta. Clique em "+ Adicionar" acima.</p>`
                : db.team
                    .map(
                      (doc) => `
                    <div class="wl-row-item">
                      <div class="wl-row-main">
                        <strong>${esc(doc.name)}</strong>
                        <p class="wl-row-meta">${esc(doc.role)} · ${esc(doc.cro)} · ${esc(doc.unit)}</p>
                      </div>
                      <span class="wl-tag">${esc(doc.status)}</span>
                    </div>`
                    )
                    .join("")
            }
          </div>
        </section>
      </div>
    `;

    body.querySelector("#wl-settings-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const newName = body.querySelector("#wl-set-brand").value.trim();
      const newEmail = body.querySelector("#wl-set-email").value.trim().toLowerCase();
      if (newName.length < 2) {
        showToast("Informe um nome com pelo menos 2 caracteres.");
        return;
      }
      if (window.__clinicWhiteLabel && window.__clinicWhiteLabel.updateBrandSettings) {
        window.__clinicWhiteLabel.updateBrandSettings({ clinicName: newName, email: newEmail });
        showToast(`White Label atualizado para "${newName}".`);
        renderPanelContent();
      }
    });

    body.querySelector("#wl-export-json").addEventListener("click", () => {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(loadDb(), null, 2));
      const a = document.createElement("a");
      a.href = dataStr;
      a.download = `clinica-${brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
      a.click();
      showToast("Backup JSON gerado.");
    });

    body.querySelector("#wl-btn-new-doc").addEventListener("click", () => openSubModalDoctor());
    const setLogout = body.querySelector("#wl-adm-settings-logout");
    if (setLogout) {
      setLogout.addEventListener("click", () => {
        closePanel();
        if (window.__clinicWhiteLabel && window.__clinicWhiteLabel.logout) {
          window.__clinicWhiteLabel.logout();
        }
      });
    }
  }

  function showSubModal(html, onBind) {
    if (!panelEl) return;
    const box = panelEl.querySelector("#wl-adm-submodal");
    if (!box) return;
    box.style.display = "flex";
    box.innerHTML = `<div class="wl-adm-subcard"><span class="wl-sub-handle" aria-hidden="true"></span><button type="button" class="wl-adm-close" id="wl-sub-close" aria-label="Fechar">×</button>${html}</div>`;
    box.querySelector("#wl-sub-close").addEventListener("click", closeSubModal);
    box.onclick = (e) => {
      if (e.target === box) closeSubModal();
    };
    onBind(box);
  }

  function closeSubModal() {
    if (!panelEl) return;
    const box = panelEl.querySelector("#wl-adm-submodal");
    if (box) {
      box.style.display = "none";
      box.innerHTML = "";
    }
  }

  function openSubModalAppt(prefill) {
    const db = loadDb();
    showSubModal(
      `
      <h3>Nova Consulta</h3>
      <form id="wl-sub-appt" class="wl-form-grid">
        <div class="wl-adm-field wl-full">
          <label for="wl-sa-name">Paciente *</label>
          <input id="wl-sa-name" class="wl-ctrl-input" type="text" value="${esc(prefill?.name || "")}" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sa-phone">WhatsApp *</label>
          <input id="wl-sa-phone" class="wl-ctrl-input" type="tel" placeholder="(11) 99999-9999" value="${esc(prefill?.phone || "")}" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sa-date">Data *</label>
          <input id="wl-sa-date" class="wl-ctrl-input" type="date" value="${todayISO(0)}" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sa-unit">Unidade</label>
          <select id="wl-sa-unit" class="wl-ctrl-select">
            ${CLINIC_UNITS.map((u) => `<option value="${u}" ${prefill?.unit === u ? "selected" : ""}>${u}</option>`).join("")}
          </select>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sa-slot">Período</label>
          <select id="wl-sa-slot" class="wl-ctrl-select">
            <option value="Manhã (09:00 - 12:00)">Manhã (09:00 - 12:00)</option>
            <option value="Tarde (13:00 - 16:00)">Tarde (13:00 - 16:00)</option>
            <option value="Final da Tarde (16:00 - 19:00)">Final da Tarde (16:00 - 19:00)</option>
          </select>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sa-service">Tratamento</label>
          <select id="wl-sa-service" class="wl-ctrl-select">
            ${SERVICES_LIST.map((s) => `<option value="${s}" ${prefill?.service === s ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sa-doc">Especialista</label>
          <select id="wl-sa-doc" class="wl-ctrl-select">
            ${
              db.team.length
                ? db.team.map((d) => `<option value="${esc(d.name)}">${esc(d.name)} (${esc(d.unit)})</option>`).join("")
                : `<option value="Equipe Clínica">Equipe Clínica</option>`
            }
          </select>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sa-notes">Observações</label>
          <input id="wl-sa-notes" class="wl-ctrl-input" type="text" placeholder="Ex.: Avaliação panorâmica ou retorno">
        </div>
        <div class="wl-adm-subactions wl-full">
          <button type="button" class="wl-adm-btn-sec" id="wl-sub-cancel">Cancelar</button>
          <button type="submit" class="wl-adm-btn-pri">Salvar Consulta</button>
        </div>
      </form>`,
      (box) => {
        box.querySelector("#wl-sub-cancel").addEventListener("click", closeSubModal);
        box.querySelector("#wl-sub-appt").addEventListener("submit", (e) => {
          e.preventDefault();
          saveBooking({
            name: box.querySelector("#wl-sa-name").value.trim(),
            phone: box.querySelector("#wl-sa-phone").value.trim(),
            email: prefill?.email || "",
            date: box.querySelector("#wl-sa-date").value,
            clinic: box.querySelector("#wl-sa-unit").value,
            slot: box.querySelector("#wl-sa-slot").value,
            service: box.querySelector("#wl-sa-service").value,
            notes: box.querySelector("#wl-sa-notes").value.trim(),
            source: "Painel Interno",
            isSiteNew: false
          });
          closeSubModal();
          showToast("Consulta adicionada à agenda e ao CRM.");
          renderPanelContent();
        });
      }
    );
  }

  function openSubModalLead() {
    showSubModal(
      `
      <h3>Novo Lead no CRM</h3>
      <form id="wl-sub-lead" class="wl-form-grid">
        <div class="wl-adm-field wl-full">
          <label for="wl-sl-name">Nome *</label>
          <input id="wl-sl-name" class="wl-ctrl-input" type="text" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sl-phone">Telefone / WhatsApp *</label>
          <input id="wl-sl-phone" class="wl-ctrl-input" type="tel" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sl-val">Valor Estimado (R$)</label>
          <input id="wl-sl-val" class="wl-ctrl-input" type="number" value="4500" min="0" step="50">
        </div>
        <div class="wl-adm-field">
          <label for="wl-sl-unit">Unidade</label>
          <select id="wl-sl-unit" class="wl-ctrl-select">
            ${CLINIC_UNITS.map((u) => `<option value="${u}">${u}</option>`).join("")}
          </select>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sl-src">Origem</label>
          <select id="wl-sl-src" class="wl-ctrl-select">
            <option value="WhatsApp">WhatsApp</option>
            <option value="Instagram">Instagram</option>
            <option value="Indicação">Indicação</option>
            <option value="Recepção">Recepção</option>
          </select>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sl-srv">Interesse Clínico</label>
          <select id="wl-sl-srv" class="wl-ctrl-select">
            ${SERVICES_LIST.map((s) => `<option value="${s}">${s}</option>`).join("")}
          </select>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sl-note">Notas de Follow-up</label>
          <input id="wl-sl-note" class="wl-ctrl-input" type="text" placeholder="Ex.: Enviar simulação após radiografia">
        </div>
        <div class="wl-adm-subactions wl-full">
          <button type="button" class="wl-adm-btn-sec" id="wl-sub-cancel">Cancelar</button>
          <button type="submit" class="wl-adm-btn-pri">Adicionar ao CRM</button>
        </div>
      </form>`,
      (box) => {
        box.querySelector("#wl-sub-cancel").addEventListener("click", closeSubModal);
        box.querySelector("#wl-sub-lead").addEventListener("submit", (e) => {
          e.preventDefault();
          const curr = loadDb();
          curr.leads.unshift({
            id: "ld-" + Date.now(),
            name: box.querySelector("#wl-sl-name").value.trim(),
            phone: box.querySelector("#wl-sl-phone").value.trim(),
            email: "—",
            unit: box.querySelector("#wl-sl-unit").value,
            service: box.querySelector("#wl-sl-srv").value,
            value: Number(box.querySelector("#wl-sl-val").value || 0),
            stage: "novo",
            source: box.querySelector("#wl-sl-src").value,
            notes: box.querySelector("#wl-sl-note").value.trim(),
            updatedAt: todayISO(0)
          });
          saveDb(curr);
          closeSubModal();
          showToast("Lead adicionado ao funil.");
          renderPanelContent();
        });
      }
    );
  }

  function openSubModalPatient() {
    showSubModal(
      `
      <h3>Cadastrar Paciente</h3>
      <form id="wl-sub-pt" class="wl-form-grid">
        <div class="wl-adm-field wl-full">
          <label for="wl-sp-name">Nome completo *</label>
          <input id="wl-sp-name" class="wl-ctrl-input" type="text" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sp-phone">WhatsApp *</label>
          <input id="wl-sp-phone" class="wl-ctrl-input" type="tel" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sp-email">E-mail</label>
          <input id="wl-sp-email" class="wl-ctrl-input" type="email">
        </div>
        <div class="wl-adm-field">
          <label for="wl-sp-doc">CPF / Convênio</label>
          <input id="wl-sp-doc" class="wl-ctrl-input" type="text" placeholder="Ex.: Particular">
        </div>
        <div class="wl-adm-field">
          <label for="wl-sp-unit">Unidade</label>
          <select id="wl-sp-unit" class="wl-ctrl-select">
            ${CLINIC_UNITS.map((u) => `<option value="${u}">${u}</option>`).join("")}
          </select>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sp-alg">Alergias / Observações Médicas</label>
          <input id="wl-sp-alg" class="wl-ctrl-input" type="text" placeholder="Nenhuma alergia conhecida">
        </div>
        <div class="wl-adm-subactions wl-full">
          <button type="button" class="wl-adm-btn-sec" id="wl-sub-cancel">Cancelar</button>
          <button type="submit" class="wl-adm-btn-pri">Salvar Paciente</button>
        </div>
      </form>`,
      (box) => {
        box.querySelector("#wl-sub-cancel").addEventListener("click", closeSubModal);
        box.querySelector("#wl-sub-pt").addEventListener("submit", (e) => {
          e.preventDefault();
          const curr = loadDb();
          const p = {
            id: "pt-" + Date.now(),
            name: box.querySelector("#wl-sp-name").value.trim(),
            phone: box.querySelector("#wl-sp-phone").value.trim(),
            email: box.querySelector("#wl-sp-email").value.trim() || "—",
            document: box.querySelector("#wl-sp-doc").value.trim() || "Particular",
            unit: box.querySelector("#wl-sp-unit").value,
            allergies: box.querySelector("#wl-sp-alg").value.trim() || "Nenhuma",
            lastVisit: todayISO(0),
            teeth: {},
            evolutions: [{ date: todayISO(0), note: "Ficha aberta no painel administrativo." }]
          };
          curr.patients.unshift(p);
          saveDb(curr);
          closeSubModal();
          selectedPatientId = p.id;
          showToast("Paciente cadastrado.");
          renderPanelContent();
        });
      }
    );
  }

  function openSubModalFinance() {
    showSubModal(
      `
      <h3>Novo Orçamento / Lançamento</h3>
      <form id="wl-sub-fin" class="wl-form-grid">
        <div class="wl-adm-field wl-full">
          <label for="wl-sf-pt">Paciente *</label>
          <input id="wl-sf-pt" class="wl-ctrl-input" type="text" required>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sf-proc">Procedimento / Plano *</label>
          <input id="wl-sf-proc" class="wl-ctrl-input" type="text" placeholder="Ex.: Implante unitário Straumann" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sf-val">Valor (R$) *</label>
          <input id="wl-sf-val" class="wl-ctrl-input" type="number" min="1" step="50" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sf-st">Status</label>
          <select id="wl-sf-st" class="wl-ctrl-select">
            <option value="Orçamento">Orçamento</option>
            <option value="Aberto">Em Aberto / Parcelado</option>
            <option value="Pago">Pago</option>
          </select>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sf-unit">Unidade</label>
          <select id="wl-sf-unit" class="wl-ctrl-select">
            ${CLINIC_UNITS.map((u) => `<option value="${u}">${u}</option>`).join("")}
          </select>
        </div>
        <div class="wl-adm-subactions wl-full">
          <button type="button" class="wl-adm-btn-sec" id="wl-sub-cancel">Cancelar</button>
          <button type="submit" class="wl-adm-btn-pri">Registrar</button>
        </div>
      </form>`,
      (box) => {
        box.querySelector("#wl-sub-cancel").addEventListener("click", closeSubModal);
        box.querySelector("#wl-sub-fin").addEventListener("submit", (e) => {
          e.preventDefault();
          const curr = loadDb();
          curr.finances.unshift({
            id: "fn-" + Date.now(),
            patient: box.querySelector("#wl-sf-pt").value.trim(),
            procedure: box.querySelector("#wl-sf-proc").value.trim(),
            amount: Number(box.querySelector("#wl-sf-val").value || 0),
            status: box.querySelector("#wl-sf-st").value,
            unit: box.querySelector("#wl-sf-unit").value,
            date: todayISO(0)
          });
          saveDb(curr);
          closeSubModal();
          showToast("Lançamento registrado.");
          renderPanelContent();
        });
      }
    );
  }

  function openSubModalDoctor() {
    showSubModal(
      `
      <h3>Adicionar Especialista</h3>
      <form id="wl-sub-doc" class="wl-form-grid">
        <div class="wl-adm-field wl-full">
          <label for="wl-sd-name">Nome com título *</label>
          <input id="wl-sd-name" class="wl-ctrl-input" type="text" placeholder="Dr(a). Nome Sobrenome" required>
        </div>
        <div class="wl-adm-field wl-full">
          <label for="wl-sd-role">Especialidade *</label>
          <input id="wl-sd-role" class="wl-ctrl-input" type="text" placeholder="Ex.: Implantodontia" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sd-cro">Registro CRO *</label>
          <input id="wl-sd-cro" class="wl-ctrl-input" type="text" placeholder="CRO-SP 00000" required>
        </div>
        <div class="wl-adm-field">
          <label for="wl-sd-unit">Unidade</label>
          <select id="wl-sd-unit" class="wl-ctrl-select">
            ${CLINIC_UNITS.map((u) => `<option value="${u}">${u}</option>`).join("")}
          </select>
        </div>
        <div class="wl-adm-subactions wl-full">
          <button type="button" class="wl-adm-btn-sec" id="wl-sub-cancel">Cancelar</button>
          <button type="submit" class="wl-adm-btn-pri">Salvar Especialista</button>
        </div>
      </form>`,
      (box) => {
        box.querySelector("#wl-sub-cancel").addEventListener("click", closeSubModal);
        box.querySelector("#wl-sub-doc").addEventListener("submit", (e) => {
          e.preventDefault();
          const curr = loadDb();
          curr.team.push({
            id: "tm-" + Date.now(),
            name: box.querySelector("#wl-sd-name").value.trim(),
            role: box.querySelector("#wl-sd-role").value.trim(),
            cro: box.querySelector("#wl-sd-cro").value.trim(),
            unit: box.querySelector("#wl-sd-unit").value,
            status: "Disponível"
          });
          saveDb(curr);
          closeSubModal();
          showToast("Especialista adicionado.");
          renderPanelContent();
        });
      }
    );
  }

  function init() {
    ensureAdminTriggers();
    startNavWatcher();
    window.addEventListener("unload", cancelAnimations);
  }

  window.__clinicAdmin = {
    open: requestAdminAccess,
    close: closePanel,
    onSessionChange,
    saveBooking,
    saveContactLead,
    getDb: loadDb,
    refreshTriggers: ensureAdminTriggers
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
