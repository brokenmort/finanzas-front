// newSuppIncome.js
// CRUD de Ingresos Extra (crear y editar) contra backend cross-origin.
// - La eliminación se gestiona ahora desde las tablas principales (tableActions.js).
// - Usa window.API_BASE (inyectado por js/config.js).
// - Resuelve URL de imagen (absoluta/relativa) y maneja modales.

document.addEventListener('DOMContentLoaded', () => {
  // 1) Requiere login
  const token = sessionStorage.getItem('authToken');
  if (!token) { window.location.href = 'index.html'; return; }

  // 2) Base del API
  const API_BASE = (typeof window.API_BASE === 'string' && window.API_BASE) ? window.API_BASE : window.location.origin;

  // 3) Params (?id=... => modo edición)
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  // 4) Referencias UI
  const nameEl = document.getElementById('displayName');
  const iconEl = document.getElementById('baseProfileIcon');
  const imgEl  = document.getElementById('baseProfileImage');

  const addBtn = document.getElementById('add-btn');

  const confirmModal = document.getElementById('confirmModal');
  const successModal = document.getElementById('successModal');

  const confirmChangesBtn = document.getElementById('confirmChangesBtn');
  const cancelChangesBtn = document.getElementById('cancelChangesBtn');
  const successOkBtn = document.getElementById('successOkBtn');

  const confirmText = document.getElementById("confirmText");
  const successText = document.getElementById("successText");

  const convertCheckbox = document.getElementById("convertToFixed");//NUEVO

// Localiza el campo de fecha mediante su ID.
const dateInput = document.getElementById("date");

// Obtiene la fecha actual del dispositivo.
const now = new Date();

// Obtiene el año actual.
const year = now.getFullYear();

// Obtiene el mes y agrega un cero si es necesario.
const month = String(now.getMonth() + 1).padStart(2, "0");

// Obtiene el día y agrega un cero si es necesario.
const day = String(now.getDate()).padStart(2, "0");

// Construye la fecha en el formato requerido por input type="date".
const today = `${year}-${month}-${day}`;

// Autocompleta la fecha únicamente al crear un ingreso nuevo.
// Si estamos editando, conserva la fecha original del registro.
if (dateInput && !id) {
    dateInput.value = today;
}

  // 5) Helpers
  const resolveImageUrl = (raw) => {
    if (!raw) return null;
    const s = String(raw).trim();
    if (!s) return null;
    if (/^https?:\/\//i.test(s)) return s;        // ya es absoluta
    const path = s.startsWith('/') ? s : `/${s}`;  // normaliza
    return `${API_BASE}${path}`;                   // absoluta respecto al API
  };

  const setModal = (el, visible) => { if (el) el.style.display = visible ? 'flex' : 'none'; };

  const parseError = async (resp) => {
    const ct = resp.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      try {
        const j = await resp.json();
        return j.detail || j.error || j.message || JSON.stringify(j).slice(0, 500);
      } catch (_) {}
    }
    return (await resp.text()).slice(0, 500) || `HTTP ${resp.status}`;
  };

  // 6) Cargar cabecera de usuario
  (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/me/`, {
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      });
      if (!res.ok) throw new Error('No autorizado');
      const data = await res.json();
      if (nameEl) nameEl.textContent = data.first_name || data.email || 'Usuario';
      const url = resolveImageUrl(data && data.profile_image);
      if (url && imgEl && iconEl) {
        imgEl.onload = () => { imgEl.style.display = 'block'; iconEl.style.display = 'none'; };
        imgEl.onerror = () => { imgEl.style.display = 'none'; iconEl.style.display = 'block'; };
        imgEl.src = url + (url.includes('?') ? `&t=${Date.now()}` : `?t=${Date.now()}`);
      }
    } catch {
      window.location.href = 'index.html';
    }
  })();

  // 7) Modo edición: precarga de datos
  if (id) {
    if (addBtn) addBtn.value = "Guardar Cambios";
    if (confirmText) confirmText.textContent = "¿Deseas guardar los cambios de este ingreso extra?";
    if (successText) successText.textContent = "¡El ingreso extra se actualizó correctamente!";
    if (convertCheckbox) { //NUEVO
  convertCheckbox.addEventListener("change", () => {
    if (convertCheckbox.checked) {
      confirmText.textContent =
        "Este ingreso dejará de ser extra y se convertirá en ingreso fijo. ¿Deseas continuar?";
    } else {
      confirmText.textContent = id
        ? "¿Deseas guardar los cambios de este ingreso extra?"
        : "¿Deseas crear este ingreso extra?";
    }
  });
}

    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/IngresosExtra/${id}/`, {
          headers: { 'Authorization': 'Bearer ' + token }
        });
        if (!res.ok) throw new Error(await parseError(res));
        const data = await res.json();
        document.getElementById("incomeType").value = data.name || "";
        document.getElementById("description").value = data.reason || "";
        document.getElementById("amount").value = data.quantity ?? "";
        document.getElementById("date").value = data.date || today;
      } catch (err) {
        alert("Error: " + (err?.message || String(err)));
      }
    })();

  } else {
    // Modo crear
    if (addBtn) addBtn.value = "Agregar ingreso extra";
    if (confirmText) confirmText.textContent = "¿Deseas crear este ingreso extra?";
    if (successText) successText.textContent = "¡El ingreso extra se creó correctamente!";
  }

  // 8) Abrir/cerrar modales
  if (addBtn) addBtn.onclick = (e) => { e.preventDefault(); setModal(confirmModal, true); };
  if (cancelChangesBtn) cancelChangesBtn.onclick = () => setModal(confirmModal, false);
  if (successOkBtn) {
  successOkBtn.onclick = () => {
    window.location.href = "income.html?tab=supp";
  };
}

  // 9) Guardar (crear/actualizar)
  if (confirmChangesBtn) {
    confirmChangesBtn.onclick = async () => {
      const payload = {
        name: (document.getElementById('incomeType')?.value || '').trim(),
        reason: (document.getElementById('description')?.value || '').trim(),
        quantity: String(document.getElementById('amount')?.value || '').trim(),
        date: (document.getElementById('date')?.value || '').trim()
      };

      // Validaciones básicas
      if (!payload.name) { alert("El nombre del ingreso es requerido"); return; }
      if (!payload.quantity || isNaN(Number(payload.quantity))) { alert("El monto debe ser numérico"); return; }
      if (!payload.date) { alert("La fecha es requerida"); return; }

      // 👉 CONVERSIÓN A INGRESO FIJO
if (convertCheckbox && convertCheckbox.checked) {
  const fixedIncomeData = {
    name: payload.name,
    reason: payload.reason,
    quantity: payload.quantity,
    date: payload.date
  };

  // Guardar temporalmente
  localStorage.setItem(
    "convertToFixedIncome",
    JSON.stringify(fixedIncomeData)
  );

  // Cerrar modal y redirigir
  setModal(confirmModal, false);
  window.location.href = "newIncome.html";
  return; // ⛔ no crear ingreso extra
} //NUEVO

document.addEventListener("DOMContentLoaded", () => {
  const data = localStorage.getItem("convertToFixedIncome");
  if (!data) return;

  const income = JSON.parse(data);

  document.getElementById("incomeType").value = income.name;
  document.getElementById("description").value = income.reason;
  document.getElementById("amount").value = income.quantity;
  document.getElementById("date").value = income.date;

  localStorage.removeItem("convertToFixedIncome");
});//NUEVO

      const url = id ? `${API_BASE}/api/IngresosExtra/${id}/` : `${API_BASE}/api/IngresosExtra/`;
      const method = id ? "PUT" : "POST";

      try {
        const response = await fetch(url, {
          method,
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token
          },
          body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(await parseError(response));

        setModal(confirmModal, false);
        setModal(successModal, true);
      } catch (err) {
        setModal(confirmModal, false);
        alert("Error: " + (err?.message || String(err)));
      }
    };
  }

  console.info("[newSuppIncome] API_BASE:", API_BASE, "id:", id || "(new)");
});
