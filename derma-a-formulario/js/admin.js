(() => {
  const LOGO_PATH = "assets/logo.svg"; // Confirme o nome exato do arquivo em assets/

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

  const loginView = document.getElementById("loginView");
  const dashboardView = document.getElementById("dashboardView");
  const loginForm = document.getElementById("loginForm");
  const loginError = document.getElementById("loginError");
  const logoutBtn = document.getElementById("logoutBtn");
  const sessionUserLabel = document.getElementById("sessionUserLabel");
  const searchInput = document.getElementById("searchInput");
  const statusFilter = document.getElementById("statusFilter");
  const refreshBtn = document.getElementById("refreshBtn");
  const recordsList = document.getElementById("recordsList");
  const recordsCount = document.getElementById("recordsCount");
  const detailPanel = document.getElementById("detailPanel");
  const adminNotice = document.getElementById("adminNotice");

  // Elementos do modal de exclusão
  const deleteModal = document.getElementById("deleteModal");
  const deleteModalDesc = document.getElementById("deleteModalDesc");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

  let allRecords = [];
  let selectedId = null;
  let pendingDeleteRecord = null;

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function formatDateBr(isoDate) {
    if (!isoDate) return "—";
    const [y, m, d] = String(isoDate).slice(0, 10).split("-");
    if (!y || !m || !d) return isoDate;
    return `${d}/${m}/${y}`;
  }

  function formatDateTimeBr(isoTimestamp) {
    if (!isoTimestamp) return "—";
    const date = new Date(isoTimestamp);
    if (Number.isNaN(date.getTime())) return isoTimestamp;
    return date.toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function formatDateForFilename(isoTimestamp) {
    const date = isoTimestamp ? new Date(isoTimestamp) : new Date();
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).formatToParts(date);

    const day = parts.find((p) => p.type === "day")?.value || "00";
    const month = parts.find((p) => p.type === "month")?.value || "00";
    const year = parts.find((p) => p.type === "year")?.value || "0000";
    return `${day}-${month}-${year}`;
  }

  function sanitizeFilenamePart(text) {
    return String(text || "Paciente")
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\\/:*?"<>|]+/g, "")
      .replace(/\s+/g, "");
  }
  function showNotice(type, msg) {
    adminNotice.className = `feedback-msg ${type} no-print`;
    adminNotice.textContent = msg;
  }

  function openDeleteModal(rec) {
    pendingDeleteRecord = rec;
    if (deleteModalDesc) {
      deleteModalDesc.textContent = `Tem certeza que deseja excluir permanentemente a pré-consulta de "${rec.nome_completo}"? Essa ação não pode ser desfeita.`;
    }
    confirmDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = "Confirmar exclusão";
    cancelDeleteBtn.disabled = false;
    deleteModal?.classList.remove("hidden");
  }

  function closeDeleteModal() {
    pendingDeleteRecord = null;
    deleteModal?.classList.add("hidden");
  }

  cancelDeleteBtn?.addEventListener("click", closeDeleteModal);

  deleteModal?.addEventListener("click", (e) => {
    if (e.target === deleteModal && !confirmDeleteBtn.disabled) {
      closeDeleteModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && deleteModal && !deleteModal.classList.contains("hidden") && !confirmDeleteBtn.disabled) {
      closeDeleteModal();
    }
  });

  confirmDeleteBtn?.addEventListener("click", async () => {
    if (!pendingDeleteRecord || !db) return;

    const targetRec = pendingDeleteRecord;
    confirmDeleteBtn.disabled = true;
    cancelDeleteBtn.disabled = true;
    confirmDeleteBtn.textContent = "Excluindo...";

    const { error } = await db
      .from("pre_consultas")
      .delete()
      .eq("id", targetRec.id);

    if (error) {
      confirmDeleteBtn.disabled = false;
      cancelDeleteBtn.disabled = false;
      confirmDeleteBtn.textContent = "Confirmar exclusão";
      closeDeleteModal();
      showNotice("error", "Não foi possível excluir a ficha. Verifique a política DELETE no Supabase.");
      return;
    }

    allRecords = allRecords.filter((item) => item.id !== targetRec.id);
    if (selectedId === targetRec.id) {
      selectedId = allRecords.length > 0 ? allRecords[0].id : null;
    }

    closeDeleteModal();
    showNotice("success", `Pré-consulta de "${targetRec.nome_completo}" excluída com sucesso.`);
    renderList();
    renderDetail();
  });

  function setAuthState(session) {
    if (session?.user) {
      loginView.classList.add("hidden");
      dashboardView.classList.remove("hidden");
      logoutBtn.classList.remove("hidden");
      sessionUserLabel.textContent = `Sessão autenticada: ${session.user.email}`;
      loadRecords();
    } else {
      loginView.classList.remove("hidden");
      dashboardView.classList.add("hidden");
      logoutBtn.classList.add("hidden");
      allRecords = [];
      selectedId = null;
      closeDeleteModal();
    }
  }

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");

    if (!db) {
      loginError.textContent = "Configure URL e Anon Key do Supabase em js/config.js.";
      loginError.classList.remove("hidden");
      return;
    }

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const submitBtn = document.getElementById("loginSubmit");

    submitBtn.disabled = true;
    submitBtn.textContent = "Entrando...";

    const { error } = await db.auth.signInWithPassword({ email, password });

    submitBtn.disabled = false;
    submitBtn.textContent = "Entrar";

    if (error) {
      loginError.textContent = "Credenciais inválidas ou usuário sem permissão.";
      loginError.classList.remove("hidden");
    }
  });

  logoutBtn?.addEventListener("click", async () => {
    if (db) await db.auth.signOut();
  });

  async function loadRecords() {
    if (!db) return;
    recordsList.innerHTML = `<p class="muted-empty">Carregando fichas...</p>`;

    const { data, error } = await db
      .from("pre_consultas")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      showNotice("error", "Erro ao carregar fichas. Verifique as políticas RLS no Supabase.");
      recordsList.innerHTML = `<p class="muted-empty">Falha ao carregar.</p>`;
      return;
    }

    allRecords = data || [];
    if (!allRecords.some((r) => r.id === selectedId)) {
      selectedId = allRecords.length > 0 ? allRecords[0].id : null;
    }
    renderList();
    renderDetail();
  }

  function getFilteredRecords() {
    const term = (searchInput?.value || "").trim().toLowerCase();
    const status = statusFilter?.value || "todos";

    return allRecords.filter((rec) => {
      const matchesName = !term || (rec.nome_completo || "").toLowerCase().includes(term);
      const matchesStatus = status === "todos" || rec.status_validacao === status;
      return matchesName && matchesStatus;
    });
  }

  function renderList() {
    const filtered = getFilteredRecords();
    recordsCount.textContent = String(filtered.length);

    if (filtered.length === 0) {
      recordsList.innerHTML = `<p class="muted-empty">Nenhuma ficha encontrada.</p>`;
      return;
    }

    recordsList.innerHTML = filtered
      .map((rec) => {
        const active = rec.id === selectedId ? "active" : "";
        const badgeClass = rec.status_validacao === "validado" ? "validado" : "pendente";
        return `
          <button type="button" class="record-item ${active}" data-id="${escapeHtml(rec.id)}">
            <div class="record-top">
              <span class="record-name">${escapeHtml(rec.nome_completo)}</span>
              <span class="badge ${badgeClass}">${escapeHtml(rec.status_validacao)}</span>
            </div>
            <div class="record-meta">Enviado: ${formatDateTimeBr(rec.created_at)} · Nasc.: ${formatDateBr(rec.data_nascimento)}</div>
          </button>
        `;
      })
      .join("");

    recordsList.querySelectorAll(".record-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedId = btn.dataset.id;
        renderList();
        renderDetail();
      });
    });
  }

  function formatArrayWithOther(arr, otherText) {
    const items = Array.isArray(arr) ? [...arr] : [];
    if (otherText) {
      items.push(`Detalhe: ${otherText}`);
    }
    return items.length ? items.join(", ") : "Não informado";
  }

  function formatAllergy(rec) {
    if (!rec.q03_alergia) return "Não informado";
    if (rec.q03_alergia === "Sim") {
      return rec.q03_alergia_detalhe
        ? `Sim — ${rec.q03_alergia_detalhe}`
        : "Sim (detalhes não informados)";
    }
    return "Não";
  }

    function loadLogoDataUrl(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const baseW = img.naturalWidth || 36;
          const baseH = img.naturalHeight || 54;
          const scale = Math.max(8, 360 / baseW);
          const w = Math.round(baseW * scale);
          const h = Math.round(baseH * scale);

          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");

          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          resolve({
            dataUrl: canvas.toDataURL("image/jpeg", 0.95),
            format: "JPEG"
          });
        } catch (err) {
          console.warn("Falha ao converter logo no canvas:", err);
          resolve(null);
        }
      };
      img.onerror = (err) => {
        console.warn("Falha ao carregar imagem da logo:", src, err);
        resolve(null);
      };
      img.src = `${src}?v=${Date.now()}`;
    });
  }

  async function downloadRecordPdf(rec) {
    if (!window.jspdf?.jsPDF) {
      showNotice("error", "Biblioteca jsPDF não carregada. Verifique se o script CDN carregou.");
      return null;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;
    let y = 16;

    // Cabeçalho com logo sem borda + marca DERMA A
    // Cabeçalho sem assimetria: base da logo (logoY + logoH) alinhada exatamente à linha inferior do texto (subY)
    const logoAsset = await loadLogoDataUrl(LOGO_PATH);

    const subY = 24;
    const titleY = subY - 5.5;
    const logoH = 13.5;
    const logoW = 9; 
    const logoY = subY - logoH + 2;

    let textStartX = margin;

    if (logoAsset?.dataUrl) {
      try {
        doc.addImage(logoAsset.dataUrl, logoAsset.format, margin, logoY, logoW, logoH);
        textStartX = margin + logoW + 3;
      } catch (imgErr) {
        console.warn("Erro ao inserir imagem no jsPDF, seguindo sem logo:", imgErr);
      }
    }

    // Linha superior: título da marca e "Pré consulta"
    doc.setFont("times", "bold");
    doc.setFontSize(14.5);
    doc.setTextColor(42, 37, 32);
    doc.text("D E R M A   A", textStartX, titleY);
    doc.text("Pré consulta", pageWidth - margin, titleY, { align: "right" });

    // Linha inferior do texto: mesma base da logo (subY)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(133, 101, 54);
    doc.text("M E D I C I N E  &  A E S T H E T I C S", textStartX, subY);

    // Linha dourada logo abaixo da base alinhada
    y = subY + 4;
    doc.setDrawColor(158, 123, 71);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    // Bloco de identificação do paciente
    const boxHeight = 17.5;
    const colNascX = margin + contentWidth * 0.58;
    const colEnvX = margin + contentWidth * 0.77;

    // Fundo marfim suave sem contorno pesado
    doc.setFillColor(251, 249, 244);
    doc.rect(margin, y, contentWidth, boxHeight, "F");

    // Filete dourado vertical na borda esquerda
    doc.setFillColor(158, 123, 71);
    doc.rect(margin, y, 1.1, boxHeight, "F");

    // Divisórias verticais discretas entre colunas
    doc.setDrawColor(228, 219, 203);
    doc.setLineWidth(0.25);
    doc.line(colNascX - 3, y + 3, colNascX - 3, y + boxHeight - 3);
    doc.line(colEnvX - 3, y + 3, colEnvX - 3, y + boxHeight - 3);

    // Rótulos superiores em uppercase discreto
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(133, 101, 54);
    doc.text("PACIENTE", margin + 5, y + 5.5);
    doc.text("NASCIMENTO", colNascX, y + 5.5);
    doc.text("ENVIADO EM", colEnvX, y + 5.5);

    // Valores do paciente
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.8);
    doc.setTextColor(42, 37, 32);
    const maxNomeWidth = (colNascX - 5) - (margin + 5);
    const nomeTruncado = doc.splitTextToSize(String(rec.nome_completo || "—"), maxNomeWidth)[0];
    doc.text(nomeTruncado, margin + 5, y + 12.2);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(65, 58, 50);
    doc.text(formatDateBr(rec.data_nascimento), colNascX, y + 12.2);
    doc.text(formatDateTimeBr(rec.created_at), colEnvX, y + 12.2);

    y += boxHeight + 6.5;

    // Perguntas 01 a 09
    const sections = [
      {
        q: "01. Qual o principal motivo da sua consulta?",
        a: formatArrayWithOther(rec.q01_motivo, rec.q01_outros)
      },
      {
        q: "02. Possui alguma doença ou condição de saúde?",
        a: formatArrayWithOther(rec.q02_saude, rec.q02_outras)
      },
      {
        q: "03. Possui alguma alergia?",
        a: formatAllergy(rec)
      },
      {
        q: "04. Faz uso de algum medicamento?",
        a: formatArrayWithOther(rec.q04_medicamentos, rec.q04_outros)
      },
      {
        q: "05. Já realizou algum procedimento estético?",
        a: formatArrayWithOther(rec.q05_procedimentos, rec.q05_outros)
      },
      {
        q: "06. Apresenta alguma das condições abaixo?",
        a: formatArrayWithOther(rec.q06_condicoes, null)
      },
      {
        q: "07. Quais são seus hábitos?",
        a: formatArrayWithOther(rec.q07_habitos, rec.q07_outros)
      },
      {
        q: "08. O que mais incomoda você atualmente e o que gostaria de melhorar?",
        a: rec.q08_incomodo || "Não informado"
      },
      {
        q: "09. Existe alguma outra informação importante que gostaria de compartilhar com sua médica?",
        a: rec.q09_informacoes || "Nenhuma informação adicional"
      }
    ];

    for (const sec of sections) {
      const qLines = doc.splitTextToSize(String(sec.q), contentWidth);
      const aLines = doc.splitTextToSize(String(sec.a), contentWidth);
      const blockHeight = qLines.length * 4.5 + aLines.length * 4.3 + 5;

      if (y + blockHeight > pageHeight - 18) {
        doc.addPage();
        y = 18;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(42, 37, 32);
      doc.text(qLines, margin, y);
      y += qLines.length * 4.5;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(74, 67, 60);
      doc.text(aLines, margin, y);
      y += aLines.length * 4.3 + 2;

      doc.setDrawColor(235, 228, 214);
      doc.setLineWidth(0.25);
      doc.line(margin, y, pageWidth - margin, y);
      y += 4.5;
    }

    // Rodapé apenas com status de validação
    const footerY = pageHeight - 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120, 110, 98);
    doc.text(
      `Status: ${rec.status_validacao === "validado" ? "Validada" : "Pendente"}`,
      pageWidth - margin,
      footerY,
      { align: "right" }
    );

    const safePatient = sanitizeFilenamePart(rec.nome_completo);
    const dateSlug = formatDateForFilename(rec.created_at);
    const fileName = `${safePatient}_preconsulta_${dateSlug}.pdf`;

    doc.save(fileName);
    return fileName;
  }

  function renderDetail() {
    const rec = allRecords.find((r) => r.id === selectedId);
    if (!rec) {
      detailPanel.innerHTML = `<p class="muted-empty">Selecione uma ficha à esquerda para revisar, validar ou baixar em PDF.</p>`;
      return;
    }

    const isValidated = rec.status_validacao === "validado";
    const q01 = formatArrayWithOther(rec.q01_motivo, rec.q01_outros);
    const q02 = formatArrayWithOther(rec.q02_saude, rec.q02_outras);
    const q03 = formatAllergy(rec);
    const q04 = formatArrayWithOther(rec.q04_medicamentos, rec.q04_outros);
    const q05 = formatArrayWithOther(rec.q05_procedimentos, rec.q05_outros);
    const q06 = formatArrayWithOther(rec.q06_condicoes, null);
    const q07 = formatArrayWithOther(rec.q07_habitos, rec.q07_outros);
    const q08 = rec.q08_incomodo || "Não informado";
    const q09 = rec.q09_informacoes || "Nenhuma informação adicional";

    detailPanel.innerHTML = `
      <div class="detail-actions">
        <button type="button" id="toggleValidacaoBtn" class="btn ${isValidated ? "btn-secondary" : "btn-primary"}">
          ${isValidated ? "Marcar como pendente" : "Validar ficha"}
        </button>
        <button type="button" id="downloadPdfBtn" class="btn btn-primary">
          <span class="btn-spinner hidden" id="pdfSpinner" aria-hidden="true"></span>
          <span id="pdfBtnLabel">Baixar PDF</span>
        </button>
        <button type="button" id="deleteRecordBtn" class="btn btn-danger">
          Excluir ficha
        </button>
      </div>

      <div class="detail-summary-grid">
        <div class="summary-box">
          <span class="summary-label">Nome completo</span>
          <strong>${escapeHtml(rec.nome_completo)}</strong>
        </div>
        <div class="summary-box">
          <span class="summary-label">Status de validação</span>
          <span class="badge ${isValidated ? "validado" : "pendente"}">${escapeHtml(rec.status_validacao)}</span>
        </div>
        <div class="summary-box">
          <span class="summary-label">Data de nascimento</span>
          ${formatDateBr(rec.data_nascimento)}
        </div>
        <div class="summary-box">
          <span class="summary-label">Enviado em</span>
          ${formatDateTimeBr(rec.created_at)}
        </div>
      </div>

      <div class="qa-list">
        <div class="qa-row"><div class="qa-q">01. Qual o principal motivo da sua consulta?</div><div class="qa-a">${escapeHtml(q01)}</div></div>
        <div class="qa-row"><div class="qa-q">02. Possui alguma doença ou condição de saúde?</div><div class="qa-a">${escapeHtml(q02)}</div></div>
        <div class="qa-row"><div class="qa-q">03. Possui alguma alergia?</div><div class="qa-a">${escapeHtml(q03)}</div></div>
        <div class="qa-row"><div class="qa-q">04. Faz uso de algum medicamento?</div><div class="qa-a">${escapeHtml(q04)}</div></div>
        <div class="qa-row"><div class="qa-q">05. Já realizou algum procedimento estético?</div><div class="qa-a">${escapeHtml(q05)}</div></div>
        <div class="qa-row"><div class="qa-q">06. Apresenta alguma das condições abaixo?</div><div class="qa-a">${escapeHtml(q06)}</div></div>
        <div class="qa-row"><div class="qa-q">07. Quais são seus hábitos?</div><div class="qa-a">${escapeHtml(q07)}</div></div>
        <div class="qa-row"><div class="qa-q">08. O que mais incomoda você atualmente e o que gostaria de melhorar?</div><div class="qa-a">${escapeHtml(q08)}</div></div>
        <div class="qa-row"><div class="qa-q">09. Existe alguma outra informação importante que gostaria de compartilhar com sua médica?</div><div class="qa-a">${escapeHtml(q09)}</div></div>
      </div>
    `;

    document.getElementById("toggleValidacaoBtn")?.addEventListener("click", async () => {
      const nextStatus = isValidated ? "pendente" : "validado";
      const { error } = await db
        .from("pre_consultas")
        .update({
          status_validacao: nextStatus,
          validado_em: nextStatus === "validado" ? new Date().toISOString() : null
        })
        .eq("id", rec.id);

      if (error) {
        showNotice("error", "Não foi possível atualizar o status de validação.");
        return;
      }

      rec.status_validacao = nextStatus;
      showNotice("success", `Ficha marcada como "${nextStatus}".`);
      renderList();
      renderDetail();
    });

    document.getElementById("downloadPdfBtn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const spinner = document.getElementById("pdfSpinner");
      const label = document.getElementById("pdfBtnLabel");

      btn.disabled = true;
      spinner?.classList.remove("hidden");
      if (label) label.textContent = "Gerando PDF...";

      try {
        await new Promise((r) => setTimeout(r, 250));
        const savedName = await downloadRecordPdf(rec);
        if (savedName) {
          spinner?.classList.add("hidden");
          if (label) label.textContent = "PDF baixado ✓";
          showNotice("success", `PDF baixado com sucesso: ${savedName}`);
          setTimeout(() => {
            if (document.body.contains(btn)) {
              btn.disabled = false;
              if (label) label.textContent = "Baixar PDF";
            }
          }, 2200);
        } else {
          btn.disabled = false;
          spinner?.classList.add("hidden");
          if (label) label.textContent = "Baixar PDF";
        }
      } catch (err) {
        console.error("Erro ao gerar PDF:", err);
        btn.disabled = false;
        spinner?.classList.add("hidden");
        if (label) label.textContent = "Baixar PDF";
        showNotice("error", "Falha ao gerar o PDF.");
      }
    });

    document.getElementById("deleteRecordBtn")?.addEventListener("click", () => {
      openDeleteModal(rec);
    });
  }

  searchInput?.addEventListener("input", renderList);
  statusFilter?.addEventListener("change", renderList);
  refreshBtn?.addEventListener("click", loadRecords);

  if (!db) {
    showNotice(
      "error",
      "Supabase não configurado em js/config.js. Preencha supabaseUrl e supabaseAnonKey para autenticar e carregar fichas."
    );
  } else {
    db.auth.onAuthStateChange((_event, session) => {
      setAuthState(session);
    });
    db.auth.getSession().then(({ data }) => {
      setAuthState(data.session);
    });
  }
})();
