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

  function validateCurrentStep() {
    if (currentStep === 0) {
      const nomeInput = document.getElementById("nomeCompleto");
      const nascInput = document.getElementById("dataNascimento");
      const errNome = document.querySelector('[data-for="nomeCompleto"]');
      const errNasc = document.querySelector('[data-for="dataNascimento"]');

      let valid = true;
      errNome.textContent = "";
      errNasc.textContent = "";

      if (!nomeInput.value.trim()) {
        errNome.textContent = "Informe seu nome completo.";
        valid = false;
      }
      if (!nascInput.value) {
        errNasc.textContent = "Informe sua data de nascimento.";
        valid = false;
      }
      return valid;
    }
    return true;
  }

  nextBtn?.addEventListener("click", () => {
    if (!validateCurrentStep()) return;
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

  function getSelectedRadio(name) {
    const checked = document.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : null;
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
    if (!validateCurrentStep()) return;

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
