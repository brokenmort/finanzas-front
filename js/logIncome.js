// ============================================================
// LOG INCOME - JAVASCRIPT
// Registro y consulta de pagos de ingresos fijos.
//
// La selección de filas, la papelera y el modal de eliminación
// ahora son gestionados por components/logHistory.js.
// ============================================================

// Espera hasta que todos los elementos HTML estén disponibles.
document.addEventListener("DOMContentLoaded", async () => {

    // ========================================================
    // 1. AUTENTICACIÓN
    // ========================================================

    // Recupera el token del usuario autenticado.
    const token = sessionStorage.getItem("authToken");

    // Si no existe un token, regresa al login.
    if (!token) {
        window.location.href = "index.html";
        return;
    }

    // Obtiene la URL del backend desde config.js.
    const API_BASE = (
        typeof window.API_BASE === "string" && window.API_BASE
            ? window.API_BASE
            : window.location.origin
    ).replace(/\/+$/, "");

    // Identifica el origen del servidor de la API.
    const API_ORIGIN = new URL(
        API_BASE,
        window.location.href
    ).origin;


    // ========================================================
    // 2. ELEMENTOS DEL DOM
    // ========================================================

    // Elementos del perfil del usuario.
    const nameEl = document.getElementById("displayName");
    const iconEl = document.getElementById("baseProfileIcon");
    const imgEl = document.getElementById("baseProfileImage");

    // Elementos del formulario de registro.
    const incomeLogForm = document.getElementById("incomeLogForm");
    const incomeSelect = document.getElementById("income");
    const amountInput = document.getElementById("amount");
    const dateInput = document.getElementById("date");

    // Filtros del historial.
    const filterIncome = document.getElementById("filterIncome");
    const filterDate = document.getElementById("filterDate");
    const searchBtn = document.getElementById("search-btn");

    // Contenedores principales.
    const logButton = document.querySelector(".log-button");
    const logForm = document.querySelector(".log-form");
    const historyTable = document.querySelector(".history-table");

    // Botones para alternar entre formulario e historial.
    const historyBtn = document.getElementById("history");
    const logDetailsBtn = document.getElementById("logDetails");
    const logDetailsSelect = document.getElementById("logDetailsSelect");
    const historyTableSelect = document.getElementById("historyTableSelect");

    // Botones y modales para registrar nuevos pagos.
    const saveBtn = document.getElementById("save-btn");
    const confirmModal = document.getElementById("confirmModal");
    const successModal = document.getElementById("successModal");

    const confirmChangesBtn = document.getElementById("confirmChangesBtn");
    const cancelChangesBtn = document.getElementById("cancelChangesBtn");
    const successOkBtn = document.getElementById("successOkBtn");

    // Comprueba que el componente compartido se cargó correctamente.
    if (typeof window.createLogHistory !== "function") {

        console.error(
            "Load js/components/logHistory.js before js/logIncome.js"
        );

        return;
    }


    // ========================================================
    // 3. VARIABLES DE ESTADO
    // ========================================================

    // Almacena los ingresos fijos del usuario.
    let ingresosFijos = [];

    // Almacena los pagos registrados.
    let allPagos = [];

    // Indica que estamos consultando el historial.
    let loadingHistory = false;

    // Evita registrar un pago varias veces.
    let saving = false;

    // Indica que la sesión ha expirado.
    let authExpired = false;


    // ========================================================
    // 4. PETICIONES AUTENTICADAS A LA API
    // ========================================================

    async function authFetch(url, options = {}) {

        // Evita nuevas peticiones si la sesión ha expirado.
        if (authExpired) {
            throw new Error("Session expired");
        }

        // Comprueba que la URL pertenece a la API configurada.
        const target = new URL(url, window.location.href);

        if (target.origin !== API_ORIGIN) {
            throw new Error("Invalid API URL");
        }

        // Ejecuta la petición incluyendo el token JWT.
        const resp = await fetch(target.href, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + token,
                ...(options.headers || {}),
            },
        });

        // Si el token ya no es válido, regresa al login.
        if (resp.status === 401) {

            authExpired = true;

            sessionStorage.clear();

            window.location.href = "index.html";

            throw new Error("No autorizado");
        }

        return resp;
    }


    // ========================================================
    // 5. CONSULTAR LISTAS DE LA API
    // ========================================================

    // Admite respuestas normales y paginadas de Django REST.
    async function fetchList(url) {

        // Almacena los resultados recibidos.
        const items = [];

        // Guarda las URLs ya consultadas.
        const visited = new Set();

        let nextUrl = url;

        // Recorre todas las páginas disponibles.
        while (nextUrl) {

            const currentUrl = new URL(
                nextUrl,
                window.location.href
            ).href;

            // Evita consultar indefinidamente una misma página.
            if (visited.has(currentUrl)) {
                throw new Error("Invalid pagination");
            }

            visited.add(currentUrl);

            const response = await authFetch(currentUrl);

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const data = await response.json();

            // Respuesta sin paginación.
            if (Array.isArray(data)) {

                items.push(...data);
                break;
            }

            // Comprueba que la respuesta paginada sea válida.
            if (!Array.isArray(data.results)) {
                throw new Error("Invalid API response");
            }

            // Agrega los resultados de la página actual.
            items.push(...data.results);

            // Obtiene la siguiente página, si existe.
            nextUrl = data.next
                ? new URL(data.next, currentUrl).href
                : null;
        }

        return items;
    }


    // ========================================================
    // 6. INFORMACIÓN DEL USUARIO
    // ========================================================

    // Muestra el icono predeterminado si la imagen no existe.
    function showIconFallback() {

        if (imgEl) {
            imgEl.style.display = "none";
        }

        if (iconEl) {
            iconEl.style.display = "block";
        }
    }

    // Convierte la ruta relativa de una imagen en una URL completa.
    function resolveImageUrl(raw) {

        if (!raw) return null;

        const value = String(raw).trim();

        if (!value) return null;

        try {

            const url = new URL(value, API_BASE + "/");

            return ["http:", "https:"].includes(url.protocol)
                ? url.href
                : null;

        } catch {

            return null;
        }
    }

    // Consulta la información del usuario autenticado.
    async function fetchMe() {

        // Recupera la ruta del perfil guardada anteriormente.
        const cached = sessionStorage.getItem("endpoint_me");

        // Posibles endpoints de información del usuario.
        const candidates = [
            cached,
            `${API_BASE}/api/auth/me/`,
            `${API_BASE}/api/users/me/`,
            `${API_BASE}/api/me/`,
            `${API_BASE}/api/user/me/`,
        ];

        // Elimina rutas duplicadas.
        const urls = [...new Set(candidates.filter(Boolean))];

        for (const url of urls) {

            try {

                const response = await authFetch(url);

                if (response.ok) {

                    // Guarda la ruta correcta para futuras consultas.
                    sessionStorage.setItem("endpoint_me", url);

                    return response.json();
                }

            } catch (error) {

                if (authExpired) {
                    throw error;
                }
            }
        }

        throw new Error("User profile not found");
    }

    // Carga el nombre y la imagen del usuario.
    async function loadProfile() {

        try {

            const me = await fetchMe();

            // Introduce el nombre del usuario en el HTML.
            if (nameEl) {

                nameEl.textContent =
                    me.first_name || me.email || "Usuario";
            }

            const url = resolveImageUrl(me.profile_image);

            // Si no existe una imagen, utiliza el icono predeterminado.
            if (!url || !imgEl || !iconEl) {

                showIconFallback();
                return;
            }

            // Muestra la foto cuando termina de cargar.
            imgEl.onload = () => {

                imgEl.style.display = "block";

                iconEl.style.display = "none";
            };

            // Si la imagen falla, intenta obtenerla mediante la API.
            imgEl.onerror = async () => {

                // Evita un bucle de errores al cargar la imagen.
                imgEl.onerror = showIconFallback;

                try {

                    // No envía el token a servidores externos.
                    if (new URL(url).origin !== API_ORIGIN) {

                        showIconFallback();
                        return;
                    }

                    const response = await authFetch(url);

                    if (!response.ok) {
                        throw new Error("Image not available");
                    }

                    // Convierte el archivo en una URL temporal.
                    const blob = await response.blob();

                    const objectUrl = URL.createObjectURL(blob);

                    imgEl.onload = () => {

                        imgEl.style.display = "block";

                        iconEl.style.display = "none";

                        // Libera la URL temporal.
                        URL.revokeObjectURL(objectUrl);
                    };

                    imgEl.onerror = () => {

                        URL.revokeObjectURL(objectUrl);

                        showIconFallback();
                    };

                    imgEl.src = objectUrl;

                } catch {

                    showIconFallback();
                }
            };

            // Evita recuperar una versión antigua de la foto.
            const imageUrl = new URL(url);

            imageUrl.searchParams.set("t", Date.now());

            imgEl.src = imageUrl.href;

        } catch (error) {

            // Si el perfil falla, muestra el icono alternativo.
            showIconFallback();

            console.error("Error loading profile:", error);
        }
    }


    // ========================================================
    // 7. ESTABLECER LA FECHA POR DEFECTO
    // ========================================================

    // Obtiene la fecha local actual.
    const today = new Date();

    // Formatea la fecha como YYYY-MM-DD.
    dateInput.value = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");


    // ========================================================
    // 8. CARGAR LOS INGRESOS FIJOS
    // ========================================================

    // Función auxiliar para crear las opciones de un select.
    function appendOption(select, value, text) {

        const option = document.createElement("option");

        option.value = value;

        option.textContent = text;

        select.appendChild(option);

        return option;
    }

    async function loadIncomes() {

        try {

            // GET: consulta los ingresos fijos del usuario.
            ingresosFijos = await fetchList(
                `${API_BASE}/api/IngresosFijos/`
            );

            // Limpia las opciones anteriores.
            incomeSelect.replaceChildren();

            // Agrega la opción inicial.
            appendOption(incomeSelect, "", "-- Select --");

            // Agrega cada ingreso fijo al select.
            ingresosFijos.forEach((ing) => {

                const option = appendOption(
                    incomeSelect,
                    ing.id,
                    `${ing.name} (${ing.period || "-"})`
                );

                // Almacena la cantidad asociada al ingreso.
                option.dataset.quantity = ing.quantity;
            });

            // Reconstruye las opciones del filtro de ingresos.
            filterIncome.replaceChildren();

            appendOption(filterIncome, "", "-- All --");

            // Obtiene los nombres sin duplicados.
            const names = [
                ...new Set(
                    ingresosFijos
                        .map(ing => ing.name)
                        .filter(Boolean)
                )
            ];

            names.forEach((name) => {

                appendOption(filterIncome, name, name);
            });

            return true;

        } catch (error) {

            console.error("Error loading incomes:", error);

            if (!authExpired) {

                alert(
                    "Unable to load incomes. Reload the page."
                );
            }

            return false;
        }
    }

    // Completa automáticamente la cantidad cuando seleccionamos un ingreso.
    incomeSelect.addEventListener("change", () => {

        const selected =
            incomeSelect.options[incomeSelect.selectedIndex];

        amountInput.value =
            selected?.dataset.quantity || "";
    });


    // ========================================================
    // 9. REGISTRAR UN NUEVO PAGO
    // ========================================================

    // Intercepta el envío del formulario.
    incomeLogForm.addEventListener("submit", (event) => {

        // Impide que el navegador recargue la página.
        event.preventDefault();

        if (saving || saveBtn.disabled) return;

        // Comprueba la validez del formulario.
        if (!incomeLogForm.reportValidity()) return;

        if (amountInput.value === "") {

            alert("Select an income");
            return;
        }

        // Abre el modal de confirmación.
        confirmModal.style.display = "flex";
    });

    // Confirma el registro de un nuevo pago.
    confirmChangesBtn.addEventListener("click", async () => {

        // Evita peticiones duplicadas.
        if (saving) return;

        const incomeId = incomeSelect.value;

        // Comprueba los campos obligatorios.
        if (!incomeId ||
            !dateInput.value ||
            amountInput.value === "") {

            alert("Complete all fields");
            return;
        }

        // Bloquea los botones durante la petición.
        saving = true;

        confirmChangesBtn.disabled = true;

        cancelChangesBtn.disabled = true;

        try {

            // Construye los datos que se enviarán al backend.
            const body = JSON.stringify({

                amount: amountInput.value,

                date: dateInput.value
            });

            // POST: registra un pago asociado al ingreso fijo.
            const response = await authFetch(
                `${API_BASE}/api/IngresosFijos/${encodeURIComponent(incomeId)}/pagos/`,
                {
                    method: "POST",
                    body: body
                }
            );

            // Comprueba si la operación fue exitosa.
            if (!response.ok) {
                throw new Error(await response.text());
            }

            // Cierra el modal de confirmación.
            confirmModal.style.display = "none";

            // Abre el modal de éxito.
            successModal.style.display = "flex";

        } catch (error) {

            confirmModal.style.display = "none";

            if (!authExpired) {

                alert("Error: " + error.message);
            }

        } finally {

            // Recupera el estado de los botones.
            saving = false;

            confirmChangesBtn.disabled = false;

            cancelChangesBtn.disabled = false;
        }
    });

    // Permite cancelar el registro.
    cancelChangesBtn.addEventListener("click", () => {

        if (!saving) {

            confirmModal.style.display = "none";
        }
    });

    // Regresa a Income después de completar el registro.
    successOkBtn.addEventListener("click", () => {

        window.location.href = "./income.html";
    });


    // ========================================================
    // 10. CONEXIÓN CON EL COMPONENTE COMPARTIDO
    // ========================================================

    // Comprueba que existen ambos identificadores numéricos:
    // el del ingreso fijo y el del pago registrado.
    function hasPaymentIds(pago) {

        const isValidId = value =>
            value != null && /^[0-9]+$/.test(String(value));

        return pago != null &&
               isValidId(pago.id) &&
               isValidId(pago.incomeId);
    }


    // Creamos el componente de historial de Log Income.
    // Aquí configuramos su comportamiento específico.
    const logHistory = window.createLogHistory({

        // Columnas que se mostrarán en la tabla.
        columns: ["name", "amount", "date"],

        // Indica si el registro puede eliminarse.
        canDelete: hasPaymentIds,

        // Información que aparece en el modal de confirmación.
        describeRecord: pago =>
            `${pago.name} — ${pago.amount} — ${pago.date}`,


        // ================================================
        // PETICIÓN DELETE ESPECÍFICA DE INGRESOS
        // ================================================

        deleteRecord: async (pago) => {

            // Construye el endpoint con los dos identificadores.
            const url =
                `${API_BASE}/api/IngresosFijos/` +
                `${encodeURIComponent(pago.incomeId)}/pagos/` +
                `${encodeURIComponent(pago.id)}/`;

            // Envía la petición DELETE al backend.
            const response = await authFetch(url, {

                method: "DELETE"
            });

            // Solo acepta la eliminación si Django devuelve HTTP 204.
            if (response.status !== 204) {

                throw new Error(
                    `Unable to delete payment. HTTP ${response.status}`
                );
            }
        },


        // ================================================
        // ACCIÓN POSTERIOR A LA ELIMINACIÓN
        // ================================================

        onDeleted: (pago) => {

            // Elimina únicamente el pago confirmado
            // de nuestra lista de registros local.
            allPagos = allPagos.filter(item =>

                !(
                    String(item.id) === String(pago.id) &&

                    String(item.incomeId) ===
                        String(pago.incomeId)
                )
            );

            // Actualiza el filtro de fechas.
            populateDateFilter();

            // Actualiza la tabla respetando los filtros actuales.
            renderFilteredHistory();
        },


        // ================================================
        // ESTADO DE LOS CONTROLES DURANTE DELETE
        // ================================================

        onBusyChange: (busy) => {

            // Bloquea los filtros mientras se elimina un pago.
            searchBtn.disabled = busy || loadingHistory;

            // Impide recargar el historial durante la eliminación.
            historyTableSelect.disabled = busy || loadingHistory;

            // Impide cambiar de vista durante la petición.
            logDetailsSelect.disabled = busy;
        }
    });


    // ========================================================
    // 11. FILTROS DEL HISTORIAL
    // ========================================================

    // Reconstruye el filtro de fechas disponibles.
    function populateDateFilter() {

        // Guarda la opción seleccionada anteriormente.
        const previousDate = filterDate.value;

        // Obtiene las fechas sin duplicados.
        const dates = [
            ...new Set(
                allPagos.map(p => p.date).filter(Boolean)
            )
        ].sort();

        // Limpia el select.
        filterDate.replaceChildren();

        appendOption(filterDate, "", "-- All --");

        // Agrega cada fecha disponible.
        dates.forEach(date => {

            appendOption(filterDate, date, date);
        });

        // Conserva la fecha anterior si todavía existe.
        filterDate.value =
            dates.includes(previousDate) ? previousDate : "";
    }

    // Aplica los filtros de ingreso y fecha.
    function renderFilteredHistory() {

        const selectedName = filterIncome.value;

        const selectedDate = filterDate.value;

        // Crea una lista con los pagos que coinciden
        // con los filtros seleccionados.
        const filtered = allPagos.filter(pago =>

            (selectedName === "" ||
             pago.name === selectedName) &&

            (selectedDate === "" ||
             pago.date === selectedDate)
        );

        // Entrega los datos al componente compartido.
        // logHistory.js se encarga de generar las filas.
        logHistory.render(filtered);
    }

    // Aplica los filtros cuando pulsamos Search.
    searchBtn.addEventListener("click", () => {

        // Evita filtrar mientras se carga o elimina un registro.
        if (!loadingHistory && !logHistory.isDeleting()) {

            renderFilteredHistory();
        }
    });


    // ========================================================
    // 12. CARGAR EL HISTORIAL DESDE LA API
    // ========================================================

    async function loadHistory() {

        // Evita cargas simultáneas.
        if (loadingHistory || logHistory.isDeleting()) return;

        loadingHistory = true;

        searchBtn.disabled = true;

        historyTableSelect.disabled = true;

        // Informa al componente de que estamos cargando datos.
        logHistory.setLoading(true);

        // Muestra un mensaje dentro de la tabla.
        logHistory.showTableMessage("Loading history...");

        logHistory.setMessage("Loading history...");

        // Limpia los pagos almacenados anteriormente.
        allPagos = [];

        // Almacena la cantidad de consultas fallidas.
        let failedRequests = 0;

        try {

            // Recorre todos los ingresos fijos del usuario.
            for (const ing of ingresosFijos) {

                try {

                    // GET: obtiene los pagos de cada ingreso.
                    const pagos = await fetchList(
                        `${API_BASE}/api/IngresosFijos/${encodeURIComponent(ing.id)}/pagos/`
                    );

                    // Agrega los pagos a la lista general.
                    pagos.forEach((p) => {

                        allPagos.push({

                            // Identificador del pago registrado.
                            id: p.id,

                            // Identificador del ingreso fijo.
                            incomeId: ing.id,

                            // Nombre del ingreso.
                            name: ing.name,

                            // Cantidad del pago.
                            amount: p.amount,

                            // Fecha en que se recibió.
                            date: p.date
                        });
                    });

                } catch (error) {

                    if (authExpired) return;

                    failedRequests++;

                    console.error(
                        `Error loading payments for income ${ing.id}:`,
                        error
                    );
                }
            }

        } finally {

            // Informa que terminó la carga.
            loadingHistory = false;

            logHistory.setLoading(false);

            // Recupera los controles.
            searchBtn.disabled = logHistory.isDeleting();

            historyTableSelect.disabled = logHistory.isDeleting();
        }

        // Reconstruye los filtros disponibles.
        populateDateFilter();

        // Envía los pagos al componente compartido.
        renderFilteredHistory();

        // Informa si alguna consulta no se pudo completar.
        if (failedRequests > 0) {

            logHistory.setMessage(
                "Some records could not be loaded."
            );
        }
    }


    // ========================================================
    // 13. CAMBIAR ENTRE FORMULARIO E HISTORIAL
    // ========================================================

    // Muestra el historial al pulsar History.
    historyBtn.addEventListener("click", () => {

        historyTable.style.display = "block";

        logForm.style.display = "none";

        logButton.style.display = "none";

        // Carga los pagos desde la API.
        loadHistory();
    });

    // Regresa al formulario de registro.
    function showLogForm() {

        // Impide cambiar de vista durante una eliminación.
        if (logHistory.isDeleting()) return;

        logForm.style.display = "block";

        historyTable.style.display = "none";

        logButton.style.display = "flex";

        // Solicita al componente que limpie la selección.
        logHistory.clearSelection();
    }

    // Eventos de los botones de navegación.
    logDetailsBtn.addEventListener("click", showLogForm);

    logDetailsSelect.addEventListener("click", showLogForm);

    // Permite recargar los registros del historial.
    historyTableSelect.addEventListener("click", loadHistory);


    // ========================================================
    // 14. INICIALIZACIÓN DE LA PÁGINA
    // ========================================================

    // Bloquea las acciones hasta cargar los datos necesarios.
    saveBtn.disabled = true;

    historyBtn.disabled = true;

    // Carga la información del perfil.
    await loadProfile();

    // Comprueba que la sesión sigue siendo válida.
    if (!authExpired) {

        // Carga los ingresos fijos.
        const loaded = await loadIncomes();

        // Habilita los botones si la carga fue correcta.
        if (loaded) {

            saveBtn.disabled = false;

            historyBtn.disabled = false;
        }
    }

    // Muestra la dirección de la API en la consola.
    console.info("[logIncome] API_BASE:", API_BASE);
});