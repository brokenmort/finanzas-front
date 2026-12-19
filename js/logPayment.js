// logPayment.js
// Misma lógica que logIncome.js pero usando EGRESOS FIJOS.

document.addEventListener("DOMContentLoaded", async () => {

  // =========================
  // 0) AUTH
  // =========================
  const token = sessionStorage.getItem("authToken");
  if (!token) {
    window.location.href = "index.html";
    return;
  }

  // =========================
  // 1) API BASE
  // =========================
  const API_BASE =
    typeof window.API_BASE === "string" && window.API_BASE
      ? window.API_BASE
      : window.location.origin;

  // =========================
  // 2) DOM
  // =========================
  const nameEl = document.getElementById("displayName");
  const iconEl = document.getElementById("baseProfileIcon");
  const imgEl = document.getElementById("baseProfileImage");

  const expenseSelect = document.getElementById("expense");
  const amountInput = document.getElementById("amount");
  const dateInput = document.getElementById("date");

  const historyBody = document.getElementById("historyBody");

  const filterExpense = document.getElementById("exp");
  const filterDate = document.getElementById("filterDate");

  const logButton = document.querySelector(".log-button");
  const logForm = document.querySelector(".log-form");
  const historyTable = document.querySelector(".history-table");

  const historyBtn = document.getElementById("history");
  const logDetailsBtn = document.getElementById("logDetails");
  const logDetailsSelect = document.getElementById("logDetailsSelect");

  const saveBtn = document.getElementById("save-btn");
  const confirmModal = document.getElementById("confirmModal");
  const successModal = document.getElementById("successModal");
  const confirmChangesBtn = document.getElementById("confirmChangesBtn");
  const cancelChangesBtn = document.getElementById("cancelChangesBtn");
  const successOkBtn = document.getElementById("successOkBtn");

  const searchBtn = document.getElementById("search-btn");

  // =========================
  // HELPERS
  // =========================
  const showIconFallback = () => {
    if (imgEl) imgEl.style.display = "none";
    if (iconEl) iconEl.style.display = "block";
  };

  const resolveImageUrl = (raw) => {
    if (!raw) return null;
    const s = String(raw).trim();
    if (!s) return null;

    if (/^https?:\/\//i.test(s)) return s;

    const path = s.startsWith("/") ? s : `/${s}`;
    return `${API_BASE}${path}`;
  };

  async function authFetch(url, options = {}) {
    const resp = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
        ...(options.headers || {}),
      },
    });

    if (resp.status === 401) {
      sessionStorage.clear();
      window.location.href = "index.html";
      throw new Error("No autorizado");
    }

    return resp;
  }

  async function discoverOnce(key, candidates) {
    const cached = sessionStorage.getItem(key);
    if (cached) return cached;

    for (const url of candidates) {
      try {
        const r = await authFetch(url);
        if (r.ok) {
          sessionStorage.setItem(key, url);
          return url;
        }
      } catch {}
    }

    return candidates[0];
  }

  async function fetchMe() {
    const candidates = [
      `${API_BASE}/api/auth/me/`,
      `${API_BASE}/api/users/me/`,
      `${API_BASE}/api/me/`,
      `${API_BASE}/api/user/me/`,
    ];

    const meUrl = await discoverOnce("endpoint_me", candidates);
    const res = await authFetch(meUrl);

    if (!res.ok) throw new Error("No autorizado");
    return res.json();
  }

  // =========================
  // USER DATA
  // =========================
  try {
    const me = await fetchMe();

    if (nameEl)
      nameEl.textContent =
        me.first_name || me.email || "Usuario";

    const url = resolveImageUrl(me.profile_image);

    if (url && imgEl && iconEl) {
      imgEl.onload = () => {
        imgEl.style.display = "block";
        iconEl.style.display = "none";
      };

      imgEl.onerror = showIconFallback;
      imgEl.src = url + `?t=${Date.now()}`;
    } else {
      showIconFallback();
    }
  } catch {
    return;
  }

  // =========================
  // DEFAULT DATE
  // =========================
  if (dateInput)
    dateInput.value = new Date().toISOString().split("T")[0];

  // =========================
  // LOAD EGRESOS FIJOS
  // =========================
  let egresosFijos = [];

  try {
    const res = await authFetch(`${API_BASE}/api/EgresosFijos/`);

    if (res.ok) {
      const payload = await res.json();
      egresosFijos = Array.isArray(payload) ? payload : (payload.results || []);

      if (expenseSelect) {
        expenseSelect.innerHTML =
          '<option value="">-- Select --</option>';

        egresosFijos.forEach((e) => {
          const opt = document.createElement("option");
          opt.value = e.id;
          opt.textContent = `${e.name} (${e.period || "-"})`;
          opt.dataset.quantity = e.quantity;
          expenseSelect.appendChild(opt);
        });
      }

      if (filterExpense) {
        filterExpense.innerHTML =
          '<option value="">-- All --</option>';

        [...new Set(egresosFijos.map(e => e.name))]
          .forEach((name) => {
            const opt = document.createElement("option");
            opt.value = name;
            opt.textContent = name;
            filterExpense.appendChild(opt);
          });
      }
    }
  } catch (err) {
    console.error("Error cargando egresos:", err);
  }

  // Autocompletar monto
  if (expenseSelect && amountInput) {
    expenseSelect.addEventListener("change", () => {
      const selected =
        expenseSelect.options[expenseSelect.selectedIndex];
      amountInput.value =
        selected?.dataset.quantity || "";
    });
  }

  // =========================
  // SAVE PAYMENT
  // =========================
  saveBtn.onclick = (e) => {
    e.preventDefault();
    // Validamos antes de abrir el diálogo de registro.
    if (!expenseSelect.value || !amountInput.value || !dateInput.value) {
      alert("Complete all fields");
      return;
    }
    confirmModal.style.display = "flex";
  };

// Se ejecuta al confirmar el registro del pago.
confirmChangesBtn.onclick = async () => {

    // Obtiene el ID del gasto fijo seleccionado.
    const expenseId = expenseSelect.value;

    // Comprueba que se haya seleccionado un gasto.
    if (!expenseId) {
        alert("Select expense");
        return;
    }

    try {

// Endpoint encargado de registrar los pagos de egresos.
const url = `${API_BASE}/api/EgresoPago/`;

// Construimos los datos que necesita Django.
const body = JSON.stringify({

    // ID del egreso fijo seleccionado en el dropdown.
    egreso_fijo: Number(expenseId),

    // Importe del pago.
    amount: amountInput.value,

    // Fecha seleccionada por el usuario.
    date: dateInput.value
});

        // Muestra en consola la URL y los datos enviados.
        console.log("Endpoint:", url);
        console.log("Request body:", body);

        // Envía la petición POST a Django.
        const res = await authFetch(url, {
            method: "POST",
            body
        });

        // Muestra el código de respuesta HTTP.
        console.log("HTTP status:", res.status);

        // Si la petición falla, obtiene el mensaje de la API.
        if (!res.ok) {

            const errorDetails = await res.text();

            throw new Error(
                `HTTP ${res.status}: ${errorDetails}`
            );
        }

        // Si el registro fue exitoso, cierra la confirmación.
        confirmModal.style.display = "none";

        // Muestra el modal de éxito.
        successModal.style.display = "flex";

    } catch (error) {

        // Cierra el modal de confirmación.
        confirmModal.style.display = "none";

        // Muestra el error completo en la consola.
        console.error("Error saving payment:", error);

        // Muestra el motivo del error al usuario.
        alert("Error saving payment:\n" + error.message);
    }
};

  cancelChangesBtn.onclick =
    () => (confirmModal.style.display = "none");

  successOkBtn.onclick =
    () => (window.location.href = "expenses.html");

  // =========================
  // VIEW SWITCH
  // =========================
  historyBtn.onclick = () => {
    if (paymentsTable.isDeleting() || loadingHistory) return;
    historyTable.style.display = "block";
    logForm.style.display = "none";
    logButton.style.display = "none";
    loadHistory();
  };

  logDetailsBtn.onclick =
    logDetailsSelect.onclick =
    () => {
      if (paymentsTable.isDeleting() || loadingHistory) return;
      paymentsTable.clearSelection();
      logForm.style.display = "block";
      historyTable.style.display = "none";
      logButton.style.display = "flex";
    };

  // =========================
  // HISTORY
  // =========================
  // Cada pago necesita dos identificadores: el del gasto y el del log.
  let allPagos = [];
  let loadingHistory = false;

  // Reutiliza los controles compartidos, como en Log Income.
  const paymentsTable = window.createWalletTable({
    key: "paymentLog",
    selector: ".history-details",
    title: "Payment history",
    columns: ["name", "amount", "date"],
    canDelete: pago => window.isWalletRecordId(pago.expenseId) &&
                        window.isWalletRecordId(pago.id),
    describeRecord: pago => `${pago.name} — ${pago.amount} — ${pago.date}`,
    // La ruta DELETE aún no existe: la petición se mantiene bloqueada.
    deleteRecord: pago => window.deleteWalletRecord("paymentLog", pago, authFetch),
    onDeleted: pago => {
      // Elimina solo el pago exacto, no el gasto fijo ni sus otros pagos.
      allPagos = allPagos.filter(item =>
        !(String(item.id) === String(pago.id) &&
          String(item.expenseId) === String(pago.expenseId))
      );
      populateDates();
      renderFilteredHistory();
    },
    onBusyChange: busy => {
      searchBtn.disabled = busy || loadingHistory;
      logDetailsSelect.disabled = busy || loadingHistory;
    }
  });

  // Vuelve a crear las opciones sin duplicar fechas ni perder el filtro.
  function populateDates() {
    const previous = filterDate.value;
    const dates = [...new Set(allPagos.map(p => p.date).filter(Boolean))].sort();
    filterDate.replaceChildren(new Option("-- All --", ""));
    dates.forEach(value => filterDate.add(new Option(value, value)));
    filterDate.value = dates.includes(previous) ? previous : "";
  }

  async function loadHistory() {
    if (!historyBody || loadingHistory || paymentsTable.isDeleting()) return;
    loadingHistory = true;
    paymentsTable.setLoading(true);
    searchBtn.disabled = true;
    logDetailsSelect.disabled = true;
    paymentsTable.showTableMessage("Loading payments...");
    const records = [];
    try {
// Consultamos todos los pagos registrados.
const res = await authFetch(`${API_BASE}/api/EgresoPago/`);

// Comprobamos que la respuesta sea correcta.
if (!res.ok) {
    throw new Error("Unable to load payments. HTTP " + res.status);
}

// Convertimos la respuesta de Django en JSON.
const payload = await res.json();

// Admitimos respuestas directas o paginadas.
const rows = Array.isArray(payload) ? payload : payload.results;

// Validamos que los datos sean un array.
if (!Array.isArray(rows)) {
    throw new Error("Invalid API response");
}

// Recorremos los pagos recibidos.
rows.forEach(pago => {

    // Buscamos el egreso fijo al que pertenece cada pago.
    const expense = egresosFijos.find(
        e => String(e.id) === String(pago.egreso_fijo)
    );

    // Agregamos el pago al historial.
    records.push({
        expenseId: pago.egreso_fijo,
        id: pago.id,
        name: expense?.name || "Egreso desconocido",
        amount: pago.amount,
        date: pago.date
    });
});
      allPagos = records;
      populateDates();
    } catch (error) {
      allPagos = [];
      paymentsTable.showTableMessage("Unable to load payment history.");
      console.error(error);
      return;
    } finally {
      loadingHistory = false;
      paymentsTable.setLoading(false);
      searchBtn.disabled = false;
      logDetailsSelect.disabled = false;
    }
    renderFilteredHistory();
  }

  function renderHistory(data) {
    // El componente crea las filas y gestiona la selección.
    paymentsTable.render(data);
  }

  function renderFilteredHistory() {
    const name = filterExpense.value;
    const date = filterDate.value;
    renderHistory(allPagos.filter(pago =>
      (!name || pago.name === name) && (!date || pago.date === date)
    ));
  }

  // Buscar no modifica los datos originales; solo filtra lo visible.
  searchBtn.addEventListener("click", () => {
    if (!loadingHistory && !paymentsTable.isDeleting()) renderFilteredHistory();
  });

  console.info("[logPayment] API_BASE:", API_BASE);
});
