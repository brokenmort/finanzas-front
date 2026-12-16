// COMPONENTE COMPARTIDO PARA TABLAS DE WALLET
// Reutiliza logHistory.js tal como ya funciona en logIncome.
// No sustituye ni modifica logHistory.js.
(() => {
    "use strict";

    // Comprueba que el ID corresponde a un registro real de Django.
    window.isWalletRecordId = value =>
        value != null && /^[0-9]+$/.test(String(value));

    // Valida el ID antes de construir una ruta de eliminación.
    // Evita enviar una petición DELETE a una URL de listado accidentalmente.
    function recordId(item) {
        if (!window.isWalletRecordId(item?.id)) {
            throw new Error("Invalid record ID. No record was removed.");
        }
        return encodeURIComponent(String(item.id));
    }

    // expenses.js usa authFetch(url), que requiere la URL completa.
    // Obtenemos el servidor de config.js; nunca enviamos DELETE a Live Server
    // por accidente si falta la configuración de la API.
    function expenseApiUrl(path) {
        const base = window.API_BASE;
        if (typeof base !== "string" || !base.trim()) {
            throw new Error("API_BASE not configured. No record was removed.");
        }
        return base.trim().replace(/\/+$/, "") + path;
    }

    // Endpoints ya utilizados por los cuatro formularios de edición.
    // Income usa apiFetch(path), por lo que recibe solo la ruta.
    // Expenses usa authFetch(url), por lo que recibe la URL completa.
    // Los endpoints anidados de logs y los ahorros siguen pendientes.
    const deleteEndpoints = {
        // Fixed Income (newIncome.js)
        fixedIncome: item => `/api/IngresosFijos/${recordId(item)}/`,

        // Supplemental Income (newSuppIncome.js)
        supplementalIncome: item => `/api/IngresosExtra/${recordId(item)}/`,

        // Fixed Expenses (newExpense.js)
        fixedExpense: item => expenseApiUrl(`/api/EgresosFijos/${recordId(item)}/`),

        // Variable Expenses (newExtraExp.js)
        variableExpense: item => expenseApiUrl(`/api/EgresosExtra/${recordId(item)}/`),

        // Endpoint para eliminar un registro del historial de pagos.
        paymentLog: item => expenseApiUrl(`/api/EgresoPago/${recordId(item)}/`),

        // Pendientes: no se realizan peticiones DELETE de estos tipos.
        savingsGoal: null,
        savingsLog: null
    };

    window.deleteWalletRecord = async (type, record, request) => {
        const endpoint = deleteEndpoints[type];
        if (typeof endpoint !== "function" || typeof request !== "function") {
            throw new Error("DELETE endpoint not configured yet. No record was removed.");
        }

        // Al activar un endpoint, enviamos el DELETE con la función
        // autenticada de la página (nunca con la identidad de otra fila).
        const response = await request(endpoint(record), { method: "DELETE" });

        // DELETE síncrono: 204 (sin contenido) o 200 (con respuesta).
        // No aceptamos 202: significa que la operación aún puede estar pendiente.
        if (response.status !== 204 && response.status !== 200) {
            throw new Error("Unable to delete record. HTTP " + response.status);
        }
    };

    // Crea un elemento HTML sin interpretar datos de usuario como código.
    function element(tag, attributes = {}, content = "") {
        const el = document.createElement(tag);
        for (const [key, value] of Object.entries(attributes)) {
            el.setAttribute(key, value);
        }
        if (content) el.textContent = content;
        return el;
    }

    // Crea un icono Bootstrap dentro de un botón accesible.
    function iconButton(id, className, label, icon) {
        const button = element("button", {
            id, class: className, type: "button",
            title: label, "aria-label": label
        });
        button.append(element("i", {
            class: "bi " + icon, "aria-hidden": "true"
        }));
        return button;
    }

    // Cada tabla recibe su propia instancia y sus propios IDs.
    // Así Fixed y Supplemental pueden convivir en el mismo HTML.
    window.createWalletTable = config => {
        const table = document.querySelector(config.selector);
        const tbody = table?.tBodies[0];
        if (!tbody || typeof window.createLogHistory !== "function") {
            throw new Error("Missing table or js/components/logHistory.js: " + config.selector);
        }

        const prefix = config.key;
        const id = name => prefix + "-" + name;
        tbody.id = tbody.id || id("body");
        table.classList.add("wallet-action-table");

        // Contenedor exclusivamente para el desplazamiento horizontal.
        const scroll = element("div", {
            class: "wallet-table-scroll",
            tabindex: "0",
            role: "region",
            "aria-label": config.title + " table"
        });
        table.before(scroll);
        scroll.append(table);

        // Estatus y papelera: el componente mueve el botón a la fila elegida.
        const message = element("p", {
            id: id("selection"), class: "wallet-selection-message",
            role: "status", "aria-live": "polite"
        }, "Select a record");
        scroll.after(message);

        const parking = element("div", { id: id("parking"), hidden: "" });
        const trash = iconButton(id("delete"), "wallet-trash-button", "Delete record", "bi-trash3");
        trash.hidden = true;
        trash.disabled = true;
        parking.append(trash);
        message.after(parking);

        // Diálogo de confirmación exclusivo de esta tabla.
        const dialog = element("dialog", {
            id: id("dialog"), class: "log-delete-dialog wallet-delete-dialog",
            "aria-labelledby": id("title"), "aria-describedby": id("description")
        });
        const heading = element("h2", { id: id("title") }, "Delete record?");
        const description = element("p", { id: id("description") },
            config.warning || "This action cannot be undone.");
        const details = element("p", { id: id("details") });
        const error = element("p", {
            id: id("error"), class: "wallet-delete-error", role: "alert", hidden: ""
        });
        const actions = element("div", { class: "button wallet-dialog-buttons" });
        const cancel = element("button", {
            id: id("cancel"), class: "wallet-cancel-delete", type: "button", autofocus: ""
        }, "Cancel");
        const confirm = element("button", {
            id: id("confirm"), class: "wallet-confirm-delete", type: "button"
        }, "Delete");
        actions.append(cancel, confirm);
        dialog.append(heading, description, details, error, actions);
        document.body.append(dialog);

        // Vinculamos los elementos anteriores con el componente ya existente.
        const history = window.createLogHistory({
            ids: {
                historyBody: tbody.id,
                selectionMessage: message.id,
                deleteButton: trash.id,
                deleteParking: parking.id,
                confirmModal: dialog.id,
                confirmButton: confirm.id,
                cancelButton: cancel.id,
                deleteDetails: details.id,
                deleteError: error.id
            },
            columns: config.columns,
            canDelete: config.canDelete || (record => window.isWalletRecordId(record.id)),
            describeRecord: config.describeRecord || (record => String(record.name || record.id)),
            deleteRecord: config.deleteRecord,
            onDeleted: config.onDeleted,
            onBusyChange: config.onBusyChange || (() => {})
        });

        // La fila ahora selecciona; un lápiz conserva el acceso a editar.
        // En los historiales no configuramos editUrl, así que no hay lápiz.
        function render(records) {
            history.render(records);
            if (!config.editUrl) return;

            const rows = tbody.querySelectorAll("tr.log-selectable");
            rows.forEach((row, index) => {
                const record = records[index];
                if (!record || !window.isWalletRecordId(record.id)) return;
                const slot = row.querySelector(".log-row-action-slot");
                if (!slot) return;

                slot.classList.add("wallet-has-edit");
                const edit = iconButton(
                    id("edit-" + index), "wallet-edit-button", "Edit record", "bi-pencil"
                );
                edit.addEventListener("click", event => {
                    // El lápiz navega sin activar el clic sobre la fila.
                    event.stopPropagation();
                    if (!history.isDeleting()) window.location.href = config.editUrl(record);
                });
                slot.prepend(edit);

                // Solo la tabla que configure convertUrl tendrá el nuevo botón.
                // La clase permite reservar espacio para tres iconos.
                if (typeof config.convertUrl === "function") {
                    slot.classList.add("wallet-has-convert");

                    const convert = iconButton(
                        id("convert-" + index),
                        "wallet-convert-button",
                        "Crear ingreso fijo a partir de este ingreso extra",
                        "bi-arrow-left-right"
                    );

                    convert.addEventListener("click", event => {
                        // Pulsar el icono no debe deseleccionar la fila.
                        event.stopPropagation();

                        // Comprueba selección y evita navegar durante un DELETE.
                        if (history.isDeleting() || !row.classList.contains("is-selected")) return;

                        // Solo abre el formulario. Aquí NO guardamos ni borramos registros.
                        window.location.href = config.convertUrl(record);
                    });

                    // El icono queda entre el lápiz y la papelera de la fila.
                    slot.append(convert);
                }
            });
        }

        return { ...history, render };
    };
})();
