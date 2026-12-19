(() => {
  const INTERVAL_MS = 60000; // Aparece somente após 60s e repete a cada 60s

  let overlayEl = null;
  let fabEl = null;
  let timerId = null;
  let startedAt = Date.now();
  let viewMode = "promo"; // "promo" | "quiz" | "reward"
  let quizStep = 0;

  const quizAnswers = {
    goal: "",
    focus: "",
    feature: "",
    name: "",
    whatsapp: ""
  };

  const QUIZ_STEPS = [
    {
      key: "goal",
      kicker: "Etapa 1 de 4 · Objetivo",
      question: "O que você mais deseja evoluir no seu projeto?",
      options: [
        "Design totalmente novo e exclusivo",
        "Mais agendamentos e conversão no WhatsApp",
        "Identidade visual + Painel CRM completo",
        "Experiência mobile ultrarrápida e sob medida"
      ]
    },
    {
      key: "focus",
      kicker: "Etapa 2 de 4 · Segmento",
      question: "Qual é o carro-chefe da sua clínica hoje?",
      options: [
        "Implantes & Reabilitação Oral",
        "Lentes de Contato & Estética Dental",
        "Ortodontia Digital & Alinhadores",
        "Clínica Multiespecialidades / Rede"
      ]
    },
    {
      key: "feature",
      kicker: "Etapa 3 de 4 · Diferencial",
      question: "Qual recurso extra não pode faltar?",
      options: [
        "Quiz interativo para captar pacientes",
        "Integração direta com WhatsApp e CRM",
        "Visualização 3D e prova social premium",
        "Tudo isso unificado em um só projeto"
      ]
    }
  ];

  window.__focusFrameConfig = window.__focusFrameConfig || {
    intervalMs: INTERVAL_MS,
    quizUrl: "" // Opcional: se definir uma URL externa, abre em nova aba
  };

  function isBlockedByGateOrAdmin() {
    const html = document.documentElement;
    return (
      html.classList.contains("wl-locked") ||
      html.classList.contains("wl-admin-open") ||
      Boolean(document.getElementById("wl-admin-pass-modal"))
    );
  }

  function scheduleNextPopup() {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    const waitMs = Number(window.__focusFrameConfig.intervalMs) || INTERVAL_MS;
    timerId = setTimeout(() => {
      if (isBlockedByGateOrAdmin() || (overlayEl && overlayEl.isConnected)) {
        // Reagenda mais 60s se estiver na tela de login, painel admin ou já aberto
        scheduleNextPopup();
        return;
      }
      openPopup("promo");
    }, waitMs);
  }

  function ensureFabButton() {
    if (fabEl && fabEl.isConnected) return fabEl;
    const btn = document.createElement("button");
    btn.id = "ff-fab";
    btn.type = "button";
    btn.className = "ff-fab";
    btn.setAttribute("aria-label", "Planejar Projeto");
    btn.innerHTML = `
      <span class="ff-fab-dot" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="8"></circle>
          <circle cx="12" cy="12" r="2.2"></circle>
          <line x1="12" y1="2" x2="12" y2="6"></line>
          <line x1="12" y1="18" x2="12" y2="22"></line>
          <line x1="2" y1="12" x2="6" y2="12"></line>
          <line x1="18" y1="12" x2="22" y2="12"></line>
        </svg>
      </span>
      <span class="ff-fab-label">Planejar Projeto</span>
    `;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openPopup("promo");
    });
    (document.documentElement || document.body).appendChild(btn);
    fabEl = btn;
    return btn;
  }

  function openPopup(initialView = "promo") {
    viewMode = initialView;
    quizStep = 0;

    if (!overlayEl || !overlayEl.isConnected) {
      overlayEl = document.createElement("div");
      overlayEl.id = "ff-overlay";
      overlayEl.className = "ff-overlay";
      overlayEl.setAttribute("role", "dialog");
      overlayEl.setAttribute("aria-modal", "true");
      overlayEl.setAttribute("aria-label", "Focus Frame — Planejar Projeto");
      overlayEl.addEventListener("click", (e) => {
        if (e.target === overlayEl) closePopup();
      });
      (document.documentElement || document.body).appendChild(overlayEl);
    }

    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }

    renderPopupContent();
    requestAnimationFrame(() => {
      if (overlayEl) overlayEl.classList.add("ff-visible");
    });
  }

  function closePopup() {
    if (overlayEl) {
      overlayEl.classList.remove("ff-visible");
      const closing = overlayEl;
      setTimeout(() => {
        if (closing && closing.parentNode) closing.parentNode.removeChild(closing);
        if (overlayEl === closing) overlayEl = null;
      }, 220);
    }
    scheduleNextPopup();
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderCornerBrackets() {
    return `
      <span class="ff-corner ff-tl" aria-hidden="true"></span>
      <span class="ff-corner ff-tr" aria-hidden="true"></span>
      <span class="ff-corner ff-bl" aria-hidden="true"></span>
      <span class="ff-corner ff-br" aria-hidden="true"></span>
    `;
  }

  function renderPopupContent() {
    if (!overlayEl) return;

    if (viewMode === "promo") {
      overlayEl.innerHTML = `
        <div class="ff-card">
          ${renderCornerBrackets()}
          <button type="button" class="ff-close" id="ff-close-btn" aria-label="Fechar anúncio">×</button>

          <div class="ff-head-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="8"></circle>
              <circle cx="12" cy="12" r="2.2"></circle>
              <line x1="12" y1="2" x2="12" y2="6"></line>
              <line x1="12" y1="18" x2="12" y2="22"></line>
              <line x1="2" y1="12" x2="6" y2="12"></line>
              <line x1="18" y1="12" x2="22" y2="12"></line>
            </svg>
          </div>

          <div class="ff-pill">Focus Frame</div>

          <p class="ff-copy">
            Gostou da experiência? Quer melhorias? Um design totalmente novo, personalizado e melhorado? Clique no botão abaixo, responda o quiz necessário que não dura nada e ganhe um presente no final por responder!
          </p>

          <div class="ff-actions">
            <button type="button" class="ff-side-icon" id="ff-spark-btn" title="Design personalizado" aria-label="Iniciar quiz de personalização">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"></path>
                <path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"></path>
              </svg>
            </button>

            <button type="button" class="ff-cta" id="ff-start-quiz">
              <span>QUERO MEU PROJETO <br>COMPLETO</span>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </button>

            <button type="button" class="ff-side-icon" id="ff-gift-btn" title="Presente garantido ao final" aria-label="Ver presente ao responder o quiz">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 12 20 22 4 22 4 12"></polyline>
                <rect x="2" y="7" width="20" height="5"></rect>
                <line x1="12" y1="22" x2="12" y2="7"></line>
                <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"></path>
                <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"></path>
              </svg>
            </button>
          </div>
        </div>
      `;

      overlayEl.querySelector("#ff-close-btn").addEventListener("click", closePopup);
      const launchQuiz = () => {
        const ext = window.__focusFrameConfig && window.__focusFrameConfig.quizUrl;
        if (ext) {
          window.open(ext, "_blank", "noopener");
          closePopup();
          return;
        }
        viewMode = "quiz";
        quizStep = 0;
        renderPopupContent();
      };
      overlayEl.querySelector("#ff-start-quiz").addEventListener("click", launchQuiz);
      overlayEl.querySelector("#ff-spark-btn").addEventListener("click", launchQuiz);
      overlayEl.querySelector("#ff-gift-btn").addEventListener("click", launchQuiz);
      return;
    }

    if (viewMode === "quiz") {
      if (quizStep < QUIZ_STEPS.length) {
        const stepObj = QUIZ_STEPS[quizStep];
        overlayEl.innerHTML = `
          <div class="ff-card ff-card-quiz">
            ${renderCornerBrackets()}
            <button type="button" class="ff-close" id="ff-close-btn" aria-label="Fechar quiz">×</button>
            <div class="ff-pill">${esc(stepObj.kicker)}</div>
            <h3 class="ff-q-title">${esc(stepObj.question)}</h3>
            <div class="ff-q-options">
              ${stepObj.options
                .map(
                  (opt, idx) =>
                    `<button type="button" class="ff-q-opt ${quizAnswers[stepObj.key] === opt ? "ff-sel" : ""}" data-opt-idx="${idx}">${esc(opt)}</button>`
                )
                .join("")}
            </div>
            <div class="ff-q-foot">
              <button type="button" class="ff-q-back" id="ff-q-back">${quizStep === 0 ? "← Voltar" : "← Anterior"}</button>
              <span class="ff-q-step-txt">${quizStep + 1} / 4</span>
            </div>
          </div>
        `;

        overlayEl.querySelector("#ff-close-btn").addEventListener("click", closePopup);
        overlayEl.querySelector("#ff-q-back").addEventListener("click", () => {
          if (quizStep === 0) {
            viewMode = "promo";
          } else {
            quizStep--;
          }
          renderPopupContent();
        });
        overlayEl.querySelectorAll("[data-opt-idx]").forEach((btn) => {
          btn.addEventListener("click", () => {
            quizAnswers[stepObj.key] = stepObj.options[Number(btn.getAttribute("data-opt-idx"))];
            quizStep++;
            renderPopupContent();
          });
        });
        return;
      }

      // Etapa 4 final: Nome + WhatsApp para desbloquear presente
      overlayEl.innerHTML = `
        <div class="ff-card ff-card-quiz">
          ${renderCornerBrackets()}
          <button type="button" class="ff-close" id="ff-close-btn" aria-label="Fechar quiz">×</button>
          <div class="ff-pill">Etapa 4 de 4 · Último passo</div>
          <h3 class="ff-q-title">Onde enviamos seu presente e plano personalizado?</h3>
          <form id="ff-quiz-final-form" class="ff-q-form" novalidate>
            <input id="ff-qf-name" class="ff-q-input" type="text" placeholder="Seu nome" value="${esc(quizAnswers.name)}" required>
            <input id="ff-qf-wa" class="ff-q-input" type="tel" placeholder="Seu WhatsApp com DDD" value="${esc(quizAnswers.whatsapp)}" required>
            <div id="ff-qf-err" class="ff-q-err" style="display:none;"></div>
            <button type="submit" class="ff-cta ff-cta-full">
              <span>DESBLOQUEAR PRESENTE</span>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </button>
          </form>
          <div class="ff-q-foot">
            <button type="button" class="ff-q-back" id="ff-q-back">← Anterior</button>
            <span class="ff-q-step-txt">4 / 4</span>
          </div>
        </div>
      `;

      overlayEl.querySelector("#ff-close-btn").addEventListener("click", closePopup);
      overlayEl.querySelector("#ff-q-back").addEventListener("click", () => {
        quizStep = QUIZ_STEPS.length - 1;
        renderPopupContent();
      });
      overlayEl.querySelector("#ff-quiz-final-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const nm = overlayEl.querySelector("#ff-qf-name").value.trim();
        const wa = overlayEl.querySelector("#ff-qf-wa").value.trim();
        const err = overlayEl.querySelector("#ff-qf-err");
        if (!nm || !wa) {
          err.style.display = "block";
          err.textContent = "Informe seu nome e WhatsApp para liberar seu presente.";
          return;
        }
        quizAnswers.name = nm;
        quizAnswers.whatsapp = wa;

        if (window.__clinicAdmin && typeof window.__clinicAdmin.saveContactLead === "function") {
          window.__clinicAdmin.saveContactLead({
            name: nm,
            phone: wa,
            notes: `Quiz Focus Frame: ${quizAnswers.goal} | ${quizAnswers.focus} | ${quizAnswers.feature}`,
            visitDate: "Projeto Personalizado",
            clinic: "São Paulo, SP",
            source: "Quiz · Focus Frame"
          });
        }

        viewMode = "reward";
        renderPopupContent();
      });
      return;
    }

    // Reward view
    overlayEl.innerHTML = `
      <div class="ff-card ff-card-quiz">
        ${renderCornerBrackets()}
        <button type="button" class="ff-close" id="ff-close-btn" aria-label="Fechar">×</button>
        <div class="ff-pill">Presente Liberado</div>
        <h3 class="ff-q-title">Parabéns, ${esc(quizAnswers.name)}!</h3>
        <p class="ff-copy" style="margin-bottom:1.1rem;">
          Você desbloqueou um <strong>Diagnóstico Completo + Protótipo Personalizado com Condição VIP</strong> para o seu projeto (${esc(quizAnswers.focus)}).
        </p>
        <div class="ff-reward-box">
          <strong>Código do Presente:</strong>
          <span>FOCUSVIP-${String(Date.now()).slice(-4)}</span>
        </div>
        <button type="button" class="ff-cta ff-cta-full" id="ff-reward-done">
          <span>CONTINUAR NO SITE</span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
          </svg>
        </button>
      </div>
    `;
    overlayEl.querySelector("#ff-close-btn").addEventListener("click", closePopup);
    overlayEl.querySelector("#ff-reward-done").addEventListener("click", closePopup);
  }

  function startCountdown() {
    startedAt = Date.now();
    // Garante que NÃO abre imediatamente ao abrir o site: só após passar 60 segundos
    scheduleNextPopup();
  }

  function init() {
    ensureFabButton();
    startCountdown();
  }

  window.__focusFrame = {
    open: () => openPopup("promo"),
    close: closePopup,
    resetTimer: startCountdown,
    getStartedAt: () => startedAt
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
