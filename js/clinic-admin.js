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
      { id: "dashboard", label: "Dashboard" },
      { id: "agenda", label: "Consultas" },
      { id: "crm", label: "CRM · Funil" },
      { id: "pacientes", label: "Pacientes & Odontograma" },
      { id: "financeiro", label: "Financeiro" },
      { id: "equipe", label: "Equipe & White Label" }
    ];

    panelEl.innerHTML = `
      <div class="wl-adm-layout">
        <aside class="wl-adm-sidebar">
          <div class="wl-adm-brand">
            <img src="images/logo-outline.png" alt="Logo" width="34" height="34">
            <div class="wl-adm-brand-txt">
              <strong id="wl-adm-brand-name">${esc(brand.name)}</strong>
              <span>Gestão & CRM</span>
            </div>
          </div>

          <nav class="wl-adm-nav" aria-label="Navegação do Painel">
            ${tabs
              .map(
                (t) =>
                  `<button type="button" class="wl-adm-nav-btn ${activeTab === t.id ? "wl-active" : ""}" data-tab="${t.id}">${t.label}</button>`
              )
              .join("")}
          </nav>

          <div class="wl-adm-side-foot">
            <div class="wl-adm-user-info">
              <span>Conectado como</span>
              <strong id="wl-adm-brand-email">${esc(brand.email)}</strong>
            </div>
            <div class="wl-adm-side-actions">
              <button type="button" class="wl-adm-btn-sec" id="wl-adm-back-site">Ver Site</button>
              <button type="button" class="wl-adm-btn-ghost" id="wl-adm-logout">Sair</button>
            </div>
          </div>
        </aside>

        <div class="wl-adm-workspace">
          <header class="wl-adm-topbar">
            <div class="wl-adm-topbar-left">
              <strong id="wl-adm-view-title">Dashboard</strong>
              <span class="wl-adm-topbar-brand">${esc(brand.name)}</span>
            </div>
            <div class="wl-adm-topbar-actions">
              <button type="button" class="wl-adm-btn-pri" id="wl-adm-quick-appt">+ Nova Consulta</button>
              <button type="button" class="wl-adm-btn-sec wl-mob-only" id="wl-adm-mob-site">Site</button>
              <button type="button" class="wl-adm-close" id="wl-adm-close" aria-label="Fechar painel">×</button>
            </div>
          </header>

          <div class="wl-adm-mob-tabs" role="tablist">
            ${tabs
              .map(
                (t) =>
                  `<button type="button" class="wl-adm-mob-tab ${activeTab === t.id ? "wl-active" : ""}" data-tab="${t.id}">${t.label}</button>`
              )
              .join("")}
          </div>

          <div id="wl-adm-body" class="wl-adm-body"></div>
        </div>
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

    panelEl.querySelector("#wl-adm-close").addEventListener("click", closePanel);
    panelEl.querySelector("#wl-adm-back-site").addEventListener("click", closePanel);
    panelEl.querySelector("#wl-adm-mob-site").addEventListener("click", closePanel);
    panelEl.querySelector("#wl-adm-logout").addEventListener("click", () => {
      closePanel();
      if (window.__clinicWhiteLabel && window.__clinicWhiteLabel.logout) {
        window.__clinicWhiteLabel.logout();
      }
    });
    panelEl.querySelector("#wl-adm-quick-appt").addEventListener("click", () => openSubModalAppt());

    renderPanelContent();
  }

  function renderPanelContent() {
    if (!panelEl) return;
    const brand = getBrandInfo();
    const titleMap = {
      dashboard: "Visão Geral da Clínica",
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
    if (tb) tb.textContent = brand.name;
    const be = panelEl.querySelector("#wl-adm-brand-email");
    if (be) be.textContent = brand.email;

    panelEl.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.classList.toggle("wl-active", btn.getAttribute("data-tab") === activeTab);
    });

    const body = panelEl.querySelector("#wl-adm-body");
    if (!body) return;

    const db = loadDb();
    if (activeTab === "dashboard") renderDashboard(body, db);
    else if (activeTab === "agenda") renderAgenda(body, db);
    else if (activeTab === "crm") renderCRM(body, db);
    else if (activeTab === "pacientes") renderPatients(body, db);
    else if (activeTab === "financeiro") renderFinances(body, db);
    else if (activeTab === "equipe") renderTeamAndSettings(body, db);
  }

  function renderDashboard(body, db) {
    const activeAppts = db.appointments.filter((a) => a.status !== "Cancelada");
    const siteAppts = db.appointments.filter((a) => String(a.source || "").includes("Site"));
    const openLeads = db.leads.filter((l) => l.stage !== "concluido");
    const paidSum = db.finances.filter((f) => f.status === "Pago").reduce((s, f) => s + Number(f.amount || 0), 0);
    const pipelineSum = db.leads.filter((l) => l.stage !== "concluido").reduce((s, l) => s + Number(l.value || 0), 0);

    // Distribuição por unidade
    const unitCounts = CLINIC_UNITS.map((u) => {
      const city = u.split(",")[0];
      const count = db.appointments.filter((a) => String(a.clinic).includes(city) && a.status !== "Cancelada").length;
      return { unit: u, count };
    });
    const maxUnitCount = Math.max(1, ...unitCounts.map((x) => x.count));

    // Distribuição por etapa do CRM
    const stageCounts = CRM_STAGES.map((st) => ({
      label: st.label,
      count: db.leads.filter((l) => l.stage === st.id).length
    }));
    const maxStageCount = Math.max(1, ...stageCounts.map((x) => x.count));

    body.innerHTML = `
      <div class="wl-kpi-grid">
        <div class="wl-kpi-card">
          <span class="wl-kpi-lbl">Consultas Ativas</span>
          <strong class="wl-kpi-val">${activeAppts.length}</strong>
          <span class="wl-kpi-sub">${siteAppts.length} recebida(s) pelo site</span>
        </div>
        <div class="wl-kpi-card">
          <span class="wl-kpi-lbl">Leads no Funil CRM</span>
          <strong class="wl-kpi-val">${openLeads.length}</strong>
          <span class="wl-kpi-sub">Potencial: ${formatMoney(pipelineSum)}</span>
        </div>
        <div class="wl-kpi-card">
          <span class="wl-kpi-lbl">Pacientes Cadastrados</span>
          <strong class="wl-kpi-val">${db.patients.length}</strong>
          <span class="wl-kpi-sub">Com prontuário e odontograma</span>
        </div>
        <div class="wl-kpi-card">
          <span class="wl-kpi-lbl">Receita Confirmada</span>
          <strong class="wl-kpi-val">${formatMoney(paidSum)}</strong>
          <span class="wl-kpi-sub">${db.finances.filter((f) => f.status === "Aberto").length} parcela(s) em aberto</span>
        </div>
      </div>

      <div class="wl-dash-grid">
        <section class="wl-panel-box">
          <div class="wl-box-head">
            <h3>Agendamentos Recentes & Recebidos do Site</h3>
            <button type="button" class="wl-link-btn" data-jump="agenda">Ver agenda completa</button>
          </div>
          <div class="wl-list-rows">
            ${
              db.appointments.slice(0, 6).length === 0
                ? `<p class="wl-empty">Nenhuma consulta registrada ainda.</p>`
                : db.appointments
                    .slice(0, 6)
                    .map(
                      (a) => `
                  <div class="wl-row-item">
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

        <section class="wl-panel-box">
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
                <span class="wl-bar-lbl">${esc(st.label)}</span>
                <div class="wl-bar-track"><div class="wl-bar-fill" style="width:${Math.round((st.count / maxStageCount) * 100)}%"></div></div>
                <strong class="wl-bar-num">${st.count}</strong>
              </div>`
              )
              .join("")}
          </div>

          <div class="wl-bars-block" style="margin-top:1.1rem;">
            <p class="wl-bars-title">Consultas por Unidade</p>
            ${unitCounts
              .map(
                (u) => `
              <div class="wl-bar-row">
                <span class="wl-bar-lbl">${esc(u.unit)}</span>
                <div class="wl-bar-track"><div class="wl-bar-fill wl-bar-fill-soft" style="width:${Math.round((u.count / maxUnitCount) * 100)}%"></div></div>
                <strong class="wl-bar-num">${u.count}</strong>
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
            ? `<p class="wl-empty">Nenhuma consulta encontrada para os filtros selecionados.</p>`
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
                        <td>
                          <strong>${esc(a.code || "—")}</strong>
                          <div class="wl-sub-txt">${esc(a.source || "Site")}</div>
                        </td>
                        <td>
                          <strong>${esc(a.name)}</strong>
                          <div class="wl-sub-txt">${esc(a.phone)}${a.email && a.email !== "—" ? " · " + esc(a.email) : ""}</div>
                          ${a.notes ? `<div class="wl-note-txt">${esc(a.notes)}</div>` : ""}
                        </td>
                        <td>
                          <strong>${esc(a.service)}</strong>
                          <div class="wl-sub-txt">${esc(a.doctor || "Especialista")}</div>
                        </td>
                        <td>
                          <strong>${formatDateBR(a.date)}</strong>
                          <div class="wl-sub-txt">${esc(a.slot)}</div>
                          <div class="wl-sub-txt">${esc(extractUnitShort(a.clinic))}</div>
                        </td>
                        <td>
                          <select class="wl-inline-select" data-appt-status="${a.id}">
                            ${STATUS_APPT.map((s) => `<option value="${s}" ${a.status === s ? "selected" : ""}>${s}</option>`).join("")}
                          </select>
                        </td>
                        <td>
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
          ? `<div class="wl-kanban">
              ${CRM_STAGES.map((stage) => {
                const items = list.filter((l) => l.stage === stage.id);
                const sum = items.reduce((s, x) => s + Number(x.value || 0), 0);
                return `
                  <div class="wl-kb-col">
                    <div class="wl-kb-head">
                      <div>
                        <strong>${esc(stage.label)}</strong>
                        <span>${formatMoney(sum)}</span>
                      </div>
                      <span class="wl-kb-count">${items.length}</span>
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
              <div class="wl-table-wrap">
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
                        <td><strong>${esc(l.name)}</strong><div class="wl-sub-txt">${esc(l.phone)} · ${esc(l.source)}</div></td>
                        <td>${esc(l.service)}</td>
                        <td>${esc(l.unit)}</td>
                        <td><strong>${formatMoney(l.value)}</strong></td>
                        <td>
                          <select class="wl-inline-select" data-lead-stage="${l.id}">
                            ${CRM_STAGES.map((st) => `<option value="${st.id}" ${l.stage === st.id ? "selected" : ""}>${st.label}</option>`).join("")}
                          </select>
                        </td>
                        <td>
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
              </div>
            </div>`
      }
    `;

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
            ? `<p class="wl-empty">Nenhum paciente encontrado.</p>`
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
        <div class="wl-kpi-card">
          <span class="wl-kpi-lbl">Recebido</span>
          <strong class="wl-kpi-val">${formatMoney(paid)}</strong>
        </div>
        <div class="wl-kpi-card">
          <span class="wl-kpi-lbl">Em Aberto / Parcelado</span>
          <strong class="wl-kpi-val">${formatMoney(open)}</strong>
        </div>
        <div class="wl-kpi-card">
          <span class="wl-kpi-lbl">Orçamentos Enviados</span>
          <strong class="wl-kpi-val">${formatMoney(quote)}</strong>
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
            ? `<p class="wl-empty">Nenhum lançamento financeiro nesta conta ainda.</p>`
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
                        <td><strong>${esc(f.patient)}</strong></td>
                        <td>${esc(f.procedure)}</td>
                        <td>${esc(f.unit)}</td>
                        <td>${formatDateBR(f.date)}</td>
                        <td><strong>${formatMoney(f.amount)}</strong></td>
                        <td>
                          <select class="wl-inline-select" data-fin-status="${f.id}">
                            ${["Pago", "Aberto", "Orçamento"].map((s) => `<option value="${s}" ${f.status === s ? "selected" : ""}>${s}</option>`).join("")}
                          </select>
                        </td>
                        <td>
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
  }

  function showSubModal(html, onBind) {
    if (!panelEl) return;
    const box = panelEl.querySelector("#wl-adm-submodal");
    if (!box) return;
    box.style.display = "flex";
    box.innerHTML = `<div class="wl-adm-subcard"><button type="button" class="wl-adm-close" id="wl-sub-close" aria-label="Fechar">×</button>${html}</div>`;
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
