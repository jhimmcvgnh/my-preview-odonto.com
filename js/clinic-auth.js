(() => {
  const ACCOUNTS_KEY = "dc_whitelabel_accounts_v1";
  const LAST_EMAIL_KEY = "dc_whitelabel_last_email_v1";

  let activeSession = null; // Sempre nulo ao carregar a página: exige passar pelo login antes de entrar
  let gateEl = null;
  let observer = null;
  let applyingBrand = false;

  // Hash SHA-256 puro em JS para funcionar em HTTP local (ex: celular via IP na rede) e HTTPS
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = "";
    const words = [];
    const asciiBitLength = ascii.length * 8;
    let hash = (sha256.h = sha256.h || []);
    const k = (sha256.k = sha256.k || []);
    let primeCounter = k.length;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += "\x80";
    while ((ascii.length % 64) - 56) ascii += "\x00";
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      if (j >> 8) return encodeURIComponent(ascii);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      hash = hash.slice(0, 8);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = hash[0];
        const e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? 0 : "") + b.toString(16);
      }
    }
    return result;
  }

  function hashPassword(saltOrEmail, password) {
    const raw = "dcwl::" + String(saltOrEmail || "").trim().toLowerCase() + "::" + String(password || "");
    return sha256(unescape(encodeURIComponent(raw)));
  }

  function createAccountId(email) {
    return "acc_" + sha256(String(email || "").trim().toLowerCase() + "::" + Date.now() + "::" + Math.random()).slice(0, 16);
  }

  function normalizeAccount(acc) {
    if (!acc || typeof acc !== "object") return null;
    const email = String(acc.email || "").trim().toLowerCase();
    const id = acc.id || "acc_leg_" + sha256("legacy::" + email).slice(0, 14);
    const passwordSalt = acc.passwordSalt || email;
    const contactEmail = acc.contactEmail || email;
    return {
      ...acc,
      id,
      email,
      passwordSalt,
      contactEmail
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function readAccounts() {
    try {
      const raw = window.localStorage.getItem(ACCOUNTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(normalizeAccount).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  function writeAccounts(list) {
    try {
      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
    } catch {
      // Fallback silencioso se storage estiver indisponível
    }
  }

  function readLastEmail() {
    try {
      return window.localStorage.getItem(LAST_EMAIL_KEY) || "";
    } catch {
      return "";
    }
  }

  function writeLastEmail(email) {
    try {
      window.localStorage.setItem(LAST_EMAIL_KEY, email);
    } catch {}
  }

  function isValidEmail(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(String(val || "").trim());
  }

  function getAccountId() {
    return activeSession ? activeSession.accountId : null;
  }

  function getLoginEmail() {
    return activeSession ? activeSession.email : "";
  }

  function getBrandName() {
    return (activeSession && activeSession.clinicName) || "clínica dental";
  }

  function getBrandEmail() {
    return (activeSession && (activeSession.contactEmail || activeSession.email)) || "contato@clinicadental.com.br";
  }

  function verifyActivePassword(password) {
    if (!activeSession) {
      return { ok: false, message: "Sessão expirada. Faça login novamente." };
    }
    const pwd = String(password || "");
    if (!pwd) {
      return { ok: false, message: "Digite sua senha para acessar o Painel Admin." };
    }
    const list = readAccounts();
    const found = list.find(
      (a) => (activeSession.accountId && a.id === activeSession.accountId) || a.email === activeSession.email
    );
    if (!found) {
      return { ok: false, message: "Conta ativa não encontrada. Entre novamente." };
    }
    const salt = found.passwordSalt || found.email;
    const ok = found.passwordHash === hashPassword(salt, pwd);
    if (!ok) {
      return { ok: false, message: "Senha incorreta. Informe a mesma senha usada ao criar seu login." };
    }
    return { ok: true };
  }

  function setTextIfDiff(el, value) {
    if (el && el.textContent !== value) {
      el.textContent = value;
    }
  }

  function getReactRoot() {
    try {
      const key = Object.keys(document).find((k) => k.startsWith("__reactContainer$"));
      return key ? document[key] : null;
    } catch {
      return null;
    }
  }

  function isReactCommitted() {
    const root = getReactRoot();
    if (!root) return false;
    return !(root.memoizedState && root.memoizedState.isDehydrated);
  }

  let brandWaitTimer = null;
  let brandWaitTries = 0;
  let hydrationConfirmed = false;

  function flushPendingHydration() {
    if (hydrationConfirmed || isReactCommitted()) {
      hydrationConfirmed = true;
      return true;
    }
    const root = getReactRoot();
    if (root && root.memoizedState && root.memoizedState.isDehydrated) {
      try {
        const safeTarget = (gateEl && (gateEl.querySelector(".wl-topbrand") || gateEl)) || null;
        if (safeTarget && typeof window.MouseEvent === "function") {
          safeTarget.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        }
      } catch {}
    }
    if (isReactCommitted()) {
      hydrationConfirmed = true;
      return true;
    }
    return false;
  }

  function scheduleBrandingWhenReady() {
    if (!activeSession) return;
    if (brandWaitTimer) {
      clearTimeout(brandWaitTimer);
      brandWaitTimer = null;
    }
    if (flushPendingHydration() || brandWaitTries >= 50) {
      hydrationConfirmed = true;
      brandWaitTries = 0;
      applyWhiteLabelBranding();
      return;
    }
    brandWaitTries += 1;
    brandWaitTimer = setTimeout(() => {
      brandWaitTimer = null;
      scheduleBrandingWhenReady();
    }, 60);
  }

  function ensureLogoutMenuAction() {
    // Menu e ações gerenciados diretamente pelo Navbar React para 0 conflitos de hidratação
  }

  function applyWhiteLabelBranding() {
    if (
      !activeSession ||
      applyingBrand ||
      typeof document === "undefined" ||
      !document ||
      !document.body ||
      typeof document.querySelector !== "function"
    ) {
      return;
    }
    if (!hydrationConfirmed && !isReactCommitted()) {
      scheduleBrandingWhenReady();
      return;
    }
    hydrationConfirmed = true;
    applyingBrand = true;
    try {
      const brand = getBrandName();
      const brandUpper = brand.toUpperCase();
      const email = getBrandEmail();

      setTextIfDiff(document.querySelector(".Navbar-module__fGkAxq__logoText"), brand);
      setTextIfDiff(document.querySelector(".Navbar-module__fGkAxq__footerText"), brand);
      setTextIfDiff(document.querySelector(".Navbar-module__fGkAxq__email"), email);

      const bigBrand = document.querySelector(".Contact-module__uaH2_G__brandName");
      if (bigBrand) {
        setTextIfDiff(bigBrand, brandUpper);
        const len = brandUpper.length;
        if (len > 15) {
          bigBrand.style.fontSize = Math.max(2.6, Math.min(9.2, 138 / len)) + "vw";
        } else {
          bigBrand.style.fontSize = "";
        }
      }

      setTextIfDiff(document.querySelector(".Contact-module__uaH2_G__email span"), email);
      setTextIfDiff(
        document.querySelector(".Contact-module__uaH2_G__copyright"),
        `2026 ${brand}. Todos os direitos reservados`
      );

      const fullTitle = `${brand} — Implantes e Odontologia Especializada`;
      document.title = fullTitle;
      document.querySelectorAll("head title").forEach((t) => setTextIfDiff(t, fullTitle));
      ensureLogoutMenuAction();
    } finally {
      applyingBrand = false;
    }
  }

  function startBrandObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(() => {
      if (activeSession && !applyingBrand && typeof document !== "undefined" && document.body) {
        applyWhiteLabelBranding();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("unload", () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    });
  }

  function unlockSite() {
    flushPendingHydration();
    document.documentElement.classList.remove("wl-locked");
    document.body.classList.remove("wl-locked");
    if (gateEl) {
      const closingGate = gateEl;
      closingGate.classList.add("wl-gate-closing");
      setTimeout(() => {
        if (!activeSession) return;
        if (closingGate.parentNode) closingGate.parentNode.removeChild(closingGate);
        if (gateEl === closingGate) gateEl = null;
      }, 260);
    }
    brandWaitTries = 0;
    scheduleBrandingWhenReady();
    startBrandObserver();
    if (window.__clinicAdmin && typeof window.__clinicAdmin.onSessionChange === "function") {
      window.__clinicAdmin.onSessionChange();
    } else if (window.__clinicAdmin && typeof window.__clinicAdmin.refreshTriggers === "function") {
      window.__clinicAdmin.refreshTriggers();
    }
    if (window.__focusFrame && typeof window.__focusFrame.resetTimer === "function") {
      window.__focusFrame.resetTimer();
    }
    window.dispatchEvent(new Event("resize"));
    if (window.__clinicApp && typeof window.__clinicApp.revealSection === "function") {
      document.querySelectorAll("section").forEach((s) => {
        const r = s.getBoundingClientRect();
        if (r.top < (window.innerHeight || 800)) window.__clinicApp.revealSection(s);
      });
    }
  }

  function renderAuthGate() {
    if (gateEl && gateEl.isConnected) return gateEl;

    const accounts = readAccounts();
    const initialMode = accounts.length > 0 ? "login" : "register";
    const lastEmail = readLastEmail();

    const gate = document.createElement("div");
    gate.id = "wl-auth-gate";
    gate.setAttribute("role", "dialog");
    gate.setAttribute("aria-modal", "true");
    gate.setAttribute("aria-label", "Acesso à clínica");

    gate.innerHTML = `
      <div class="wl-shell">
        <header class="wl-topbar">
          <div class="wl-topbrand">
            <img src="images/logo-outline.png" alt="Logo" width="38" height="38" class="wl-topbrand-icon">
            <span class="wl-topbrand-name" id="wl-preview-name">clínica dental</span>
          </div>
          <span class="wl-topmeta">acesso exclusivo</span>
        </header>

        <main class="wl-main">
          <section class="wl-intro">
            <p class="wl-eyebrow">White Label · Portal Odontológico</p>
            <h1 class="wl-headline">
              <span class="wl-hl-light">sua clínica,</span>
              <span class="wl-hl-row"><span class="wl-hl-strong">identidade</span> <span class="wl-hl-muted">própria</span></span>
            </h1>
            <p class="wl-copy">Entre com seu Gmail e senha para acessar o site da sua clínica ou crie um acesso personalizado em segundos.</p>

            <div class="wl-live-chip" aria-live="polite">
              <span class="wl-chip-label">Exibição no topo do site</span>
              <div class="wl-chip-preview">
                <img src="images/logo-outline.png" alt="" width="24" height="24">
                <span id="wl-chip-brand">clínica dental</span>
              </div>
            </div>
          </section>

          <section class="wl-card" aria-label="Formulário de autenticação">
            <div class="wl-tabs" role="tablist">
              <button type="button" class="wl-tab" data-mode="login" role="tab">Entrar</button>
              <button type="button" class="wl-tab" data-mode="register" role="tab">Criar conta</button>
            </div>

            <form id="wl-login-form" class="wl-form" novalidate>
              <div class="wl-field">
                <label for="wl-login-email">Gmail</label>
                <input id="wl-login-email" class="wl-input" type="email" inputmode="email" autocomplete="email" placeholder="seunome@gmail.com" value="${escapeHtml(lastEmail)}" required>
              </div>
              <div class="wl-field">
                <label for="wl-login-password">Senha</label>
                <div class="wl-pass-wrap">
                  <input id="wl-login-password" class="wl-input" type="password" autocomplete="current-password" placeholder="Digite sua senha" required>
                  <button type="button" class="wl-pass-toggle" data-target="wl-login-password">Mostrar</button>
                </div>
              </div>
              <div id="wl-login-feedback" class="wl-feedback" aria-live="polite"></div>
              <button type="submit" class="wl-submit">Entrar na clínica</button>
            </form>

            <form id="wl-register-form" class="wl-form" novalidate>
              <div class="wl-field">
                <label for="wl-reg-clinic">Nome da clínica</label>
                <input id="wl-reg-clinic" class="wl-input" type="text" autocomplete="organization" maxlength="44" placeholder="Ex.: clinica dentosp" required>
              </div>
              <div class="wl-field">
                <label for="wl-reg-email">Gmail</label>
                <input id="wl-reg-email" class="wl-input" type="email" inputmode="email" autocomplete="email" placeholder="seunome@gmail.com" required>
              </div>
              <div class="wl-field">
                <label for="wl-reg-password">Senha</label>
                <div class="wl-pass-wrap">
                  <input id="wl-reg-password" class="wl-input" type="password" autocomplete="new-password" placeholder="Mínimo 4 caracteres" required>
                  <button type="button" class="wl-pass-toggle" data-target="wl-reg-password">Mostrar</button>
                </div>
              </div>
              <div id="wl-register-feedback" class="wl-feedback" aria-live="polite"></div>
              <button type="submit" class="wl-submit">Criar conta e entrar</button>
            </form>

            <div id="wl-saved-accounts" class="wl-saved"></div>
          </section>
        </main>
      </div>
    `;

    // Monta no documentElement para isolar 100% da árvore hidratada pelo React no <body>
    (document.documentElement || document.body).appendChild(gate);
    gateEl = gate;

    const loginForm = gate.querySelector("#wl-login-form");
    const registerForm = gate.querySelector("#wl-register-form");
    const tabs = gate.querySelectorAll(".wl-tab");
    const previewTop = gate.querySelector("#wl-preview-name");
    const previewChip = gate.querySelector("#wl-chip-brand");
    const loginEmailInput = gate.querySelector("#wl-login-email");
    const loginPassInput = gate.querySelector("#wl-login-password");
    const regClinicInput = gate.querySelector("#wl-reg-clinic");
    const regEmailInput = gate.querySelector("#wl-reg-email");
    const regPassInput = gate.querySelector("#wl-reg-password");
    const loginFeedback = gate.querySelector("#wl-login-feedback");
    const regFeedback = gate.querySelector("#wl-register-feedback");
    const savedBox = gate.querySelector("#wl-saved-accounts");

    let currentMode = initialMode;

    function updatePreview(text) {
      const clean = (text || "").trim() || "clínica dental";
      previewTop.textContent = clean;
      previewChip.textContent = clean;
    }

    function showFeedback(box, message, isError = true) {
      box.className = "wl-feedback " + (isError ? "wl-err" : "wl-ok");
      box.innerHTML = message;
    }

    function clearFeedback(box) {
      box.className = "wl-feedback";
      box.innerHTML = "";
    }

    function setMode(mode) {
      currentMode = mode;
      tabs.forEach((btn) => btn.classList.toggle("wl-active", btn.getAttribute("data-mode") === mode));
      loginForm.style.display = mode === "login" ? "flex" : "none";
      registerForm.style.display = mode === "register" ? "flex" : "none";
      clearFeedback(loginFeedback);
      clearFeedback(regFeedback);

      if (mode === "register") {
        updatePreview(regClinicInput.value);
      } else {
        const match = readAccounts().find((a) => a.email === loginEmailInput.value.trim().toLowerCase());
        updatePreview(match ? match.clinicName : "");
      }
    }

    function renderSavedAccounts() {
      const list = readAccounts();
      if (!list.length) {
        savedBox.innerHTML = "";
        savedBox.style.display = "none";
        return;
      }
      savedBox.style.display = "block";
      savedBox.innerHTML = `
        <p class="wl-saved-title">Clínicas cadastradas neste navegador (clique para preencher o Gmail):</p>
        <div class="wl-saved-list">
          ${list
            .map(
              (acc) =>
                `<button type="button" class="wl-saved-pill" data-email="${escapeHtml(acc.email)}"><strong>${escapeHtml(acc.clinicName)}</strong><span>${escapeHtml(acc.email)}</span></button>`
            )
            .join("")}
        </div>
      `;
      savedBox.querySelectorAll(".wl-saved-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
          const email = btn.getAttribute("data-email") || "";
          setMode("login");
          loginEmailInput.value = email;
          const acc = readAccounts().find((a) => a.email === email);
          updatePreview(acc ? acc.clinicName : "");
          loginPassInput.focus();
        });
      });
    }

    tabs.forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.getAttribute("data-mode")));
    });

    gate.querySelectorAll(".wl-pass-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = gate.querySelector("#" + btn.getAttribute("data-target"));
        if (!input) return;
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.textContent = show ? "Ocultar" : "Mostrar";
      });
    });

    regClinicInput.addEventListener("input", () => {
      if (currentMode === "register") updatePreview(regClinicInput.value);
    });

    loginEmailInput.addEventListener("input", () => {
      if (currentMode === "login") {
        const match = readAccounts().find((a) => a.email === loginEmailInput.value.trim().toLowerCase());
        updatePreview(match ? match.clinicName : "");
      }
    });

    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      clearFeedback(loginFeedback);

      const email = loginEmailInput.value.trim().toLowerCase();
      const password = loginPassInput.value;

      if (!isValidEmail(email)) {
        showFeedback(loginFeedback, "Informe um Gmail válido para continuar.");
        loginEmailInput.focus();
        return;
      }
      if (!password) {
        showFeedback(loginFeedback, "Digite sua senha de acesso.");
        loginPassInput.focus();
        return;
      }

      const list = readAccounts();
      const found = list.find((a) => a.email === email);
      if (!found) {
        showFeedback(
          loginFeedback,
          `Conta não encontrada para <strong>${escapeHtml(email)}</strong>. <button type="button" class="wl-inline-link" id="wl-go-reg">Criar conta agora</button>`
        );
        const link = loginFeedback.querySelector("#wl-go-reg");
        if (link) {
          link.addEventListener("click", () => {
            regEmailInput.value = email;
            setMode("register");
            regClinicInput.focus();
          });
        }
        return;
      }

      const attemptHash = hashPassword(found.passwordSalt || email, password);
      if (found.passwordHash !== attemptHash) {
        showFeedback(loginFeedback, "Senha incorreta para este Gmail. Tente novamente.");
        loginPassInput.focus();
        return;
      }

      if (!list.some((a) => !a.id) || !found.id) {
        writeAccounts(list);
      }
      writeLastEmail(email);
      activeSession = {
        accountId: found.id,
        email: found.email,
        contactEmail: found.contactEmail || found.email,
        clinicName: found.clinicName
      };
      unlockSite();
    });

    registerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      clearFeedback(regFeedback);

      const clinicName = regClinicInput.value.replace(/\s+/g, " ").trim();
      const email = regEmailInput.value.trim().toLowerCase();
      const password = regPassInput.value;

      if (clinicName.length < 2) {
        showFeedback(regFeedback, "Informe o nome da sua clínica (ex.: clinica dentosp).");
        regClinicInput.focus();
        return;
      }
      if (!isValidEmail(email)) {
        showFeedback(regFeedback, "Informe um endereço Gmail válido.");
        regEmailInput.focus();
        return;
      }
      if (password.length < 4) {
        showFeedback(regFeedback, "A senha precisa ter pelo menos 4 caracteres.");
        regPassInput.focus();
        return;
      }

      const list = readAccounts();
      const existing = list.find((a) => a.email === email);
      if (existing) {
        showFeedback(
          regFeedback,
          `Este Gmail já está cadastrado (${escapeHtml(existing.clinicName)}). <button type="button" class="wl-inline-link" id="wl-go-login">Ir para Entrar</button>`
        );
        const link = regFeedback.querySelector("#wl-go-login");
        if (link) {
          link.addEventListener("click", () => {
            loginEmailInput.value = email;
            setMode("login");
            loginPassInput.focus();
          });
        }
        return;
      }

      const newAcc = {
        id: createAccountId(email),
        email,
        contactEmail: email,
        passwordSalt: email,
        clinicName,
        passwordHash: hashPassword(email, password),
        createdAt: new Date().toISOString()
      };
      list.push(newAcc);
      writeAccounts(list);
      writeLastEmail(email);

      activeSession = {
        accountId: newAcc.id,
        email: newAcc.email,
        contactEmail: newAcc.contactEmail,
        clinicName: newAcc.clinicName
      };
      unlockSite();
    });

    setMode(initialMode);
    renderSavedAccounts();

    if (lastEmail && initialMode === "login") {
      const match = accounts.find((a) => a.email === lastEmail);
      if (match) updatePreview(match.clinicName);
    }

    return gate;
  }

  function updateBrandSettings({ clinicName, email }) {
    if (!activeSession) return false;
    const cleanName = String(clinicName || "").replace(/\s+/g, " ").trim();
    const cleanContactEmail = String(email || "").trim().toLowerCase();
    const list = readAccounts();
    const idx = list.findIndex(
      (a) => (activeSession.accountId && a.id === activeSession.accountId) || a.email === activeSession.email
    );
    const nextContactEmail = isValidEmail(cleanContactEmail)
      ? cleanContactEmail
      : (activeSession.contactEmail || activeSession.email);
    const nextName = cleanName.length >= 2 ? cleanName : activeSession.clinicName;

    if (idx >= 0) {
      list[idx].clinicName = nextName;
      list[idx].contactEmail = nextContactEmail;
      writeAccounts(list);
    }
    activeSession.clinicName = nextName;
    activeSession.contactEmail = nextContactEmail;
    applyWhiteLabelBranding();
    return true;
  }

  function logout() {
    activeSession = null;
    hydrationConfirmed = false;
    if (brandWaitTimer) {
      clearTimeout(brandWaitTimer);
      brandWaitTimer = null;
    }
    if (window.__clinicAdmin && typeof window.__clinicAdmin.onSessionChange === "function") {
      window.__clinicAdmin.onSessionChange();
    } else if (window.__clinicAdmin && typeof window.__clinicAdmin.close === "function") {
      window.__clinicAdmin.close();
    }
    if (window.__clinicApp && typeof window.__clinicApp.closeModal === "function") {
      window.__clinicApp.closeModal();
    }
    document.querySelectorAll(".dc-form-feedback").forEach((el) => el.remove());
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (gateEl && gateEl.parentNode) {
      gateEl.classList.remove("wl-gate-closing");
    }
    document.documentElement.classList.add("wl-locked");
    renderAuthGate();
  }

  function initGate() {
    document.documentElement.classList.add("wl-locked");
    renderAuthGate();
  }

  window.__clinicWhiteLabel = {
    getAccountId,
    getLoginEmail,
    getBrandName,
    getBrandEmail,
    verifyActivePassword,
    isAuthenticated: () => Boolean(activeSession),
    updateBrandSettings,
    logout,
    apply: applyWhiteLabelBranding
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGate);
  } else {
    initGate();
  }
})();
