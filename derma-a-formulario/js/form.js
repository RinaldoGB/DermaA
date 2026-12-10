(() => {
  const root = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const themeIcon = document.getElementById("themeIcon");

  const savedTheme = localStorage.getItem("derma_a_theme") || "light";
  applyTheme(savedTheme);

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    localStorage.setItem("derma_a_theme", theme);
    if (themeIcon) {
      themeIcon.textContent = theme === "dark" ? "☀" : "☾";
    }
  }

  themeToggle?.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  // Inicializa cliente Supabase se configurado
  const cfg = window.DERMA_CONFIG || {};
  const hasSupabaseConfig =
    Boolean(window.supabase) &&
    typeof cfg.supabaseUrl === "string" &&
    typeof cfg.supabaseAnonKey === "string" &&
    !cfg.supabaseUrl.includes("SEU-PROJETO") &&
    !cfg.supabaseAnonKey.includes("SUA_ANON_PUBLIC_KEY");

  const db = hasSupabaseConfig
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey)
    : null;

  // Tela de boas-vindas e navegação em etapas
  const welcomeCard = document.getElementById("welcomeCard");
  const formContainer = document.getElementById("formContainer");
  const startFormBtn = document.getElementById("startFormBtn");

  const steps = Array.from(document.querySelectorAll(".form-step"));
  const stepperItems = Array.from(document.querySelectorAll(".step-item"));
  const stepStatus = document.getElementById("stepStatus");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const submitBtn = document.getElementById("submitBtn");
  const submitSpinner = document.getElementById("submitSpinner");
  const submitLabel = document.getElementById("submitLabel");
  const navRow = document.getElementById("navRow");
  const successCard = document.getElementById("successCard");
  const newFormBtn = document.getElementById("newFormBtn");
  const form = document.getElementById("preConsultaForm");
  const feedback = document.getElementById("submitFeedback");

  let currentStep = 0;

  startFormBtn?.addEventListener("click", () => {
    welcomeCard?.classList.add("hidden");
    formContainer?.classList.remove("hidden");
    currentStep = 0;
    renderStep();
  });

  function renderStep() {
    successCard?.classList.add("hidden");
    navRow?.classList.remove("hidden");

    steps.forEach((stepEl, idx) => {
      stepEl.classList.toggle("active", idx === currentStep);
    });

    stepperItems.forEach((item, idx) => {
      let state = "upcoming";
      if (idx < currentStep) state = "done";
      else if (idx === currentStep) state = "active";
      item.setAttribute("data-state", state);
    });

    const label = stepperItems[currentStep]?.querySelector(".step-label")?.textContent || "";
    if (stepStatus) {
      stepStatus.textContent = `Etapa ${currentStep + 1} de ${steps.length}: ${label}`;
    }

    prevBtn.disabled = currentStep === 0;
    const isLast = currentStep === steps.length - 1;
    nextBtn.classList.toggle("hidden", isLast);
    submitBtn.classList.toggle("hidden", !isLast);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function clearStepErrors(stepIndex) {
    const stepEl = steps[stepIndex];
    if (!stepEl) return;
    stepEl.querySelectorAll(".step-validation-msg").forEach((el) => el.remove());
    stepEl.querySelectorAll(".error-msg").forEach((el) => {
      el.textContent = "";
    });
  }

  function showQuestionError(anchorEl, message) {
    if (!anchorEl) return;
    const msgEl = document.createElement("p");
    msgEl.className = "error-msg step-validation-msg";
    msgEl.style.marginTop = "8px";
    msgEl.textContent = message;
    anchorEl.insertAdjacentElement("afterend", msgEl);
  }

  function hasCheckedOption(groupName) {
    const group = document.querySelector(`[data-group="${groupName}"]`);
    if (!group) return false;
    return group.querySelectorAll('input[type="checkbox"]:checked').length > 0;
  }

  function isOptionChecked(groupName, optionValue) {
    const group = document.querySelector(`[data-group="${groupName}"]`);
    if (!group) return false;
    return Array.from(group.querySelectorAll('input[type="checkbox"]:checked')).some(
      (cb) => cb.value === optionValue
    );
  }

  function getSelectedRadio(name) {
    const checked = document.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : null;
  }

  function isNotFutureDate(isoDateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDateStr)) return false;
    const [y, m, d] = isoDateStr.split("-").map(Number);
    const chosen = new Date(y, m - 1, d);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (
      chosen.getFullYear() !== y ||
      chosen.getMonth() !== m - 1 ||
      chosen.getDate() !== d
    ) {
      return false;
    }
    return chosen <= today && y >= 1900;
  }

  function validateStep(stepIndex) {
    clearStepErrors(stepIndex);
    let valid = true;
    let firstInvalidEl = null;

    const markInvalid = (el, message) => {
      showQuestionError(el, message);
      valid = false;
      if (!firstInvalidEl) firstInvalidEl = el;
    };

    if (stepIndex === 0) {
      const nomeInput = document.getElementById("nomeCompleto");
      const nascInput = document.getElementById("dataNascimento");
      const errNome = document.querySelector('[data-for="nomeCompleto"]');
      const errNasc = document.querySelector('[data-for="dataNascimento"]');

      if (!nomeInput?.value.trim()) {
        if (errNome) errNome.textContent = "Informe seu nome completo.";
        valid = false;
        if (!firstInvalidEl) firstInvalidEl = nomeInput;
      }

      const nascVal = (nascInput?.value || "").trim();
      if (!nascVal) {
        if (errNasc) errNasc.textContent = "Informe sua data de nascimento.";
        valid = false;
        if (!firstInvalidEl) firstInvalidEl = nascInput;
      } else if (!isNotFutureDate(nascVal)) {
        if (errNasc) errNasc.textContent = "Informe uma data de nascimento válida.";
        valid = false;
        if (!firstInvalidEl) firstInvalidEl = nascInput;
      }
    }

    if (stepIndex === 1) {
      const q01Group = document.querySelector('[data-group="q01_motivo"]');
      const q01OutrosInput = document.getElementById("q01OutrosTexto");
      if (!hasCheckedOption("q01_motivo")) {
        markInvalid(q01Group, "Selecione pelo menos um motivo para a consulta.");
      } else if (isOptionChecked("q01_motivo", "Outros") && !q01OutrosInput?.value.trim()) {
        markInvalid(q01OutrosInput, "Especifique qual é o outro motivo.");
      }

      const q02Group = document.querySelector('[data-group="q02_saude"]');
      const q02OutrasInput = document.getElementById("q02OutrasTexto");
      if (!hasCheckedOption("q02_saude")) {
        markInvalid(q02Group, "Selecione uma condição de saúde ou marque 'Nenhuma'.");
      } else if (isOptionChecked("q02_saude", "Outras") && !q02OutrasInput?.value.trim()) {
        markInvalid(q02OutrasInput, "Especifique as outras condições de saúde.");
      }

      const q03Group = document.querySelector('[data-group="q03_alergia"]');
      const q03Radio = getSelectedRadio("q03_alergia");
      const q03DetalheInput = document.getElementById("q03AlergiaDetalhe");
      if (!q03Radio) {
        markInvalid(q03Group, "Informe se possui alguma alergia (Sim ou Não).");
      } else if (q03Radio === "Sim" && !q03DetalheInput?.value.trim()) {
        markInvalid(q03DetalheInput, "Descreva quais alergias e reações você apresenta.");
      }
    }

    if (stepIndex === 2) {
      const q04Group = document.querySelector('[data-group="q04_medicamentos"]');
      const q04OutrosInput = document.getElementById("q04OutrosTexto");
      if (!hasCheckedOption("q04_medicamentos")) {
        markInvalid(q04Group, "Selecione um medicamento ou marque 'Nenhum'.");
      } else if (isOptionChecked("q04_medicamentos", "Outros") && !q04OutrosInput?.value.trim()) {
        markInvalid(q04OutrosInput, "Especifique os outros medicamentos.");
      }

      const q05Group = document.querySelector('[data-group="q05_procedimentos"]');
      const q05OutrosInput = document.getElementById("q05OutrosTexto");
      if (!hasCheckedOption("q05_procedimentos")) {
        markInvalid(q05Group, "Selecione um procedimento ou marque 'Nunca realizei'.");
      } else if (
        isOptionChecked("q05_procedimentos", "Outros") &&
        !q05OutrosInput?.value.trim()
      ) {
        markInvalid(q05OutrosInput, "Especifique os outros procedimentos.");
      }

      const q06Group = document.querySelector('[data-group="q06_condicoes"]');
      if (!hasCheckedOption("q06_condicoes")) {
        markInvalid(q06Group, "Selecione uma condição ou marque 'Nenhuma'.");
      }

      const q07Group = document.querySelector('[data-group="q07_habitos"]');
      const q07OutrosInput = document.getElementById("q07OutrosTexto");
      if (!hasCheckedOption("q07_habitos")) {
        markInvalid(q07Group, "Selecione pelo menos um hábito ou 'Outros'.");
      } else if (isOptionChecked("q07_habitos", "Outros") && !q07OutrosInput?.value.trim()) {
        markInvalid(q07OutrosInput, "Especifique os outros hábitos.");
      }
    }

    if (stepIndex === 3) {
      const q08Input = document.getElementById("q08_incomodo");
      if (!q08Input?.value.trim()) {
        markInvalid(q08Input, "Conte o que mais incomoda você atualmente ou o que deseja melhorar.");
      }
    }

    if (!valid && firstInvalidEl) {
      firstInvalidEl.scrollIntoView({ behavior: "smooth", block: "center" });
      if (typeof firstInvalidEl.focus === "function") {
        firstInvalidEl.focus({ preventScroll: true });
      }
    }

    return valid;
  }

  function validateAllStepsBeforeSubmit() {
    for (let i = 0; i < steps.length; i += 1) {
      if (!validateStep(i)) {
        currentStep = i;
        renderStep();
        validateStep(i);
        return false;
      }
    }
    return true;
  }

  nextBtn?.addEventListener("click", () => {
    if (!validateStep(currentStep)) return;
    if (currentStep < steps.length - 1) {
      currentStep += 1;
      renderStep();
    }
  });

  prevBtn?.addEventListener("click", () => {
    if (currentStep > 0) {
      currentStep -= 1;
      renderStep();
    }
  });

  // Evita que pressionar Enter dentro de inputs simples dispare submit acidentalmente
  form?.addEventListener("keydown", (event) => {
    if (
      event.key === "Enter" &&
      event.target instanceof HTMLElement &&
      event.target.tagName === "INPUT" &&
      event.target.type !== "submit"
    ) {
      event.preventDefault();
    }
  });

  // Regras dinâmicas: "Nenhuma / Nunca realizei" exclusivo e campos "Outros"
  document.querySelectorAll(".options-grid").forEach((group) => {
    group.addEventListener("change", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement) || target.type !== "checkbox") return;

      const isNone = target.dataset.none === "true";
      const targetBoxId = target.dataset.exclusiveTarget;

      if (isNone && target.checked) {
        group.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
          if (cb !== target) {
            cb.checked = false;
            if (cb.dataset.exclusiveTarget) {
              const box = document.getElementById(cb.dataset.exclusiveTarget);
              if (box) {
                box.classList.add("hidden");
                const input = box.querySelector("input, textarea");
                if (input) input.value = "";
              }
            }
          }
        });
      } else if (!isNone && target.checked) {
        const noneCb = group.querySelector('input[data-none="true"]');
        if (noneCb) noneCb.checked = false;
      }

      if (targetBoxId) {
        const box = document.getElementById(targetBoxId);
        if (box) {
          box.classList.toggle("hidden", !target.checked);
          if (!target.checked) {
            const input = box.querySelector("input, textarea");
            if (input) input.value = "";
          } else {
            box.querySelector("input, textarea")?.focus();
          }
        }
      }
    });
  });

  // Condicional da pergunta 03 (Alergias -> causas e reações)
  const allergyDetalheBox = document.getElementById("q03_alergia_detalhe");
  const allergyDetalheInput = document.getElementById("q03AlergiaDetalhe");

  document.querySelectorAll('input[name="q03_alergia"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      const isSim = radio.value === "Sim" && radio.checked;
      allergyDetalheBox?.classList.toggle("hidden", !isSim);
      if (isSim) {
        allergyDetalheInput?.focus();
      } else if (allergyDetalheInput) {
        allergyDetalheInput.value = "";
      }
    });
  });

  function getCheckedValues(groupName) {
    const group = document.querySelector(`[data-group="${groupName}"]`);
    if (!group) return [];
    return Array.from(group.querySelectorAll('input[type="checkbox"]:checked')).map(
      (cb) => cb.value
    );
  }

  function collectPayload() {
    return {
      nome_completo: document.getElementById("nomeCompleto").value.trim(),
      data_nascimento: document.getElementById("dataNascimento").value,
      q01_motivo: getCheckedValues("q01_motivo"),
      q01_outros: document.getElementById("q01OutrosTexto")?.value.trim() || null,
      q02_saude: getCheckedValues("q02_saude"),
      q02_outras: document.getElementById("q02OutrasTexto")?.value.trim() || null,
      q03_alergia: getSelectedRadio("q03_alergia"),
      q03_alergia_detalhe: document.getElementById("q03AlergiaDetalhe")?.value.trim() || null,
      q04_medicamentos: getCheckedValues("q04_medicamentos"),
      q04_outros: document.getElementById("q04OutrosTexto")?.value.trim() || null,
      q05_procedimentos: getCheckedValues("q05_procedimentos"),
      q05_outros: document.getElementById("q05OutrosTexto")?.value.trim() || null,
      q06_condicoes: getCheckedValues("q06_condicoes"),
      q07_habitos: getCheckedValues("q07_habitos"),
      q07_outros: document.getElementById("q07OutrosTexto")?.value.trim() || null,
      q08_incomodo: document.getElementById("q08_incomodo").value.trim() || null,
      q09_informacoes: document.getElementById("q09_informacoes").value.trim() || null,
      status_validacao: "pendente"
    };
  }

  function showFeedback(type, message) {
    feedback.className = `feedback-msg ${type}`;
    feedback.textContent = message;
  }

  function setSubmitting(loading) {
    submitBtn.disabled = loading;
    prevBtn.disabled = loading;
    submitSpinner?.classList.toggle("hidden", !loading);
    if (submitLabel) {
      submitLabel.textContent = loading ? "Enviando ficha..." : "Enviar pré-consulta";
    }
  }

  function showSuccessScreen() {
    steps.forEach((stepEl) => stepEl.classList.remove("active"));
    navRow?.classList.add("hidden");
    feedback.className = "feedback-msg hidden";
    successCard?.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetFormAfterSubmit() {
    form.reset();
    steps.forEach((_s, idx) => clearStepErrors(idx));
    document.querySelectorAll(".conditional-box").forEach((box) => box.classList.add("hidden"));
    currentStep = 0;
  }

  newFormBtn?.addEventListener("click", () => {
    resetFormAfterSubmit();
    welcomeCard?.classList.add("hidden");
    formContainer?.classList.remove("hidden");
    renderStep();
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    // Só permite envio real se estiver na última etapa
    if (currentStep !== steps.length - 1) {
      if (validateStep(currentStep)) {
        currentStep += 1;
        renderStep();
      }
      return;
    }

    if (!validateAllStepsBeforeSubmit()) return;

    // Honeypot anti-bot
    const honeypot = document.getElementById("website")?.value;
    if (honeypot) return;

    const payload = collectPayload();
    feedback.className = "feedback-msg hidden";
    setSubmitting(true);

    if (!db) {
      await new Promise((resolve) => setTimeout(resolve, 650));
      console.log("Modo local sem Supabase configurado. Payload:", payload);
      setSubmitting(false);
      resetFormAfterSubmit();
      showSuccessScreen();
      return;
    }

    try {
      const { error } = await db.from("pre_consultas").insert([payload]);
      if (error) throw error;

      resetFormAfterSubmit();
      showSuccessScreen();
    } catch (err) {
      console.error("Erro ao enviar pré-consulta:", err);
      showFeedback(
        "error",
        "Não foi possível enviar agora. Verifique sua conexão e tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  });

  renderStep();
})();
