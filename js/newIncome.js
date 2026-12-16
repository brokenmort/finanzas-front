// newIncome.js
// CRUD de Ingresos Fijos (crear y editar) contra backend cross-origin.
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

  // ?fromExtra=ID significa: usar un ingreso extra como plantilla para uno fijo.
  // No se trata de una edición del ingreso extra ni de una eliminación.
  const fromExtraId = params.get("fromExtra");
  const isConversion = params.has("fromExtra");
  let sourceReady = !isConversion;
  let saving = false;
  let saved = false;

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
  const cancelBtn = document.getElementById("cancel-btn");
  const periodSelect = document.getElementById("period");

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
        // intenta varios campos comunes en DRF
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

  // 7) Selecciona el modo del formulario.
  if (isConversion) {
    document.title = "Crear ingreso fijo desde un ingreso extra";
    addBtn.value = "Crear ingreso fijo";
    confirmText.textContent = "Se creará un ingreso fijo para futuros pagos y se conservará el ingreso extra original. ¿Deseas continuar?";
    successText.textContent = "¡El ingreso fijo se creó correctamente! El ingreso extra original se conserva.";

    // Al cancelar volvemos a ingresos extra, sin enviar una petición de escritura.
    cancelBtn.onclick = () => { window.location.href = "income.html?tab=supp"; };

    // No asumimos una periodicidad. El usuario debe elegirla expresamente.
    const emptyPeriod = new Option("Selecciona la periodicidad", "");
    emptyPeriod.disabled = true;
    periodSelect.prepend(emptyPeriod);
    periodSelect.value = "";

    // Mientras cargamos el registro no permitimos guardar ni editar los campos.
    const sourceFields = [
      document.getElementById("incomeType"),
      document.getElementById("description"),
      document.getElementById("amount"),
      periodSelect
    ];
    sourceFields.forEach(field => { field.disabled = true; });
    addBtn.disabled = true;
    confirmChangesBtn.disabled = true;

    (async () => {
      try {
        // Evita abrir un modo de conversión ambiguo o sin un ID numérico válido.
        if (params.has("id") || !/^[1-9]\d*$/.test(fromExtraId || "")) {
          throw new Error("Identificador de ingreso extra no válido.");
        }

        // Reutiliza el GET de detalle que ya existe para editar ingresos extra.
        // Django comprueba que el JWT tenga acceso al registro solicitado.
        const res = await fetch(`${API_BASE}/api/IngresosExtra/${encodeURIComponent(fromExtraId)}/`, {
          headers: { "Authorization": "Bearer " + token, "Accept": "application/json" }
        });

        if (!res.ok) throw new Error("No se pudo cargar el ingreso extra. HTTP " + res.status);

        const data = await res.json();
        if (!data || String(data.id) !== fromExtraId ||
            typeof data.name !== "string" || data.quantity == null) {
          throw new Error("No se pudo identificar el ingreso extra solicitado.");
        }

        // Copia los datos como propuesta para un NUEVO ingreso fijo.
        // No copiamos la fecha histórica: no se está registrando otro pago.
        document.getElementById("incomeType").value = data.name;
        document.getElementById("description").value = data.reason || "";
        document.getElementById("amount").value = String(data.quantity);

        sourceReady = true;
        sourceFields.forEach(field => { field.disabled = false; });
        addBtn.disabled = false;
        confirmChangesBtn.disabled = false;
      } catch (err) {
        // Si falla la carga, no dejamos crear un ingreso fijo accidentalmente.
        console.error("[newIncome] Error al cargar la plantilla de ingreso:", err);
        alert("No se pudo cargar el ingreso extra. Vuelve a la lista e inténtalo de nuevo.");
      }
    })();

  } else if (id) {
    // Modo edición de un ingreso fijo existente.
    if (addBtn) addBtn.value = "Guardar Cambios";
    if (confirmText) confirmText.textContent = "¿Deseas guardar los cambios de este ingreso?";
    if (successText) successText.textContent = "¡El ingreso se actualizó correctamente!";

    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/IngresosFijos/${id}/`, {
          headers: { 'Authorization': 'Bearer ' + token }
        });
        if (!res.ok) throw new Error(await parseError(res));
        const data = await res.json();
        document.getElementById("incomeType").value = data.name || "";
        document.getElementById("description").value = data.reason || "";
        document.getElementById("amount").value = data.quantity ?? "";
        document.getElementById("period").value = data.period || "mensual";
      } catch (err) {
        alert("Error: " + (err?.message || String(err)));
      }
    })();

  } else {
    // Modo crear
    if (addBtn) addBtn.value = "Agregar ingreso";
    if (confirmText) confirmText.textContent = "¿Deseas crear este ingreso?";
    if (successText) successText.textContent = "¡El ingreso se creó correctamente!";
  }

  // 8) Abrir/cerrar modales
  if (addBtn) addBtn.onclick = (e) => {
    e.preventDefault();

    // Impide guardar antes de cargar y después de confirmar correctamente.
    if (!sourceReady || saving || saved) return;

    if (isConversion && !periodSelect.value) {
      alert("Selecciona la periodicidad del nuevo ingreso fijo.");
      periodSelect.focus();
      return;
    }

    setModal(confirmModal, true);
  };
  if (cancelChangesBtn) cancelChangesBtn.onclick = () => {
    if (!saving) setModal(confirmModal, false);
  };
  if (successOkBtn) successOkBtn.onclick = () => window.location.replace("income.html");

  // 9) Guardar (crear/actualizar)
  if (confirmChangesBtn) {
    confirmChangesBtn.onclick = async () => {
      // No permitir un doble clic ni guardar una conversión que no se cargó.
      if (!sourceReady || saving || saved) return;

      const payload = {
        name: (document.getElementById('incomeType')?.value || '').trim(),
        reason: (document.getElementById('description')?.value || '').trim(),
        quantity: String(document.getElementById('amount')?.value || '').trim(),
        period: (periodSelect?.value || (isConversion ? "" : "mensual")).trim()
      };

      // Validaciones básicas
      if (!payload.name) { alert("El nombre del ingreso es requerido"); return; }
      if (!payload.quantity || isNaN(Number(payload.quantity))) { alert("El monto debe ser numérico"); return; }
      if (!payload.period) { alert("La periodicidad es requerida"); return; }

      // La conversión siempre crea un ingreso fijo. Nunca modifica ni borra el extra.
      if (isConversion && !["diario", "semanal", "quincenal", "mensual"].includes(payload.period)) {
        alert("Selecciona una periodicidad válida.");
        return;
      }

      const url = !isConversion && id
        ? `${API_BASE}/api/IngresosFijos/${id}/`
        : `${API_BASE}/api/IngresosFijos/`;
      const method = !isConversion && id ? "PUT" : "POST";

      // Deshabilita los controles de guardado hasta que la API responda.
      saving = true;
      addBtn.disabled = true;
      confirmChangesBtn.disabled = true;
      cancelChangesBtn.disabled = true;
      cancelBtn.disabled = true;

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

        // No interpretamos una respuesta 202 (pendiente) como creación confirmada.
        if (isConversion && ![200, 201, 204].includes(response.status)) {
          throw new Error("La creación no está confirmada. Revisa los ingresos fijos antes de volver a intentarlo.");
        }

        saved = true;

        // Solo una vez confirmado el POST mostramos el éxito.
        // No hay DELETE de /api/IngresosExtra/ ni POST a /pagos/.
        setModal(confirmModal, false);
        setModal(successModal, true);
      } catch (err) {
        setModal(confirmModal, false);

        if (isConversion) {
          // Una conexión interrumpida puede ocurrir después de un POST exitoso.
          // Revisa primero la lista para evitar generar otro ingreso fijo idéntico.
          console.error("[newIncome] Error al crear el ingreso fijo:", err);
          alert("No se pudo confirmar la creación. Revisa los ingresos fijos antes de volver a intentarlo.");
        } else {
          alert("Error: " + (err?.message || String(err)));
        }
      } finally {
        saving = false;
        // Si se guardó correctamente, permanece bloqueado hasta salir de la página.
        addBtn.disabled = saved;
        confirmChangesBtn.disabled = saved;
        cancelChangesBtn.disabled = false;
        cancelBtn.disabled = false;
      }
    };
  }

  console.info("[newIncome] API_BASE:", API_BASE, "id:", id || "(new)");
});
