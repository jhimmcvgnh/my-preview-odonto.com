(() => {
  const CLINICS = [
    { id: "sp", label: "São Paulo, SP", address: "Av. Paulista, 1374 - Bela Vista" },
    { id: "rj", label: "Rio de Janeiro, RJ", address: "Av. Ataulfo de Paiva, 341 - Leblon" },
    { id: "bh", label: "Belo Horizonte, MG", address: "Av. do Contorno, 6594 - Savassi" },
    { id: "cwb", label: "Curitiba, PR", address: "Rua Visconde de Nácar, 1440 - Centro" }
  ];

  const SERVICES = [
    "Implantes dentários Straumann",
    "Diagnóstico completo & Planejamento clínico",
    "Próteses & Restaurações",
    "Odontologia Ortopédica",
    "Consulta de Avaliação Geral"
  ];

  const CASES = {
    Helena: {
      name: "Helena",
      image: "images/image_7.png",
      clinic: "São Paulo, SP",
      service: "Implantes dentários Straumann",
      duration: "12 semanas (protocolo digital em 2 etapas)",
      warranty: "Garantia Vitalícia Straumann",
      challenge: "Reabilitação superior completa com redução de volume ósseo posterior e restaurações antigas desgastadas comprometendo a mastigação.",
      protocol: "Planejamento digital por tomografia 3D CBCT, instalação guiada de quatro implantes Straumann Roxolid com superfície SLActive e prótese em zircônia fresada.",
      outcome: "Recuperação da força mastigatória natural, harmonia facial e conforto diário sem complicações pós-operatórias."
    },
    Lucas: {
      name: "Lucas",
      image: "images/image_12.png",
      clinic: "Belo Horizonte, MG",
      service: "Próteses & Restaurações",
      duration: "3 semanas (3 consultas)",
      warranty: "Garantia Cerâmica de 10 Anos",
      challenge: "Desgaste assimétrico anterior, pequenas fraturas incisais e diferença de tonalidade em duas restaurações antigas de resina.",
      protocol: "Ensaio estético com Digital Smile Design, preparo minimamente invasivo em esmalte e restaurações ultrafinas em dissilicato de lítio estratificado.",
      outcome: "Translucidez natural impecável, arco do sorriso equilibrado e oclusão estável validada por escaneamento digital."
    },
    Camila: {
      name: "Camila",
      image: "images/image_9.png",
      clinic: "Rio de Janeiro, RJ",
      service: "Diagnóstico completo & Planejamento clínico",
      duration: "6 semanas",
      warranty: "Plano de Cuidado Certificado",
      challenge: "Ausência congênita de incisivo lateral com desvio da linha média gerando desconforto estético.",
      protocol: "Escaneamento intraoral 3D, fase de alinhamento micro-ortodôntico e reabilitação unitária com implante e coroa cerâmica Straumann.",
      outcome: "Contorno gengival natural ao redor do incisivo lateral restaurado e alinhamento simétrico do arco."
    },
    Gabriel: {
      name: "Gabriel",
      image: "images/image_8.png",
      clinic: "Curitiba, PR",
      service: "Odontologia Ortopédica",
      duration: "4 meses (acompanhamento preventivo)",
      warranty: "Cuidado Ortopédico e Preventivo",
      challenge: "Estreitamento precoce do arco na dentição mista e mordida cruzada leve exigindo orientação suave sem aparelho fixo.",
      protocol: "Expansor ortopédico removível de força leve aliado a acompanhamento 3D do crescimento e proteção preventiva do esmalte.",
      outcome: "Desenvolvimento saudável do arco dentário, criando espaço natural para os dentes permanentes com total conforto."
    },
    Juliana: {
      name: "Juliana",
      image: "images/image_11.png",
      clinic: "São Paulo, SP",
      service: "Próteses & Restaurações",
      duration: "2 semanas (2 consultas)",
      warranty: "Garantia Cerâmica de 10 Anos",
      challenge: "Fratura em pré-molar e microtrincas em restaurações de molares causando sensibilidade ao frio durante as refeições.",
      protocol: "Avaliação com microscopia clínica, onlays cerâmicos adesivos fresados em CAD/CAM e ajuste oclusal de precisão.",
      outcome: "Alívio completo da sensibilidade e proteção biomimética preservando mais de 85% da estrutura dentária natural."
    },
    Rafael: {
      name: "Rafael",
      image: "images/client6.png",
      clinic: "São Paulo, SP",
      service: "Lentes & Facetas de Porcelana",
      duration: "3 semanas (3 consultas)",
      warranty: "Garantia Cerâmica de 10 Anos",
      challenge: "Diastemas entre os incisivos superiores e desgaste incisal provocado por apertamento dentário noturno.",
      protocol: "Planejamento digital 3D do sorriso, oito lentes ultrafinas em dissilicato de lítio e placa miorrelaxante impressa em 3D.",
      outcome: "Sorriso harmônico com fechamento natural dos espaços, bordas incisais protegidas e fonética preservada."
    },
    Mariana: {
      name: "Mariana",
      image: "images/client7.png",
      clinic: "Belo Horizonte, MG",
      service: "Alinhadores Invisíveis & Clareamento",
      duration: "5 meses",
      warranty: "Protocolo Certificado e Contenção Digital",
      challenge: "Apinhamento leve nos incisivos inferiores e escurecimento gradual do esmalte após anos de consumo de café.",
      protocol: "Movimentação ortodôntica discreta com alinhadores transparentes sequenciais seguida de clareamento clínico dessensibilizante.",
      outcome: "Alinhamento preciso sem uso de braquetes metálicos e elevação natural de três tons na escala Vita sem sensibilidade."
    },
    Eduardo: {
      name: "Eduardo",
      image: "images/client8.png",
      clinic: "Rio de Janeiro, RJ",
      service: "Reabilitação Total sobre Implantes",
      duration: "1 dia (carga imediata) + 12 semanas",
      warranty: "Certificado Vitalício Straumann",
      challenge: "Prótese parcial removível instável com perda de suporte posterior bilateral comprometendo a mastigação e a segurança ao falar.",
      protocol: "Tomografia 3D CBCT, quatro implantes Straumann Roxolid com cirurgia guiada e ponte fixa provisória imediata em PMMA.",
      outcome: "Dentes fixos desde o primeiro dia, recuperação plena da força mastigatória e rejuvenescimento do terço inferior da face."
    },
    Beatriz: {
      name: "Beatriz",
      image: "images/client9.png",
      clinic: "Curitiba, PR",
      service: "Estética Gengival & Restaurações Biomiméticas",
      duration: "2 semanas (2 consultas)",
      warranty: "Plano Preventivo & Garantia de 10 Anos",
      challenge: "Assimetria no contorno gengival dos dentes anteriores e manchas brancas de hipoplasia no esmalte desde a adolescência.",
      protocol: "Microplástica gengival a laser minimamente invasiva combinada à infiltração resinosa e polimento anatômico.",
      outcome: "Proporção dentogengival simétrica e eliminação das manchas sem desgaste de estrutura dentária saudável."
    }
  };

  const IMPLANT_LAYERS = [
    {
      id: "fixture",
      title: "01. Pino de Titânio",
      subtitle: "Straumann Roxolid®",
      image: "images/image_2.png",
      description: "Raiz artificial biocompatível em liga de titânio-zircônio instalada por cirurgia guiada 3D. A superfície hidrofílica SLActive® acelera a osseointegração e garante estabilidade vitalícia."
    },
    {
      id: "abutment",
      title: "02. Pilar Protético",
      subtitle: "Conexão CAD/CAM de Precisão",
      image: "images/image.png",
      description: "Conector de titânio micro-usinado com vedamento preciso contra microinfiltrações bacterianas, preservando o contorno natural da gengiva e distribuindo as forças mastigatórias."
    },
    {
      id: "crown",
      title: "03. Coroa Cerâmica",
      subtitle: "Zircônia Multicamadas",
      image: "images/image_6.png",
      description: "Coroa em porcelana/zircônia com mapeamento individual de cor e textura, reproduzindo a translucidez do esmalte natural e proporcionando mordida confortável."
    }
  ];

  let selectedClinic = CLINICS[0];
  let modalRoot = null;

  function ensureModalRoot() {
    if (modalRoot) return modalRoot;
    modalRoot = document.createElement("div");
    modalRoot.className = "dc-modal-backdrop";
    modalRoot.setAttribute("role", "dialog");
    modalRoot.setAttribute("aria-modal", "true");
    modalRoot.addEventListener("click", (e) => {
      if (e.target === modalRoot) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalRoot.classList.contains("dc-visible")) {
        closeModal();
      }
    });
    document.body.appendChild(modalRoot);
    return modalRoot;
  }

  function openModal(html, wide = false) {
    const root = ensureModalRoot();
    root.innerHTML = `<div class="dc-modal-card${wide ? " dc-wide" : ""}"><button type="button" class="dc-modal-close" aria-label="Fechar janela">×</button>${html}</div>`;
    root.querySelector(".dc-modal-close").addEventListener("click", closeModal);
    requestAnimationFrame(() => root.classList.add("dc-visible"));
  }

  function closeModal() {
    if (!modalRoot) return;
    modalRoot.classList.remove("dc-visible");
  }

  const getBrand = () => (window.__clinicWhiteLabel ? window.__clinicWhiteLabel.getBrandName() : "Clínica Dental Brasil");
  const getBrandEmail = () => (window.__clinicWhiteLabel ? window.__clinicWhiteLabel.getBrandEmail() : "contato@clinicadental.com.br");

  function openBooking(preselectedService) {
    const normalized = (preselectedService || "").replace(/\s+/g, " ").trim();
    const defaultService = normalized && SERVICES.includes(normalized)
      ? normalized
      : SERVICES[0];

    const clinicOptions = CLINICS.map(
      (c) => `<option value="${c.label}" ${c.label === selectedClinic.label ? "selected" : ""}>${c.label} — ${c.address}</option>`
    ).join("");

    const serviceOptions = SERVICES.map(
      (s) => `<option value="${s}" ${s === defaultService ? "selected" : ""}>${s}</option>`
    ).join("");

    openModal(`
      <p class="dc-modal-kicker">Agendamento Online</p>
      <h3 class="dc-modal-title">Agendar Consulta</h3>
      <p class="dc-modal-subtitle">Escolha a unidade de atendimento e o tratamento desejado em <strong>${escapeHtml(getBrand())}</strong>. Nossa coordenação clínica confirmará o melhor horário para você.</p>
      <form id="dc-booking-form" class="dc-form-grid" novalidate>
        <div class="dc-field dc-full">
          <label for="dc-clinic">Unidade da Clínica</label>
          <select id="dc-clinic" name="clinic">${clinicOptions}</select>
        </div>
        <div class="dc-field dc-full">
          <label for="dc-service">Tratamento / Especialidade</label>
          <select id="dc-service" name="service">${serviceOptions}</select>
        </div>
        <div class="dc-field">
          <label for="dc-name">Nome Completo *</label>
          <input id="dc-name" name="name" type="text" placeholder="Ex.: Ana Paula Silva" required>
        </div>
        <div class="dc-field">
          <label for="dc-phone">Telefone / WhatsApp *</label>
          <input id="dc-phone" name="phone" type="tel" placeholder="(11) 99999-9999" required>
        </div>
        <div class="dc-field">
          <label for="dc-email">E-mail</label>
          <input id="dc-email" name="email" type="email" placeholder="nome@exemplo.com">
        </div>
        <div class="dc-field">
          <label for="dc-date">Data Preferida *</label>
          <input id="dc-date" name="date" type="date" required>
        </div>
        <div class="dc-field dc-full">
          <label for="dc-slot">Período de Preferência</label>
          <select id="dc-slot" name="slot">
            <option value="Manhã (09:00 - 12:00)">Manhã (09:00 - 12:00)</option>
            <option value="Tarde (13:00 - 16:00)">Tarde (13:00 - 16:00)</option>
            <option value="Final da Tarde (16:00 - 19:00)">Final da Tarde (16:00 - 19:00)</option>
          </select>
        </div>
        <div class="dc-field dc-full">
          <label for="dc-notes">Sintomas ou Observações (opcional)</label>
          <textarea id="dc-notes" name="notes" rows="2" placeholder="Descreva seu objetivo estético ou alguma queixa..."></textarea>
        </div>
        <div id="dc-booking-error" class="dc-field dc-full" style="display:none;"></div>
        <div class="dc-modal-actions dc-field dc-full" style="flex-direction:row;">
          <button type="button" class="dc-btn-secondary" id="dc-booking-cancel">Cancelar</button>
          <button type="submit" class="dc-btn-primary">Confirmar Solicitação</button>
        </div>
      </form>
    `);

    const dateInput = modalRoot.querySelector("#dc-date");
    const today = new Date().toISOString().split("T")[0];
    dateInput.min = today;
    dateInput.value = today;

    modalRoot.querySelector("#dc-booking-cancel").addEventListener("click", closeModal);
    modalRoot.querySelector("#dc-booking-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const name = String(fd.get("name") || "").trim();
      const phone = String(fd.get("phone") || "").trim();
      const email = String(fd.get("email") || "").trim();
      const date = String(fd.get("date") || "").trim();
      const clinic = String(fd.get("clinic") || "");
      const service = String(fd.get("service") || "");
      const slot = String(fd.get("slot") || "");
      const notes = String(fd.get("notes") || "").trim();

      const errBox = modalRoot.querySelector("#dc-booking-error");
      if (!name || !phone || !date) {
        errBox.style.display = "block";
        errBox.innerHTML = `<div class="dc-form-feedback dc-error">Por favor, preencha nome completo, telefone/WhatsApp e data preferida.</div>`;
        return;
      }

      const refCode = "DC-" + Math.floor(100000 + Math.random() * 900000);
      if (window.__clinicAdmin && typeof window.__clinicAdmin.saveBooking === "function") {
        window.__clinicAdmin.saveBooking({
          code: refCode,
          name,
          phone,
          email,
          date,
          clinic,
          service,
          slot,
          notes,
          source: "Site · Agendamento",
          isSiteNew: true
        });
      }
      openModal(`
        <div class="dc-confirm-box">
          <span class="dc-confirm-badge">Solicitação Confirmada · ${refCode}</span>
          <h3 class="dc-modal-title" style="font-size:1.55rem;">Obrigado, ${escapeHtml(name)}</h3>
          <p class="dc-modal-subtitle" style="margin-bottom:0.8rem;">Sua consulta foi salva no sistema da <strong>${escapeHtml(getBrand())}</strong>. Nossa equipe entrará em contato pelo número <strong>${escapeHtml(phone)}</strong> em até 2 horas úteis.</p>
          <div class="dc-summary-list">
            <div class="dc-summary-item"><span>Unidade</span><strong>${escapeHtml(clinic)}</strong></div>
            <div class="dc-summary-item"><span>Tratamento</span><strong>${escapeHtml(service)}</strong></div>
            <div class="dc-summary-item"><span>Data Preferida</span><strong>${escapeHtml(date)}</strong></div>
            <div class="dc-summary-item"><span>Período</span><strong>${escapeHtml(slot)}</strong></div>
          </div>
          <div class="dc-modal-actions">
            <button type="button" class="dc-btn-primary" id="dc-confirm-done">Concluir</button>
          </div>
        </div>
      `);
      modalRoot.querySelector("#dc-confirm-done").addEventListener("click", closeModal);
    });
  }

  function openCase(name) {
    const c = CASES[name] || CASES.Helena;
    openModal(`
      <div class="dc-case-layout">
        <div class="dc-case-photo-wrap">
          <img src="${c.image}" alt="${escapeHtml(c.name)}">
        </div>
        <div>
          <p class="dc-modal-kicker">Caso Clínico Real</p>
          <h3 class="dc-modal-title">${escapeHtml(c.name)} — Reabilitação do Sorriso</h3>
          <div class="dc-case-tags">
            <span class="dc-tag">${escapeHtml(c.service)}</span>
            <span class="dc-tag">${escapeHtml(c.clinic)}</span>
            <span class="dc-tag">${escapeHtml(c.duration)}</span>
            <span class="dc-tag">${escapeHtml(c.warranty)}</span>
          </div>
          <div class="dc-case-block">
            <h4>Desafio Clínico</h4>
            <p>${escapeHtml(c.challenge)}</p>
          </div>
          <div class="dc-case-block">
            <h4>Protocolo Digital de Tratamento</h4>
            <p>${escapeHtml(c.protocol)}</p>
          </div>
          <div class="dc-case-block">
            <h4>Resultado Clínico</h4>
            <p>${escapeHtml(c.outcome)}</p>
          </div>
          <div class="dc-modal-actions" style="justify-content:flex-start;">
            <button type="button" class="dc-btn-primary" id="dc-case-book">Agendar Avaliação Semelhante</button>
            <button type="button" class="dc-btn-secondary" id="dc-case-close">Fechar</button>
          </div>
        </div>
      </div>
    `, true);

    modalRoot.querySelector("#dc-case-book").addEventListener("click", () => openBooking(c.service));
    modalRoot.querySelector("#dc-case-close").addEventListener("click", closeModal);
  }

  function openVideoTour() {
    let activeIdx = 0;

    function renderTour() {
      const layer = IMPLANT_LAYERS[activeIdx];
      openModal(`
        <p class="dc-modal-kicker">Tour Clínico & Anatomia 3D</p>
        <h3 class="dc-modal-title">Por Dentro da Nossa Implantodontia Microscópica</h3>
        <div class="dc-tour-hero">
          <img src="images/image.jpg" alt="Suíte odontológica com microscópio cirúrgico">
          <div class="dc-tour-hero-caption">
            <strong>Microscopia ZEISS & Cirurgia Guiada 3D</strong>
            <span>Diagnóstico de alta precisão, fluxo estéril padrão ANVISA/CFO e procedimentos minimamente invasivos nas 4 unidades.</span>
          </div>
        </div>
        <div class="dc-layers-grid">
          ${IMPLANT_LAYERS.map((item, idx) => `
            <button type="button" class="dc-layer-btn ${idx === activeIdx ? "dc-active" : ""}" data-layer-idx="${idx}">
              <img src="${item.image}" alt="${escapeHtml(item.title)}">
              <strong>${escapeHtml(item.title)}</strong>
              <span>${escapeHtml(item.subtitle)}</span>
            </button>
          `).join("")}
        </div>
        <div class="dc-layer-detail" id="dc-layer-detail">${escapeHtml(layer.description)}</div>
        <div class="dc-modal-actions">
          <button type="button" class="dc-btn-secondary" id="dc-tour-close">Fechar</button>
          <button type="button" class="dc-btn-primary" id="dc-tour-book">Agendar Consulta</button>
        </div>
      `, true);

      modalRoot.querySelectorAll("[data-layer-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeIdx = Number(btn.getAttribute("data-layer-idx")) || 0;
          modalRoot.querySelectorAll("[data-layer-idx]").forEach((b, i) => {
            b.classList.toggle("dc-active", i === activeIdx);
          });
          modalRoot.querySelector("#dc-layer-detail").textContent = IMPLANT_LAYERS[activeIdx].description;
        });
      });
      modalRoot.querySelector("#dc-tour-close").addEventListener("click", closeModal);
      modalRoot.querySelector("#dc-tour-book").addEventListener("click", () => openBooking("Implantes dentários Straumann"));
    }

    renderTour();
  }

  function openPrivacy() {
    openModal(`
      <p class="dc-modal-kicker">Transparência & Proteção de Dados (LGPD)</p>
      <h3 class="dc-modal-title">Política de Privacidade</h3>
      <div class="dc-privacy-body">
        <h4>1. Controlador dos Dados</h4>
        <p>A <strong>${escapeHtml(getBrand())}</strong> (São Paulo, Rio de Janeiro, Belo Horizonte e Curitiba) trata seus dados de contato e agendamento exclusivamente para coordenar avaliações odontológicas e retornos clínicos. Contato: <strong>${escapeHtml(getBrandEmail())}</strong>.</p>
        <h4>2. Informações Coletadas</h4>
        <p>Somente os dados informados voluntariamente nos formulários de contato ou agendamento (nome, telefone, e-mail opcional, unidade escolhida, data preferida e breve relato do caso).</p>
        <h4>3. Sigilo Médico e Direitos do Titular</h4>
        <p>Todas as informações clínicas seguem sigilo profissional e conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018) e normas do Conselho Federal de Odontologia (CFO). Você pode solicitar acesso, correção ou exclusão dos seus dados a qualquer momento pelo nosso e-mail oficial.</p>
        <h4>4. Armazenamento</h4>
        <p>Os registros de solicitação são mantidos apenas para retorno do agendamento ou prontuário clínico mediante atendimento efetivo.</p>
      </div>
      <div class="dc-modal-actions">
        <button type="button" class="dc-btn-primary" id="dc-privacy-ok">Entendi</button>
      </div>
    `);
    modalRoot.querySelector("#dc-privacy-ok").addEventListener("click", closeModal);
  }

  function handleContactSubmit(form) {
    const inputs = form.querySelectorAll("input, textarea");
    const name = inputs[0] ? inputs[0].value.trim() : "";
    const phone = inputs[1] ? inputs[1].value.trim() : "";
    const notes = inputs[2] ? inputs[2].value.trim() : "";
    const visitDate = inputs[3] ? inputs[3].value.trim() : "";

    let box = form.querySelector(".dc-form-feedback");
    if (!box) {
      box = document.createElement("div");
      form.appendChild(box);
    }

    if (!name || !phone) {
      box.className = "dc-form-feedback dc-error";
      box.textContent = "Por favor, informe pelo menos seu nome completo e telefone para nossa equipe entrar em contato.";
      return;
    }

    if (window.__clinicAdmin && typeof window.__clinicAdmin.saveContactLead === "function") {
      window.__clinicAdmin.saveContactLead({
        name,
        phone,
        notes,
        visitDate,
        clinic: selectedClinic.label,
        source: "Site · Fale Conosco"
      });
    }

    box.className = "dc-form-feedback dc-success";
    box.innerHTML = `Mensagem salva no Painel da <strong>${escapeHtml(getBrand())}</strong> (${escapeHtml(selectedClinic.label)})! Obrigado, <strong>${escapeHtml(name)}</strong> — entraremos em contato pelo número <strong>${escapeHtml(phone)}</strong> em breve${visitDate ? ` sobre sua visita preferida (${escapeHtml(visitDate)})` : ""}.`;
    form.reset();
  }

  function revealSectionElement(sectionOrDiv) {
    if (!sectionOrDiv) return;
    const sec = sectionOrDiv.tagName === "SECTION" ? sectionOrDiv : sectionOrDiv.querySelector("section");
    if (!sec) return;
    const cls = sec.className || "";
    if (cls.includes("AboutUs")) {
      const c = sec.querySelector('[class*="AboutUs-module__"][class*="__container"]');
      if (c) c.classList.add("AboutUs-module__cX6ADG__titleVisible");
    } else if (cls.includes("UserResearch")) {
      const c = sec.querySelector('[class*="UserResearch-module__"][class*="__content"]');
      if (c) c.classList.add("UserResearch-module__0A9siG__titleVisible");
    } else if (cls.includes("CertifiedWarranty")) {
      sec.classList.add("CertifiedWarranty-module__Ww8IKa__sectionVisible");
      const i1 = sec.querySelector('[class*="image1Wrapper"]');
      const i2 = sec.querySelector('[class*="image2"]');
      const i3 = sec.querySelector('[class*="image3"]');
      if (i1) i1.classList.add("CertifiedWarranty-module__Ww8IKa__animate1");
      if (i2) i2.classList.add("CertifiedWarranty-module__Ww8IKa__animate2");
      if (i3) i3.classList.add("CertifiedWarranty-module__Ww8IKa__animate3");
    } else if (cls.includes("Services")) {
      sec.classList.add("Services-module__3XLFUq__sectionVisible");
    } else if (cls.includes("Results")) {
      sec.classList.add("Results-module__wQlfaa__sectionVisible");
      const cs = sec.querySelector('[class*="cardsSection"]');
      if (cs) cs.classList.add("Results-module__wQlfaa__cardsVisible");
    } else if (cls.includes("Contact")) {
      sec.classList.add("Contact-module__uaH2_G__titleVisible", "Contact-module__uaH2_G__contentVisible");
      const b = sec.querySelector('[class*="brandSection"]');
      const f = sec.querySelector("footer");
      if (b) b.classList.add("Contact-module__uaH2_G__brandVisible");
      if (f) f.classList.add("Contact-module__uaH2_G__footerVisible");
    }
  }

  function revealVisibleSectionsInViewport() {
    const vh = window.innerHeight || 800;
    document.querySelectorAll("section").forEach((sec) => {
      const r = sec.getBoundingClientRect();
      if (r.top < vh * 0.96 && r.bottom > 20) {
        revealSectionElement(sec);
      }
    });
  }

  function setupClinicSelector() {
    if (document.getElementById("dc-location-dropdown")) return;

    const dd = document.createElement("div");
    dd.id = "dc-location-dropdown";
    dd.className = "dc-location-dropdown";
    dd.innerHTML = CLINICS.map(
      (c, i) => `<button type="button" class="dc-location-option ${i === 0 ? "dc-selected" : ""}" data-clinic-id="${c.id}"><span class="dc-location-city">${escapeHtml(c.label)}</span><span class="dc-location-addr">${escapeHtml(c.address)}</span></button>`
    ).join("");
    document.body.appendChild(dd);

    function closeDropdown() {
      dd.classList.remove("dc-open");
      const loc = document.querySelector(".Navbar-module__fGkAxq__location");
      if (loc) loc.classList.remove("dc-open");
    }

    document.addEventListener("click", (e) => {
      const loc = e.target.closest(".Navbar-module__fGkAxq__location");
      if (loc) {
        e.stopPropagation();
        const isOpen = dd.classList.contains("dc-open");
        if (isOpen) {
          closeDropdown();
        } else {
          const rect = loc.getBoundingClientRect();
          dd.style.top = Math.round(rect.bottom + 10) + "px";
          dd.style.right = Math.max(12, Math.round(window.innerWidth - rect.right)) + "px";
          dd.classList.add("dc-open");
          loc.classList.add("dc-open");
        }
        return;
      }
      if (!e.target.closest("#dc-location-dropdown")) {
        closeDropdown();
      }
    });

    dd.querySelectorAll(".dc-location-option").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const found = CLINICS.find((c) => c.id === btn.getAttribute("data-clinic-id"));
        if (found) {
          selectedClinic = found;
          const locSpan = document.querySelector(".Navbar-module__fGkAxq__location span");
          if (locSpan) locSpan.textContent = found.label;
          dd.querySelectorAll(".dc-location-option").forEach((b) =>
            b.classList.toggle("dc-selected", b === btn)
          );
        }
        closeDropdown();
      });
    });

    window.addEventListener("scroll", closeDropdown, { passive: true });
    window.addEventListener("resize", closeDropdown, { passive: true });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initDelegatedFallbacks() {
    document.addEventListener("click", (e) => {
      if (e.target.closest("#wl-admin-panel, #wl-admin-pass-modal, #wl-auth-gate, #ff-overlay, #ff-fab")) return;
      const btn = e.target.closest("button, p");
      if (!btn) return;
      const cls = btn.className || "";
      if (cls.includes("ctaButton") || cls.includes("consultButton")) {
        e.stopPropagation();
        const acc = btn.closest('[class*="accordionItem"]');
        const titleEl = acc ? acc.querySelector("h3") : null;
        const serviceText = titleEl ? titleEl.textContent.replace(/\s+/g, " ").trim() : null;
        openBooking(serviceText);
      } else if (cls.includes("viewButton")) {
        e.stopPropagation();
        const m = btn.textContent.match(/(?:Ver caso de|View)\s+(.+?)(?:\s+case)?$/i);
        openCase(m ? m[1].trim() : "Helena");
      } else if (cls.includes("playButton")) {
        e.stopPropagation();
        openVideoTour();
      } else if (cls.includes("privacy")) {
        e.stopPropagation();
        openPrivacy();
      }
    });

    document.addEventListener("submit", (e) => {
      const form = e.target;
      if (form && form.className && form.className.includes("contactForm")) {
        e.preventDefault();
        handleContactSubmit(form);
      }
    });
  }

  function init() {
    setupClinicSelector();
    initDelegatedFallbacks();
    revealVisibleSectionsInViewport();
    window.addEventListener("scroll", revealVisibleSectionsInViewport, { passive: true });
    window.addEventListener("resize", revealVisibleSectionsInViewport, { passive: true });
    setTimeout(revealVisibleSectionsInViewport, 250);
  }

  window.__clinicApp = {
    openBooking,
    openCase,
    openVideoTour,
    openPrivacy,
    closeModal,
    handleContactSubmit,
    revealSection: revealSectionElement,
    navigateTo(sectionId) {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => revealSectionElement(target), 120);
      }
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
