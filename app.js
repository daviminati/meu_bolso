(() => {
  "use strict";

  const STORAGE_KEY = "meu_bolso_data_v1";

  const MONTH_NAMES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  const MONTH_SHORT = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez"
  ];

  const COLOR_PALETTE = [
    "#10b981", "#059669", "#0ea5e9", "#3b82f6", "#6366f1",
    "#8b5cf6", "#ec4899", "#f43f5e", "#ef4444", "#f97316",
    "#f59e0b", "#14b8a6"
  ];

  const DEFAULT_CATEGORIES = [
    { id: "cat_food", name: "Alimentação", type: "expense", icon: "🍔", color: "#f97316", budget: 0 },
    { id: "cat_home", name: "Moradia", type: "expense", icon: "🏠", color: "#3b82f6", budget: 0 },
    { id: "cat_transport", name: "Transporte", type: "expense", icon: "🚗", color: "#0ea5e9", budget: 0 },
    { id: "cat_health", name: "Saúde", type: "expense", icon: "💊", color: "#ec4899", budget: 0 },
    { id: "cat_leisure", name: "Lazer", type: "expense", icon: "🎉", color: "#8b5cf6", budget: 0 },
    { id: "cat_shopping", name: "Compras", type: "expense", icon: "🛍️", color: "#f43f5e", budget: 0 },
    { id: "cat_subs", name: "Assinaturas", type: "expense", icon: "📱", color: "#06b6d4", budget: 0 },
    { id: "cat_edu", name: "Educação", type: "expense", icon: "📚", color: "#14b8a6", budget: 0 },
    { id: "cat_other_exp", name: "Outros gastos", type: "expense", icon: "📦", color: "#f59e0b", budget: 0 },
    { id: "cat_salary", name: "Salário", type: "income", icon: "💼", color: "#059669", budget: 0 },
    { id: "cat_extra", name: "Renda extra", type: "income", icon: "✨", color: "#10b981", budget: 0 },
    { id: "cat_other_inc", name: "Outras receitas", type: "income", icon: "💰", color: "#14b8a6", budget: 0 }
  ];

  function defaultState() {
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    return {
      version: 1,
      transactions: [],
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      settings: {
        overallBudget: 0,
        alertThreshold: 80,
        theme: prefersDark ? "dark" : "light"
      }
    };
  }

  let state = loadState();
  const today = new Date();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth(); // 0..11
  let currentView = "dashboard";
  let txModalType = "expense";
  let selectedCatColor = COLOR_PALETTE[0];

  // ---------- Storage ----------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const base = defaultState();
      if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
        parsed.categories = base.categories;
      }
      if (!Array.isArray(parsed.transactions)) parsed.transactions = [];
      parsed.settings = {
        ...base.settings,
        ...(parsed.settings || {})
      };
      return parsed;
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast("Não foi possível salvar", "O armazenamento local do navegador parece estar cheio ou bloqueado.", "danger");
    }
  }

  // ---------- Helpers ----------
  const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  function formatBRL(value) {
    const num = Number(value) || 0;
    return brlFmt.format(num);
  }

  function formatCompactBRL(value) {
    const n = Number(value) || 0;
    if (Math.abs(n) >= 1000) {
      return "R$ " + (n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "k";
    }
    return "R$ " + Math.round(n).toLocaleString("pt-BR");
  }

  function parseBRLInput(raw) {
    if (typeof raw !== "string") return Number(raw) || 0;
    let s = raw.trim().replace(/[R$\s]/g, "");
    if (!s) return 0;
    if (s.includes(",") && s.includes(".")) {
      if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
        s = s.replace(/\./g, "").replace(",", ".");
      } else {
        s = s.replace(/,/g, "");
      }
    } else if (s.includes(",")) {
      s = s.replace(",", ".");
    }
    const n = parseFloat(s);
    return Number.isFinite(n) ? Math.max(0, Math.round(n * 100) / 100) : NaN;
  }

  function formatInputAmount(num) {
    if (!num) return "";
    return Number(num).toFixed(2).replace(".", ",");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function monthKey(year, month) {
    return `${year}-${String(month + 1).padStart(2, "0")}`;
  }

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatDateBR(iso) {
    if (!iso || iso.length < 10) return "";
    const [y, m, d] = iso.slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  }

  function getCategory(id) {
    return state.categories.find((c) => c.id === id) || {
      id: "unknown",
      name: "Sem categoria",
      type: "expense",
      icon: "📌",
      color: "#6b7280",
      budget: 0
    };
  }

  function getMonthTransactions(year, month) {
    const key = monthKey(year, month);
    return state.transactions.filter((t) => (t.date || "").startsWith(key));
  }

  function getSpentByCategory(year, month, excludeTxId = null) {
    const map = {};
    for (const tx of getMonthTransactions(year, month)) {
      if (tx.type !== "expense") continue;
      if (excludeTxId && tx.id === excludeTxId) continue;
      map[tx.categoryId] = (map[tx.categoryId] || 0) + Number(tx.amount || 0);
    }
    return map;
  }

  function getRemainingDaysInViewMonth() {
    const now = new Date();
    const lastDay = new Date(viewYear, viewMonth + 1, 0).getDate();
    if (viewYear === now.getFullYear() && viewMonth === now.getMonth()) {
      return Math.max(1, lastDay - now.getDate() + 1);
    }
    if (viewYear > now.getFullYear() || (viewYear === now.getFullYear() && viewMonth > now.getMonth())) {
      return lastDay;
    }
    return 0; // mês passado
  }

  function getBudgetStatus(spent, limit) {
    if (!limit || limit <= 0) return { level: "none", pct: 0 };
    const pct = (spent / limit) * 100;
    const threshold = Number(state.settings.alertThreshold) || 80;
    if (pct >= 100) return { level: "danger", pct };
    if (pct >= threshold) return { level: "warn", pct };
    return { level: "ok", pct };
  }

  function computeAlerts(year, month) {
    const txs = getMonthTransactions(year, month);
    const totalExpense = txs.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0);
    const spentMap = getSpentByCategory(year, month);
    const alerts = [];

    const overall = Number(state.settings.overallBudget) || 0;
    if (overall > 0) {
      const st = getBudgetStatus(totalExpense, overall);
      if (st.level === "danger") {
        alerts.push({
          level: "danger",
          title: `Orçamento geral ultrapassado (${Math.round(st.pct)}%)`,
          message: `Você gastou ${formatBRL(totalExpense)} de ${formatBRL(overall)} — excedeu ${formatBRL(totalExpense - overall)}.`
        });
      } else if (st.level === "warn") {
        alerts.push({
          level: "warn",
          title: `Atenção ao orçamento geral (${Math.round(st.pct)}%)`,
          message: `Restam apenas ${formatBRL(overall - totalExpense)} para o restante do mês.`
        });
      }
    }

    const catAlerts = [];
    for (const cat of state.categories) {
      if (cat.type !== "expense" || !cat.budget || cat.budget <= 0) continue;
      const spent = spentMap[cat.id] || 0;
      const st = getBudgetStatus(spent, cat.budget);
      if (st.level === "danger") {
        catAlerts.push({
          level: "danger",
          pct: st.pct,
          title: `${cat.icon} ${cat.name} estourou o limite (${Math.round(st.pct)}%)`,
          message: `Gasto: ${formatBRL(spent)} de ${formatBRL(cat.budget)} (excedeu ${formatBRL(spent - cat.budget)}).`
        });
      } else if (st.level === "warn") {
        catAlerts.push({
          level: "warn",
          pct: st.pct,
          title: `${cat.icon} ${cat.name} está perto do limite (${Math.round(st.pct)}%)`,
          message: `Gasto: ${formatBRL(spent)} de ${formatBRL(cat.budget)}. Restam ${formatBRL(cat.budget - spent)}.`
        });
      }
    }

    catAlerts.sort((a, b) => b.pct - a.pct);
    return [...alerts, ...catAlerts];
  }

  // ---------- Theme ----------
  function applyTheme() {
    const isDark = state.settings.theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    const icon = isDark ? "☀️" : "🌙";
    const label = isDark ? "Modo claro" : "Modo escuro";
    document.getElementById("themeIconSidebar").textContent = icon;
    document.getElementById("themeLabelSidebar").textContent = label;
    document.getElementById("themeIconMobile").textContent = icon;
  }

  function toggleTheme() {
    state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
    saveState();
    applyTheme();
  }

  // ---------- Navigation ----------
  const VIEW_TITLES = {
    dashboard: "Visão Geral",
    transactions: "Lançamentos",
    budgets: "Orçamento e Limites",
    settings: "Ajustes e Backup"
  };

  function switchView(view) {
    if (!VIEW_TITLES[view]) return;
    currentView = view;
    document.querySelectorAll(".view").forEach((el) => el.classList.toggle("active", el.id === `view-${view}`));
    document.querySelectorAll("[data-view]").forEach((btn) => btn.classList.toggle("active", btn.dataset.view === view));
    document.getElementById("pageTitle").textContent = VIEW_TITLES[view];
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---------- Toasts ----------
  function showToast(title, message = "", level = "info") {
    const container = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = `toast ${level === "warn" ? "warn" : level === "danger" ? "danger" : ""}`;
    el.innerHTML = `<strong>${escapeHtml(title)}</strong>${message ? `<span>${escapeHtml(message)}</span>` : ""}`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "opacity 0.2s ease, transform 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, level === "danger" ? 5500 : 3800);
  }

  // ---------- Modals ----------
  function openModal(id) {
    document.getElementById(id).hidden = false;
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
  }

  // ---------- Rendering ----------
  function render() {
    document.getElementById("currentMonthBtn").textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
    const alerts = computeAlerts(viewYear, viewMonth);
    updateAlertBadges(alerts.length);

    if (currentView === "dashboard") renderDashboard(alerts);
    if (currentView === "transactions") renderTransactions();
    if (currentView === "budgets") renderBudgets();
    if (currentView === "settings") renderSettings();
  }

  function updateAlertBadges(count) {
    const side = document.getElementById("alertBadgeSidebar");
    const mob = document.getElementById("alertBadgeMobile");
    if (count > 0) {
      side.hidden = false;
      side.textContent = String(count);
      mob.hidden = false;
    } else {
      side.hidden = true;
      mob.hidden = true;
    }
  }

  function renderDashboard(alerts) {
    const txs = getMonthTransactions(viewYear, viewMonth);
    const incomes = txs.filter((t) => t.type === "income");
    const expenses = txs.filter((t) => t.type === "expense");
    const totalIncome = incomes.reduce((s, t) => s + Number(t.amount || 0), 0);
    const totalExpense = expenses.reduce((s, t) => s + Number(t.amount || 0), 0);
    const balance = totalIncome - totalExpense;

    // Alerts stack
    const alertsWrap = document.getElementById("dashboardAlerts");
    const visibleAlerts = alerts.slice(0, 4);
    const extraAlerts = alerts.length - visibleAlerts.length;
    alertsWrap.innerHTML = visibleAlerts.map((a) => `
      <div class="alert-banner ${a.level}">
        <span class="alert-icon" aria-hidden="true">${a.level === "danger" ? "🚨" : "⚠️"}</span>
        <div class="alert-body">
          <strong>${escapeHtml(a.title)}</strong>
          <span>${escapeHtml(a.message)}</span>
        </div>
        <button class="btn btn-ghost btn-sm" data-goto="budgets" type="button">Ver</button>
      </div>
    `).join("") + (extraAlerts > 0 ? `
      <div class="alert-banner warn" style="padding:9px 16px;font-size:12.5px;">
        <span class="alert-icon" aria-hidden="true">📌</span>
        <div class="alert-body"><span>+ ${extraAlerts} ${extraAlerts === 1 ? "outro alerta" : "outros alertas"} de limite neste mês.</span></div>
        <button class="btn btn-ghost btn-sm" data-goto="budgets" type="button">Ver todos</button>
      </div>
    ` : "");

    // KPIs
    const balEl = document.getElementById("kpiBalance");
    balEl.textContent = formatBRL(balance);
    balEl.className = "kpi-value " + (balance > 0 ? "text-income" : balance < 0 ? "text-expense" : "");
    const pill = document.getElementById("balanceStatusPill");
    if (balance > 0) {
      pill.textContent = "No azul";
      pill.className = "kpi-pill pos";
    } else if (balance < 0) {
      pill.textContent = "No vermelho";
      pill.className = "kpi-pill neg";
    } else {
      pill.textContent = "Neutro";
      pill.className = "kpi-pill";
    }
    document.getElementById("kpiBalanceSub").textContent =
      totalIncome > 0
        ? `Você guardou ${Math.max(0, Math.round(((totalIncome - totalExpense) / totalIncome) * 100))}% das receitas`
        : "Receitas menos despesas";

    document.getElementById("kpiIncome").textContent = formatBRL(totalIncome);
    document.getElementById("kpiIncomeCount").textContent = `${incomes.length} ${incomes.length === 1 ? "lançamento" : "lançamentos"}`;
    document.getElementById("kpiExpense").textContent = formatBRL(totalExpense);
    document.getElementById("kpiExpenseCount").textContent = `${expenses.length} ${expenses.length === 1 ? "lançamento" : "lançamentos"}`;

    const overall = Number(state.settings.overallBudget) || 0;
    const sumCatLimits = state.categories
      .filter((c) => c.type === "expense" && c.budget > 0)
      .reduce((s, c) => s + Number(c.budget), 0);
    const refBudget = overall > 0 ? overall : sumCatLimits;

    const pctEl = document.getElementById("kpiBudgetPct");
    const barEl = document.getElementById("kpiBudgetBar");
    const subEl = document.getElementById("kpiBudgetSub");

    if (refBudget > 0) {
      const st = getBudgetStatus(totalExpense, refBudget);
      pctEl.textContent = `${Math.round(st.pct)}%`;
      barEl.style.width = `${Math.min(100, st.pct)}%`;
      barEl.className = `progress-fill ${st.level === "danger" ? "danger" : st.level === "warn" ? "warn" : ""}`;
      const diff = refBudget - totalExpense;
      subEl.textContent = diff >= 0
        ? `Restam ${formatBRL(diff)} de ${formatBRL(refBudget)}`
        : `Excedeu ${formatBRL(Math.abs(diff))} do teto`;
    } else {
      pctEl.textContent = "—";
      barEl.style.width = "0%";
      barEl.className = "progress-fill";
      subEl.textContent = "Defina um limite em Orçamento";
    }

    renderDonutChart(expenses, totalExpense);
    renderBudgetPreview();
    renderRecentTransactions(txs);
    renderTrendChart();
  }

  function renderDonutChart(expenses, totalExpense) {
    const wrap = document.getElementById("categoryDonutWrap");
    if (expenses.length === 0 || totalExpense <= 0) {
      wrap.innerHTML = `
        <div class="empty-state" style="width:100%">
          <div class="empty-state-icon">📊</div>
          <strong>Sem despesas neste mês</strong>
          <p>Registre seus primeiros gastos para ver para onde o dinheiro está indo.</p>
          <div class="empty-state-actions">
            <button class="btn btn-primary btn-sm" data-open-tx="expense" type="button">+ Registrar gasto</button>
          </div>
        </div>
      `;
      return;
    }

    const byCat = {};
    for (const tx of expenses) {
      byCat[tx.categoryId] = (byCat[tx.categoryId] || 0) + Number(tx.amount || 0);
    }
    const items = Object.entries(byCat)
      .map(([catId, value]) => ({ cat: getCategory(catId), value }))
      .sort((a, b) => b.value - a.value);

    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    const segments = items.map((item) => {
      const frac = item.value / totalExpense;
      const len = Math.max(0, frac * circumference);
      const seg = `<circle cx="84" cy="84" r="${radius}" fill="none" stroke="${escapeHtml(item.cat.color)}" stroke-width="22" stroke-dasharray="${len.toFixed(2)} ${circumference.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 84 84)" />`;
      offset += len;
      return seg;
    }).join("");

    const topItems = items.slice(0, 6);
    const extraCount = items.length - topItems.length;

    wrap.innerHTML = `
      <div class="donut-svg-wrap">
        <svg viewBox="0 0 168 168" width="168" height="168" role="img" aria-label="Gráfico de despesas por categoria">
          <circle cx="84" cy="84" r="${radius}" fill="none" stroke="var(--surface-alt)" stroke-width="22" />
          ${segments}
        </svg>
        <div class="donut-center">
          <span class="donut-center-label">Total gasto</span>
          <span class="donut-center-val">${escapeHtml(formatCompactBRL(totalExpense))}</span>
        </div>
      </div>
      <div class="donut-legend">
        ${topItems.map((item) => {
          const pct = Math.round((item.value / totalExpense) * 100);
          return `
            <div class="legend-row">
              <div class="legend-left">
                <span class="legend-swatch" style="background:${escapeHtml(item.cat.color)}"></span>
                <span class="legend-name">${escapeHtml(item.cat.icon)} ${escapeHtml(item.cat.name)}</span>
              </div>
              <div class="legend-right">
                <span class="legend-val">${escapeHtml(formatBRL(item.value))}</span>
                <span class="legend-pct">${pct}%</span>
              </div>
            </div>
          `;
        }).join("")}
        ${extraCount > 0 ? `<div class="legend-row" style="color:var(--text-muted);font-size:12px;">+ ${extraCount} outra(s) categoria(s)</div>` : ""}
      </div>
    `;
  }

  function renderBudgetPreview() {
    const wrap = document.getElementById("dashboardBudgetPreview");
    const spentMap = getSpentByCategory(viewYear, viewMonth);
    const withBudget = state.categories
      .filter((c) => c.type === "expense" && Number(c.budget) > 0)
      .map((c) => {
        const spent = spentMap[c.id] || 0;
        const st = getBudgetStatus(spent, c.budget);
        return { cat: c, spent, ...st };
      })
      .sort((a, b) => b.pct - a.pct);

    if (withBudget.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🎯</div>
          <strong>Nenhum limite configurado</strong>
          <p>Defina tetos para categorias como Alimentação ou Lazer e receba alertas antes de passar do ponto.</p>
          <div class="empty-state-actions">
            <button class="btn btn-primary btn-sm" data-goto="budgets" type="button">Configurar limites</button>
          </div>
        </div>
      `;
      return;
    }

    wrap.innerHTML = withBudget.slice(0, 5).map((item) => {
      const cls = item.level === "danger" ? "danger" : item.level === "warn" ? "warn" : "";
      return `
        <div class="bp-item">
          <div class="bp-top">
            <span class="bp-name">${escapeHtml(item.cat.icon)} ${escapeHtml(item.cat.name)}</span>
            <span class="bp-nums"><strong>${escapeHtml(formatBRL(item.spent))}</strong> / ${escapeHtml(formatBRL(item.cat.budget))} (${Math.round(item.pct)}%)</span>
          </div>
          <div class="progress-track sm">
            <div class="progress-fill ${cls}" style="width:${Math.min(100, item.pct)}%"></div>
          </div>
        </div>
      `;
    }).join("");
  }

  function renderRecentTransactions(txs) {
    const wrap = document.getElementById("recentTxList");
    const sorted = [...txs].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0));

    if (sorted.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🧾</div>
          <strong>Nenhum lançamento ainda</strong>
          <p>Comece anotando uma receita ou despesa de hoje — leva só alguns segundos.</p>
          <div class="empty-state-actions">
            <button class="btn btn-primary btn-sm" data-open-tx="expense" type="button">+ Novo lançamento</button>
            <button class="btn btn-secondary btn-sm" id="btnQuickSample" type="button">Ver exemplo</button>
          </div>
        </div>
      `;
      return;
    }

    wrap.innerHTML = sorted.slice(0, 6).map((tx) => txRowHTML(tx, true)).join("");
  }

  function renderTrendChart() {
    const wrap = document.getElementById("trendChartWrap");
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - i, 1);
      const txs = getMonthTransactions(d.getFullYear(), d.getMonth());
      const inc = txs.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount || 0), 0);
      const exp = txs.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0);
      months.push({ label: MONTH_SHORT[d.getMonth()], inc, exp });
    }

    const maxVal = Math.max(100, ...months.flatMap((m) => [m.inc, m.exp]));
    const W = 420;
    const H = 160;
    const padB = 26;
    const padT = 14;
    const plotH = H - padB - padT;
    const groupW = W / months.length;
    const barW = 17;
    const gap = 5;

    const gridLines = [0, 0.5, 1].map((f) => {
      const y = padT + plotH * (1 - f);
      return `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="var(--border)" stroke-dasharray="${f === 0 ? "0" : "3 4"}" stroke-width="1" />`;
    }).join("");

    const bars = months.map((m, idx) => {
      const cx = idx * groupW + groupW / 2;
      const incH = Math.max(m.inc > 0 ? 3 : 0, (m.inc / maxVal) * plotH);
      const expH = Math.max(m.exp > 0 ? 3 : 0, (m.exp / maxVal) * plotH);
      const isLast = idx === months.length - 1;
      return `
        <g>
          <rect x="${cx - barW - gap / 2}" y="${padT + plotH - incH}" width="${barW}" height="${incH}" rx="4" fill="var(--income)" opacity="${isLast ? 1 : 0.78}">
            <title>${escapeHtml(m.label)} — Receitas: ${escapeHtml(formatBRL(m.inc))}</title>
          </rect>
          <rect x="${cx + gap / 2}" y="${padT + plotH - expH}" width="${barW}" height="${expH}" rx="4" fill="var(--expense)" opacity="${isLast ? 1 : 0.78}">
            <title>${escapeHtml(m.label)} — Despesas: ${escapeHtml(formatBRL(m.exp))}</title>
          </rect>
          <text x="${cx}" y="${H - 6}" text-anchor="middle" fill="${isLast ? "var(--text)" : "var(--text-muted)"}" font-size="11.5" font-weight="${isLast ? 700 : 500}">${escapeHtml(m.label)}</text>
        </g>
      `;
    }).join("");

    wrap.innerHTML = `
      <div class="trend-legend">
        <span><i class="kpi-dot dot-income"></i> Receitas</span>
        <span><i class="kpi-dot dot-expense"></i> Despesas</span>
        <span style="margin-left:auto;font-size:11.5px;">Topo: ${escapeHtml(formatCompactBRL(maxVal))}</span>
      </div>
      <svg class="trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Evolução dos últimos 6 meses">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function txRowHTML(tx, compact = false) {
    const cat = getCategory(tx.categoryId);
    const isInc = tx.type === "income";
    const bgTint = `${cat.color}22`;
    return `
      <div class="tx-row" data-edit-tx="${escapeHtml(tx.id)}">
        <div class="tx-icon" style="background:${escapeHtml(bgTint)}">${escapeHtml(cat.icon)}</div>
        <div class="tx-main">
          <div class="tx-title">${escapeHtml(tx.description)}</div>
          <div class="tx-meta">
            <span>${escapeHtml(cat.name)}</span>
            <span>•</span>
            <span>${escapeHtml(formatDateBR(tx.date))}</span>
            ${tx.note && !compact ? `<span>•</span><span>${escapeHtml(tx.note)}</span>` : ""}
          </div>
        </div>
        <div class="tx-amount ${isInc ? "text-income" : "text-expense"}">
          ${isInc ? "+" : "−"} ${escapeHtml(formatBRL(tx.amount))}
        </div>
        ${!compact ? `
          <div class="tx-actions">
            <button class="icon-btn" data-delete-tx="${escapeHtml(tx.id)}" type="button" title="Excluir" aria-label="Excluir lançamento">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
            </button>
          </div>
        ` : ""}
      </div>
    `;
  }

  function renderTransactions() {
    // Populate category filter while preserving value
    const catSelect = document.getElementById("filterCategory");
    const prevCat = catSelect.value || "all";
    catSelect.innerHTML = `<option value="all">Todas as categorias</option>` +
      state.categories.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</option>`).join("");
    catSelect.value = state.categories.some((c) => c.id === prevCat) ? prevCat : "all";

    const q = document.getElementById("filterSearch").value.trim().toLowerCase();
    const type = document.getElementById("filterType").value;
    const catFilter = catSelect.value;
    const sort = document.getElementById("filterSort").value;

    let list = getMonthTransactions(viewYear, viewMonth);
    if (type !== "all") list = list.filter((t) => t.type === type);
    if (catFilter !== "all") list = list.filter((t) => t.categoryId === catFilter);
    if (q) {
      list = list.filter((t) =>
        (t.description || "").toLowerCase().includes(q) ||
        (t.note || "").toLowerCase().includes(q) ||
        getCategory(t.categoryId).name.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sort === "date-asc") return (a.date || "").localeCompare(b.date || "");
      if (sort === "amount-desc") return Number(b.amount) - Number(a.amount);
      if (sort === "amount-asc") return Number(a.amount) - Number(b.amount);
      return (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0);
    });

    const inc = list.filter((t) => t.type === "income").reduce((s, t) => s + Number(t.amount || 0), 0);
    const exp = list.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0);

    document.getElementById("filteredSummaryText").textContent =
      `${list.length} ${list.length === 1 ? "lançamento encontrado" : "lançamentos encontrados"} em ${MONTH_NAMES[viewMonth]}`;
    document.getElementById("filteredSummaryTotals").innerHTML =
      `<span class="text-income">+ ${escapeHtml(formatBRL(inc))}</span> &nbsp;|&nbsp; <span class="text-expense">− ${escapeHtml(formatBRL(exp))}</span>`;

    const wrap = document.getElementById("allTxList");
    if (list.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <strong>Nenhum lançamento encontrado</strong>
          <p>Ajuste os filtros acima ou adicione um novo lançamento neste mês.</p>
          <div class="empty-state-actions">
            <button class="btn btn-primary btn-sm" data-open-tx="expense" type="button">+ Novo lançamento</button>
          </div>
        </div>
      `;
      return;
    }

    wrap.innerHTML = list.map((tx) => txRowHTML(tx, false)).join("");
  }

  function renderBudgets() {
    const txs = getMonthTransactions(viewYear, viewMonth);
    const totalExpense = txs.filter((t) => t.type === "expense").reduce((s, t) => s + Number(t.amount || 0), 0);
    const spentMap = getSpentByCategory(viewYear, viewMonth);
    const overall = Number(state.settings.overallBudget) || 0;
    const expenseCats = state.categories.filter((c) => c.type === "expense");
    const catLimitSum = expenseCats.reduce((s, c) => s + Number(c.budget || 0), 0);
    const threshold = Number(state.settings.alertThreshold) || 80;
    const daysLeft = getRemainingDaysInViewMonth();

    document.getElementById("budgetThresholdHint").textContent =
      `Alertas automáticos quando uma categoria atingir ${threshold}% ou ultrapassar 100% do limite.`;

    const titleEl = document.getElementById("overallBudgetTitle");
    const subEl = document.getElementById("overallBudgetSub");
    const barEl = document.getElementById("overallBudgetBar");
    const remEl = document.getElementById("overallRemaining");
    const dailyEl = document.getElementById("overallDaily");

    document.getElementById("overallSpent").textContent = formatBRL(totalExpense);
    document.getElementById("categoriesLimitSum").textContent = formatBRL(catLimitSum);

    if (overall > 0) {
      const st = getBudgetStatus(totalExpense, overall);
      const rem = overall - totalExpense;
      titleEl.textContent = `${formatBRL(overall)} / mês`;
      barEl.style.width = `${Math.min(100, st.pct)}%`;
      barEl.className = `progress-fill ${st.level === "danger" ? "danger" : st.level === "warn" ? "warn" : ""}`;

      if (st.level === "danger") {
        subEl.textContent = `Você ultrapassou seu teto mensal em ${formatBRL(Math.abs(rem))} (${Math.round(st.pct)}%).`;
        remEl.textContent = `− ${formatBRL(Math.abs(rem))}`;
        remEl.className = "text-expense";
        dailyEl.textContent = "R$ 0,00";
      } else {
        subEl.textContent = `Você usou ${Math.round(st.pct)}% do seu teto mensal.` + (st.level === "warn" ? " Atenção ao ritmo de gastos!" : " Bom controle!");
        remEl.textContent = formatBRL(rem);
        remEl.className = st.level === "warn" ? "text-warn" : "text-income";
        dailyEl.textContent = daysLeft > 0 ? formatBRL(rem / daysLeft) : "Mês encerrado";
      }
    } else {
      titleEl.textContent = "Defina seu limite mensal";
      subEl.textContent = "Estabeleça um teto geral para saber exatamente quanto ainda pode gastar por dia.";
      barEl.style.width = "0%";
      barEl.className = "progress-fill";
      remEl.textContent = "—";
      remEl.className = "";
      dailyEl.textContent = "—";
    }

    const grid = document.getElementById("budgetCategoriesGrid");
    grid.innerHTML = expenseCats.map((cat) => {
      const spent = spentMap[cat.id] || 0;
      const limit = Number(cat.budget) || 0;
      const st = getBudgetStatus(spent, limit);

      let statusLabel = "Sem limite definido";
      if (limit > 0) {
        if (st.level === "danger") statusLabel = `🚨 Estourou (${Math.round(st.pct)}%)`;
        else if (st.level === "warn") statusLabel = `⚠️ Atenção (${Math.round(st.pct)}%)`;
        else statusLabel = `✅ Dentro do limite (${Math.round(st.pct)}%)`;
      }

      const footLeft = limit > 0
        ? (spent <= limit ? `Restam ${formatBRL(limit - spent)}` : `Excedeu ${formatBRL(spent - limit)}`)
        : "Clique em Definir limite";

      const dailyHint = limit > 0 && spent < limit && daysLeft > 0
        ? `${formatBRL((limit - spent) / daysLeft)}/dia`
        : "";

      return `
        <article class="card budget-card ${st.level === "warn" ? "status-warn" : st.level === "danger" ? "status-danger" : ""}">
          <div class="bc-head">
            <div class="bc-title-wrap">
              <div class="bc-icon" style="background:${escapeHtml(cat.color)}22">${escapeHtml(cat.icon)}</div>
              <div style="min-width:0">
                <div class="bc-name">${escapeHtml(cat.name)}</div>
                <span class="bc-status-tag ${st.level}">${escapeHtml(statusLabel)}</span>
              </div>
            </div>
            <button class="btn btn-secondary btn-sm" data-edit-limit="${escapeHtml(cat.id)}" type="button">
              ${limit > 0 ? "Editar" : "Definir limite"}
            </button>
          </div>
          <div class="bc-amounts">
            <span class="bc-spent">${escapeHtml(formatBRL(spent))}</span>
            <span class="bc-limit">${limit > 0 ? `de ${escapeHtml(formatBRL(limit))}` : "sem teto"}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${st.level === "danger" ? "danger" : st.level === "warn" ? "warn" : ""}" style="width:${limit > 0 ? Math.min(100, st.pct) : 0}%"></div>
          </div>
          <div class="bc-foot">
            <span>${escapeHtml(footLeft)}</span>
            <span style="color:var(--text-muted)">${escapeHtml(dailyHint)}</span>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderSettings() {
    const threshold = Number(state.settings.alertThreshold) || 80;
    document.getElementById("settingThreshold").value = String(threshold);
    document.getElementById("settingThresholdVal").textContent = `${threshold}%`;

    const list = document.getElementById("settingsCategoriesList");
    list.innerHTML = state.categories.map((cat) => `
      <button class="cat-chip" data-edit-cat="${escapeHtml(cat.id)}" type="button" title="Editar categoria">
        <span class="cat-chip-type" style="background:${cat.type === "income" ? "var(--income)" : "var(--expense)"}"></span>
        <span>${escapeHtml(cat.icon)} ${escapeHtml(cat.name)}</span>
      </button>
    `).join("");
  }

  // ---------- Transaction Modal ----------
  function populateTxCategoryOptions(selectedId = null) {
    const select = document.getElementById("txCategory");
    const cats = state.categories.filter((c) => c.type === txModalType);
    if (cats.length === 0) {
      select.innerHTML = `<option value="">Nenhuma categoria disponível</option>`;
      return;
    }
    select.innerHTML = cats.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</option>`).join("");
    if (selectedId && cats.some((c) => c.id === selectedId)) {
      select.value = selectedId;
    }
  }

  function setTxModalType(type, selectedCatId = null) {
    txModalType = type;
    document.querySelectorAll("[data-tx-type]").forEach((btn) => {
      const isActive = btn.dataset.txType === type;
      btn.classList.remove("active-expense", "active-income");
      if (isActive) btn.classList.add(type === "income" ? "active-income" : "active-expense");
    });
    populateTxCategoryOptions(selectedCatId);
    updateTxBudgetPreview();
  }

  function openNewTxModal(type = "expense") {
    document.getElementById("txModalTitle").textContent = "Novo lançamento";
    document.getElementById("txId").value = "";
    document.getElementById("txAmount").value = "";
    document.getElementById("txDescription").value = "";
    document.getElementById("txNote").value = "";
    document.getElementById("btnDeleteTxInModal").hidden = true;

    const now = new Date();
    const defaultDate = (viewYear === now.getFullYear() && viewMonth === now.getMonth())
      ? toISODate(now)
      : toISODate(new Date(viewYear, viewMonth, 1));
    document.getElementById("txDate").value = defaultDate;

    setTxModalType(type);
    openModal("txModal");
    setTimeout(() => document.getElementById("txAmount").focus(), 60);
  }

  function openEditTxModal(txId) {
    const tx = state.transactions.find((t) => t.id === txId);
    if (!tx) return;
    document.getElementById("txModalTitle").textContent = "Editar lançamento";
    document.getElementById("txId").value = tx.id;
    document.getElementById("txAmount").value = formatInputAmount(tx.amount);
    document.getElementById("txDescription").value = tx.description || "";
    document.getElementById("txDate").value = tx.date || toISODate(new Date());
    document.getElementById("txNote").value = tx.note || "";
    document.getElementById("btnDeleteTxInModal").hidden = false;
    setTxModalType(tx.type, tx.categoryId);
    openModal("txModal");
  }

  function updateTxBudgetPreview() {
    const box = document.getElementById("txBudgetPreview");
    if (txModalType !== "expense") {
      box.hidden = true;
      return;
    }
    const catId = document.getElementById("txCategory").value;
    const cat = state.categories.find((c) => c.id === catId);
    if (!cat || !cat.budget || cat.budget <= 0) {
      box.hidden = true;
      return;
    }
    const dateVal = document.getElementById("txDate").value;
    let y = viewYear;
    let m = viewMonth;
    if (dateVal && dateVal.length >= 7) {
      y = parseInt(dateVal.slice(0, 4), 10);
      m = parseInt(dateVal.slice(5, 7), 10) - 1;
    }
    const editId = document.getElementById("txId").value || null;
    const alreadySpent = getSpentByCategory(y, m, editId)[catId] || 0;
    const amount = parseBRLInput(document.getElementById("txAmount").value);
    const added = Number.isFinite(amount) ? amount : 0;
    const projected = alreadySpent + added;
    const st = getBudgetStatus(projected, cat.budget);

    box.hidden = false;
    box.className = `tx-budget-preview ${st.level === "danger" ? "danger" : st.level === "warn" ? "warn" : ""}`;
    if (st.level === "danger") {
      box.innerHTML = `🚨 Com este gasto, <strong>${escapeHtml(cat.name)}</strong> vai para <strong>${formatBRL(projected)}</strong> de ${formatBRL(cat.budget)} (${Math.round(st.pct)}% — excede ${formatBRL(projected - cat.budget)}).`;
    } else if (st.level === "warn") {
      box.innerHTML = `⚠️ Com este gasto, <strong>${escapeHtml(cat.name)}</strong> chegará a <strong>${Math.round(st.pct)}%</strong> do limite (${formatBRL(cat.budget - projected)} restantes).`;
    } else {
      box.innerHTML = `Limite de <strong>${escapeHtml(cat.name)}</strong>: ficará em ${formatBRL(projected)} de ${formatBRL(cat.budget)} (${Math.round(st.pct)}%).`;
    }
  }

  function handleSaveTx(e) {
    e.preventDefault();
    const amount = parseBRLInput(document.getElementById("txAmount").value);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Valor inválido", "Informe um valor maior que R$ 0,00.", "warn");
      document.getElementById("txAmount").focus();
      return;
    }
    const description = document.getElementById("txDescription").value.trim();
    const categoryId = document.getElementById("txCategory").value;
    const date = document.getElementById("txDate").value;
    const note = document.getElementById("txNote").value.trim();
    const editId = document.getElementById("txId").value;

    if (!description || !categoryId || !date) {
      showToast("Campos obrigatórios", "Preencha descrição, categoria e data.", "warn");
      return;
    }

    if (editId) {
      const idx = state.transactions.findIndex((t) => t.id === editId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          type: txModalType,
          amount,
          description,
          categoryId,
          date,
          note
        };
      }
    } else {
      state.transactions.push({
        id: uid("tx"),
        type: txModalType,
        amount,
        description,
        categoryId,
        date,
        note,
        createdAt: Date.now()
      });
    }

    // Navigate view month if saved date is in another month
    const ty = parseInt(date.slice(0, 4), 10);
    const tm = parseInt(date.slice(5, 7), 10) - 1;
    viewYear = ty;
    viewMonth = tm;

    saveState();
    closeModal("txModal");
    render();

    // Instant budget alert toast for expenses
    if (txModalType === "expense") {
      const cat = getCategory(categoryId);
      const spent = getSpentByCategory(ty, tm)[categoryId] || 0;
      const overall = Number(state.settings.overallBudget) || 0;
      const monthExp = getMonthTransactions(ty, tm)
        .filter((t) => t.type === "expense")
        .reduce((s, t) => s + Number(t.amount || 0), 0);

      if (cat.budget > 0) {
        const st = getBudgetStatus(spent, cat.budget);
        if (st.level === "danger") {
          showToast(`🚨 Limite de ${cat.name} ultrapassado!`, `Você gastou ${formatBRL(spent)} de ${formatBRL(cat.budget)} (${Math.round(st.pct)}%).`, "danger");
          return;
        } else if (st.level === "warn") {
          showToast(`⚠️ Atenção em ${cat.name}`, `Você atingiu ${Math.round(st.pct)}% do limite. Restam ${formatBRL(cat.budget - spent)}.`, "warn");
          return;
        }
      }

      if (overall > 0) {
        const ost = getBudgetStatus(monthExp, overall);
        if (ost.level === "danger") {
          showToast("🚨 Orçamento mensal ultrapassado!", `Total gasto: ${formatBRL(monthExp)} de ${formatBRL(overall)}.`, "danger");
          return;
        } else if (ost.level === "warn") {
          showToast("⚠️ Perto do teto mensal", `Você já usou ${Math.round(ost.pct)}% do orçamento do mês.`, "warn");
          return;
        }
      }
    }

    showToast(editId ? "Lançamento atualizado" : "Lançamento salvo!", `${description} — ${formatBRL(amount)}`);
  }

  function deleteTransaction(txId) {
    const tx = state.transactions.find((t) => t.id === txId);
    if (!tx) return;
    if (!confirm(`Excluir "${tx.description}" (${formatBRL(tx.amount)})?`)) return;
    state.transactions = state.transactions.filter((t) => t.id !== txId);
    saveState();
    closeModal("txModal");
    render();
    showToast("Lançamento excluído", tx.description);
  }

  // ---------- Budget & Category Modals ----------
  function openOverallBudgetModal() {
    document.getElementById("overallBudgetInput").value = formatInputAmount(state.settings.overallBudget);
    openModal("overallBudgetModal");
    setTimeout(() => document.getElementById("overallBudgetInput").focus(), 60);
  }

  function openCatLimitModal(catId) {
    const cat = state.categories.find((c) => c.id === catId);
    if (!cat) return;
    document.getElementById("catLimitId").value = cat.id;
    document.getElementById("catLimitTitle").textContent = `${cat.icon} Limite: ${cat.name}`;
    document.getElementById("catLimitDesc").textContent =
      `Defina quanto quer gastar no máximo por mês em "${cat.name}". Use 0 ou vazio para remover o limite.`;
    document.getElementById("catLimitInput").value = formatInputAmount(cat.budget);
    openModal("catLimitModal");
    setTimeout(() => document.getElementById("catLimitInput").focus(), 60);
  }

  function renderColorSwatches() {
    const wrap = document.getElementById("catColorSwatches");
    wrap.innerHTML = COLOR_PALETTE.map((c) => `
      <button type="button" class="swatch-btn ${selectedCatColor === c ? "selected" : ""}" data-color="${c}" style="background:${c}" aria-label="Cor ${c}"></button>
    `).join("");
  }

  function openNewCategoryModal() {
    document.getElementById("catModalTitle").textContent = "Nova categoria";
    document.getElementById("catId").value = "";
    document.getElementById("catName").value = "";
    document.getElementById("catType").value = "expense";
    document.getElementById("catType").disabled = false;
    document.getElementById("catIcon").value = "📌";
    document.getElementById("catInitialBudget").value = "";
    document.getElementById("catBudgetFieldWrap").hidden = false;
    document.getElementById("btnDeleteCategory").hidden = true;
    selectedCatColor = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)];
    renderColorSwatches();
    openModal("categoryModal");
    setTimeout(() => document.getElementById("catName").focus(), 60);
  }

  function openEditCategoryModal(catId) {
    const cat = state.categories.find((c) => c.id === catId);
    if (!cat) return;
    document.getElementById("catModalTitle").textContent = "Editar categoria";
    document.getElementById("catId").value = cat.id;
    document.getElementById("catName").value = cat.name;
    document.getElementById("catType").value = cat.type;
    document.getElementById("catType").disabled = true;
    document.getElementById("catIcon").value = cat.icon || "📌";
    document.getElementById("catInitialBudget").value = formatInputAmount(cat.budget);
    document.getElementById("catBudgetFieldWrap").hidden = cat.type !== "expense";
    document.getElementById("btnDeleteCategory").hidden = false;
    selectedCatColor = cat.color || COLOR_PALETTE[0];
    renderColorSwatches();
    openModal("categoryModal");
  }

  // ---------- Backup / Export / Sample Data ----------
  function exportJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    downloadBlob(blob, `meu-bolso-backup-${toISODate(new Date())}.json`);
    showToast("Backup baixado!", "Guarde o arquivo JSON em um lugar seguro.");
  }

  function importJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
          throw new Error("Formato inválido");
        }
        state = {
          version: 1,
          transactions: parsed.transactions,
          categories: parsed.categories,
          settings: { ...defaultState().settings, ...(parsed.settings || {}) }
        };
        saveState();
        applyTheme();
        render();
        showToast("Backup restaurado!", `${state.transactions.length} lançamentos importados.`);
      } catch {
        showToast("Erro ao importar", "O arquivo selecionado não é um backup válido do Meu Bolso.", "danger");
      }
    };
    reader.readAsText(file);
  }

  function exportCSV() {
    if (state.transactions.length === 0) {
      showToast("Nada para exportar", "Ainda não há lançamentos cadastrados.", "warn");
      return;
    }
    const header = ["Data", "Tipo", "Categoria", "Descrição", "Valor (R$)", "Observação"];
    const rows = [...state.transactions]
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .map((tx) => {
        const cat = getCategory(tx.categoryId);
        const cells = [
          formatDateBR(tx.date),
          tx.type === "income" ? "Receita" : "Despesa",
          cat.name,
          tx.description || "",
          Number(tx.amount || 0).toFixed(2).replace(".", ","),
          tx.note || ""
        ];
        return cells.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";");
      });
    const csv = "\uFEFF" + [header.join(";"), ...rows].join("\r\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `meu-bolso-lancamentos-${toISODate(new Date())}.csv`);
    showToast("CSV exportado!", "Você pode abrir o arquivo diretamente no Excel ou Planilhas Google.");
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function loadSampleData() {
    if (state.transactions.length > 0 && !confirm("Isso vai adicionar dados de exemplo ao seu aplicativo. Deseja continuar?")) {
      return;
    }
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const mk = (offsetMonths, day) => {
      const last = new Date(y, m + offsetMonths + 1, 0).getDate();
      const d = new Date(y, m + offsetMonths, Math.min(day, last));
      return toISODate(d);
    };

    // Set helpful sample budgets
    const sampleBudgets = {
      cat_food: 900,
      cat_home: 1600,
      cat_transport: 450,
      cat_leisure: 400,
      cat_shopping: 350,
      cat_subs: 150
    };
    state.categories.forEach((c) => {
      if (sampleBudgets[c.id] !== undefined) c.budget = sampleBudgets[c.id];
    });
    state.settings.overallBudget = 4000;

    const samples = [
      { type: "income", categoryId: "cat_salary", description: "Salário mensal", amount: 5200, date: mk(0, 5), note: "Depósito em conta" },
      { type: "income", categoryId: "cat_extra", description: "Projeto freelance", amount: 650, date: mk(0, 12), note: "Pix recebido" },
      { type: "expense", categoryId: "cat_home", description: "Aluguel + condomínio", amount: 1550, date: mk(0, 6), note: "Débito automático" },
      { type: "expense", categoryId: "cat_food", description: "Supermercado do mês", amount: 540.90, date: mk(0, 7), note: "" },
      { type: "expense", categoryId: "cat_food", description: "Restaurantes e delivery", amount: 245.50, date: mk(0, 14), note: "" },
      { type: "expense", categoryId: "cat_transport", description: "Combustível", amount: 220, date: mk(0, 8), note: "" },
      { type: "expense", categoryId: "cat_transport", description: "Uber / transporte", amount: 85.40, date: mk(0, 15), note: "" },
      { type: "expense", categoryId: "cat_subs", description: "Streaming e celular", amount: 139.90, date: mk(0, 10), note: "" },
      { type: "expense", categoryId: "cat_leisure", description: "Cinema e jantar", amount: 260, date: mk(0, 11), note: "" },
      { type: "expense", categoryId: "cat_leisure", description: "Show no fim de semana", amount: 190, date: mk(0, 16), note: "" },
      { type: "expense", categoryId: "cat_shopping", description: "Roupas", amount: 299.90, date: mk(0, 13), note: "" },
      // Mês anterior
      { type: "income", categoryId: "cat_salary", description: "Salário mensal", amount: 5200, date: mk(-1, 5), note: "" },
      { type: "expense", categoryId: "cat_home", description: "Aluguel + condomínio", amount: 1550, date: mk(-1, 6), note: "" },
      { type: "expense", categoryId: "cat_food", description: "Mercado e refeições", amount: 820, date: mk(-1, 14), note: "" },
      { type: "expense", categoryId: "cat_transport", description: "Transporte", amount: 310, date: mk(-1, 18), note: "" },
      { type: "expense", categoryId: "cat_leisure", description: "Passeios", amount: 340, date: mk(-1, 22), note: "" },
      // 2 meses atrás
      { type: "income", categoryId: "cat_salary", description: "Salário mensal", amount: 5200, date: mk(-2, 5), note: "" },
      { type: "expense", categoryId: "cat_home", description: "Aluguel + condomínio", amount: 1550, date: mk(-2, 6), note: "" },
      { type: "expense", categoryId: "cat_food", description: "Alimentação", amount: 760, date: mk(-2, 16), note: "" },
      { type: "expense", categoryId: "cat_shopping", description: "Presentes", amount: 420, date: mk(-2, 20), note: "" }
    ];

    for (const s of samples) {
      state.transactions.push({ id: uid("tx"), ...s, createdAt: Date.now() });
    }
    viewYear = y;
    viewMonth = m;
    saveState();
    render();
    showToast("Dados de exemplo carregados!", "Explore os gráficos e os alertas de limite na Visão Geral e em Orçamento.");
  }

  function resetAllData() {
    if (!confirm("Tem certeza que deseja apagar TODOS os lançamentos, limites e configurações?")) return;
    if (!confirm("Essa ação não pode ser desfeita (faça um backup antes se quiser). Apagar tudo?")) return;
    const theme = state.settings.theme;
    state = defaultState();
    state.settings.theme = theme;
    saveState();
    render();
    showToast("Tudo limpo!", "Você pode começar do zero.");
  }

  // ---------- Event Binding ----------
  function bindEvents() {
    // Navigation
    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    // Delegate clicks
    document.addEventListener("click", (e) => {
      const goto = e.target.closest("[data-goto]");
      if (goto) {
        switchView(goto.dataset.goto);
        return;
      }

      const openTx = e.target.closest("[data-open-tx]");
      if (openTx) {
        openNewTxModal(openTx.dataset.openTx || "expense");
        return;
      }

      const delTx = e.target.closest("[data-delete-tx]");
      if (delTx) {
        e.stopPropagation();
        deleteTransaction(delTx.dataset.deleteTx);
        return;
      }

      const editTx = e.target.closest("[data-edit-tx]");
      if (editTx) {
        openEditTxModal(editTx.dataset.editTx);
        return;
      }

      const editLimit = e.target.closest("[data-edit-limit]");
      if (editLimit) {
        openCatLimitModal(editLimit.dataset.editLimit);
        return;
      }

      const editCat = e.target.closest("[data-edit-cat]");
      if (editCat) {
        openEditCategoryModal(editCat.dataset.editCat);
        return;
      }

      const swatch = e.target.closest("[data-color]");
      if (swatch) {
        selectedCatColor = swatch.dataset.color;
        renderColorSwatches();
        return;
      }

      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) {
        closeModal(closeBtn.dataset.closeModal);
        return;
      }

      if (e.target.id === "btnQuickSample") {
        loadSampleData();
        return;
      }
    });

    // Close modals clicking backdrop or Escape
    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not([hidden])").forEach((m) => (m.hidden = true));
      }
    });

    // Month switcher
    document.getElementById("prevMonthBtn").addEventListener("click", () => {
      viewMonth--;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear--;
      }
      render();
    });
    document.getElementById("nextMonthBtn").addEventListener("click", () => {
      viewMonth++;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear++;
      }
      render();
    });
    document.getElementById("currentMonthBtn").addEventListener("click", () => {
      const now = new Date();
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
      render();
    });

    // New transaction buttons
    document.getElementById("btnNewTxSidebar").addEventListener("click", () => openNewTxModal("expense"));
    document.getElementById("btnNewTxFab").addEventListener("click", () => openNewTxModal("expense"));

    // Theme toggles
    document.getElementById("themeToggleSidebar").addEventListener("click", toggleTheme);
    document.getElementById("themeToggleMobile").addEventListener("click", toggleTheme);
    document.getElementById("btnToggleThemeSettings").addEventListener("click", toggleTheme);

    // Transaction Modal
    document.querySelectorAll("[data-tx-type]").forEach((btn) => {
      btn.addEventListener("click", () => setTxModalType(btn.dataset.txType));
    });
    document.getElementById("txAmount").addEventListener("input", updateTxBudgetPreview);
    document.getElementById("txCategory").addEventListener("change", updateTxBudgetPreview);
    document.getElementById("txDate").addEventListener("change", updateTxBudgetPreview);
    document.getElementById("txForm").addEventListener("submit", handleSaveTx);
    document.getElementById("btnDeleteTxInModal").addEventListener("click", () => {
      const id = document.getElementById("txId").value;
      if (id) deleteTransaction(id);
    });

    // Filters
    ["filterSearch", "filterType", "filterCategory", "filterSort"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderTransactions);
      document.getElementById(id).addEventListener("change", renderTransactions);
    });

    // Overall budget
    document.getElementById("btnEditOverallBudget").addEventListener("click", openOverallBudgetModal);
    document.getElementById("overallBudgetForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = parseBRLInput(document.getElementById("overallBudgetInput").value);
      if (!Number.isFinite(val)) {
        showToast("Valor inválido", "Informe um número válido.", "warn");
        return;
      }
      state.settings.overallBudget = val;
      saveState();
      closeModal("overallBudgetModal");
      render();
      showToast(val > 0 ? "Teto mensal definido!" : "Teto mensal removido", val > 0 ? formatBRL(val) : "");
    });

    // Category budget quick edit
    document.getElementById("catLimitForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("catLimitId").value;
      const val = parseBRLInput(document.getElementById("catLimitInput").value);
      if (!Number.isFinite(val)) {
        showToast("Valor inválido", "Informe um número válido.", "warn");
        return;
      }
      const cat = state.categories.find((c) => c.id === id);
      if (cat) {
        cat.budget = val;
        saveState();
        closeModal("catLimitModal");
        render();
        showToast(val > 0 ? `Limite de ${cat.name} salvo!` : `Limite de ${cat.name} removido`, val > 0 ? formatBRL(val) : "");
      }
    });

    // New/Edit Category
    document.getElementById("btnNewCategory").addEventListener("click", openNewCategoryModal);
    document.getElementById("btnNewCategorySettings").addEventListener("click", openNewCategoryModal);
    document.getElementById("catType").addEventListener("change", (e) => {
      document.getElementById("catBudgetFieldWrap").hidden = e.target.value !== "expense";
    });
    document.getElementById("categoryForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("catId").value;
      const name = document.getElementById("catName").value.trim();
      const type = document.getElementById("catType").value;
      const icon = (document.getElementById("catIcon").value || "📌").trim() || "📌";
      const budget = type === "expense" ? parseBRLInput(document.getElementById("catInitialBudget").value) : 0;

      if (!name) return;
      if (!Number.isFinite(budget)) {
        showToast("Limite inválido", "Use um valor numérico válido.", "warn");
        return;
      }

      if (id) {
        const cat = state.categories.find((c) => c.id === id);
        if (cat) {
          cat.name = name;
          cat.icon = icon;
          cat.color = selectedCatColor;
          if (cat.type === "expense") cat.budget = budget;
        }
      } else {
        state.categories.push({
          id: uid("cat"),
          name,
          type,
          icon,
          color: selectedCatColor,
          budget
        });
      }

      saveState();
      closeModal("categoryModal");
      render();
      showToast(id ? "Categoria atualizada" : "Categoria criada!", name);
    });

    document.getElementById("btnDeleteCategory").addEventListener("click", () => {
      const id = document.getElementById("catId").value;
      const cat = state.categories.find((c) => c.id === id);
      if (!cat) return;
      const sameTypeCount = state.categories.filter((c) => c.type === cat.type).length;
      if (sameTypeCount <= 1) {
        showToast("Não permitido", "Mantenha pelo menos uma categoria desse tipo.", "warn");
        return;
      }
      const inUse = state.transactions.filter((t) => t.categoryId === id).length;
      const msg = inUse > 0
        ? `Excluir "${cat.name}"? Os ${inUse} lançamentos dela ficarão marcados como "Sem categoria".`
        : `Excluir a categoria "${cat.name}"?`;
      if (!confirm(msg)) return;
      state.categories = state.categories.filter((c) => c.id !== id);
      saveState();
      closeModal("categoryModal");
      render();
      showToast("Categoria excluída", cat.name);
    });

    // Settings
    document.getElementById("settingThreshold").addEventListener("input", (e) => {
      const val = Number(e.target.value);
      document.getElementById("settingThresholdVal").textContent = `${val}%`;
      state.settings.alertThreshold = val;
      saveState();
      updateAlertBadges(computeAlerts(viewYear, viewMonth).length);
    });

    document.getElementById("btnExportJson").addEventListener("click", exportJSON);
    document.getElementById("inputImportJson").addEventListener("change", (e) => {
      importJSON(e.target.files[0]);
      e.target.value = "";
    });
    document.getElementById("btnExportCsv").addEventListener("click", exportCSV);
    document.getElementById("btnLoadSample").addEventListener("click", loadSampleData);
    document.getElementById("btnResetAll").addEventListener("click", resetAllData);
  }

  // ---------- Init ----------
  applyTheme();
  bindEvents();
  render();

  // ---------- PWA Service Worker & Install Prompt ----------
  let deferredInstallPrompt = null;
  const installBtns = [
    document.getElementById("btnInstallAppSidebar"),
    document.getElementById("btnInstallAppSettings")
  ].filter(Boolean);

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtns.forEach((btn) => (btn.hidden = false));
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installBtns.forEach((btn) => (btn.hidden = true));
    showToast("Meu Bolso instalado!", "Agora você pode abrir direto pela tela inicial ou Área de Trabalho.");
  });

  installBtns.forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtns.forEach((b) => (b.hidden = true));
    });
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();
