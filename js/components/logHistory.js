// ============================================================
// COMPONENTE COMPARTIDO: LOG HISTORY
// Gestiona la selección y eliminación de registros de historial.
// Puede reutilizarse en ingresos, gastos y ahorros.
// ============================================================


// Creamos una función disponible para los demás archivos JS.
window.createLogHistory = function (config) {

    // ========================================================
    // 1. CONFIGURACIÓN DEL COMPONENTE
    // ========================================================

    // Recibe los nombres de las columnas que debe mostrar.
    // Ejemplo: ["name", "amount", "date"]
    const columns = config.columns;

    // Función que ejecutará la petición DELETE de cada página.
    const deleteRecord = config.deleteRecord;

    // Función que se ejecutará después de eliminar un registro.
    const onDeleted = config.onDeleted;

    // Comprueba si el registro contiene los IDs necesarios.
    const canDelete = config.canDelete;

    // Permite personalizar los datos mostrados en el modal.
    const describeRecord = config.describeRecord;

    // Permite informar a la página cuando se está eliminando.
    const onBusyChange = config.onBusyChange || (() => {});

    // Comprueba que la configuración necesaria está presente.
    if (!Array.isArray(columns) || columns.length === 0 ||
        typeof deleteRecord !== "function" ||
        typeof onDeleted !== "function" ||
        typeof canDelete !== "function" ||
        typeof describeRecord !== "function") {

        throw new Error("Invalid log history configuration");
    }


    // ========================================================
    // 2. ELEMENTOS DEL HTML
    // ========================================================

    // Utilizamos los IDs actuales como valores predeterminados.
    // Cada página podrá proporcionar otros si lo necesita.
    const ids = {

        historyBody: "historyBody",
        selectionMessage: "logSelectionMessage",
        deleteButton: "deleteLogBtn",
        deleteParking: "deleteLogParking",
        confirmModal: "deleteConfirmModal",
        confirmButton: "confirmDeleteLogBtn",
        cancelButton: "cancelDeleteLogBtn",
        deleteDetails: "deleteLogDetails",
        deleteError: "deleteLogError",

        ...config.ids
    };

    // Cuerpo de la tabla.
    const historyBody =
        document.getElementById(ids.historyBody);

    // Mensaje que informa sobre la selección.
    const selectionMessage =
        document.getElementById(ids.selectionMessage);

    // Botón con el icono de papelera.
    const deleteButton =
        document.getElementById(ids.deleteButton);

    // Contenedor donde permanece la papelera cuando está oculta.
    const deleteParking =
        document.getElementById(ids.deleteParking);

    // Elementos del modal de confirmación.
    const confirmModal =
        document.getElementById(ids.confirmModal);

    const confirmButton =
        document.getElementById(ids.confirmButton);

    const cancelButton =
        document.getElementById(ids.cancelButton);

    const deleteDetails =
        document.getElementById(ids.deleteDetails);

    const deleteError =
        document.getElementById(ids.deleteError);

    // Comprueba que todos los elementos existen en el HTML.
    if ([
        historyBody,
        selectionMessage,
        deleteButton,
        deleteParking,
        confirmModal,
        confirmButton,
        cancelButton,
        deleteDetails,
        deleteError
    ].some(element => !element)) {

        throw new Error("Missing HTML elements in log history");
    }


    // ========================================================
    // 3. VARIABLES DE ESTADO
    // ========================================================

    // Registro actualmente seleccionado.
    let selectedRecord = null;

    // Fila HTML actualmente seleccionada.
    let selectedRow = null;

    // Registro pendiente de confirmación de eliminación.
    let pendingRecord = null;

    // Indica que se está ejecutando una eliminación.
    let deleting = false;

    // Indica que la página está cargando registros.
    let loading = false;


    // ========================================================
    // 4. ACTUALIZAR EL MENSAJE DE ESTADO
    // ========================================================

    function setMessage(message) {

        // Modifica el texto sin interpretar etiquetas HTML.
        selectionMessage.textContent = message;
    }


    // ========================================================
    // 5. OCULTAR LA PAPELERA
    // ========================================================

    function hideDeleteButton() {

        // Oculta el botón.
        deleteButton.hidden = true;

        // Impide que pueda pulsarse.
        deleteButton.disabled = true;

        // Devuelve la papelera a su contenedor original.
        deleteParking.appendChild(deleteButton);
    }


    // ========================================================
    // 6. LIMPIAR LA SELECCIÓN
    // ========================================================

    function clearSelection() {

        // Si existía una fila seleccionada...
        if (selectedRow) {

            // Elimina su apariencia esmeralda.
            selectedRow.classList.remove("is-selected");

            // Localiza el botón accesible de selección.
            const rowButton =
                selectedRow.querySelector(".log-row-select");

            // Restablece su estado.
            if (rowButton) {

                rowButton.setAttribute(
                    "aria-pressed",
                    "false"
                );
            }
        }

        // Limpia las variables de selección.
        selectedRecord = null;
        selectedRow = null;

        // Oculta nuevamente la papelera.
        hideDeleteButton();

        // Actualiza el mensaje.
        setMessage("Select a record");
    }


    // ========================================================
    // 7. SELECCIONAR UNA FILA
    // ========================================================

    function selectRow(record, row, actionSlot) {

        // Impide cambiar la selección durante una petición.
        if (deleting || loading) return;

        // Comprueba si la fila ya estaba seleccionada.
        const wasSelected = selectedRow === row;

        // Limpia la selección anterior.
        clearSelection();

        // Si pulsamos la misma fila, queda deseleccionada.
        if (wasSelected) return;

        // Guarda el registro y su fila.
        selectedRecord = record;
        selectedRow = row;

        // Aplica el color esmeralda definido en logs.css.
        row.classList.add("is-selected");

        // Actualiza el estado de selección para el teclado.
        const rowButton =
            row.querySelector(".log-row-select");

        if (rowButton) {

            rowButton.setAttribute(
                "aria-pressed",
                "true"
            );
        }

        // Comprueba si el registro puede eliminarse.
        if (!canDelete(record)) {

            setMessage(
                "Payment ID missing. Deletion unavailable."
            );

            return;
        }

        // Mueve la papelera a la fila seleccionada.
        actionSlot.appendChild(deleteButton);

        // Hace visible y habilita el botón.
        deleteButton.hidden = false;
        deleteButton.disabled = false;

        // Informa al usuario.
        setMessage("1 record selected");
    }


    // ========================================================
    // 8. MOSTRAR MENSAJES DENTRO DE LA TABLA
    // ========================================================

    function showTableMessage(message) {

        // Limpia la selección antes de eliminar las filas.
        clearSelection();

        // Elimina los registros visibles.
        historyBody.replaceChildren();

        // Crea una fila y una celda.
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        // La celda ocupa todas las columnas disponibles.
        cell.colSpan = columns.length;

        // Introduce el mensaje.
        cell.textContent = message;

        row.appendChild(cell);

        historyBody.appendChild(row);
    }


    // ========================================================
    // 9. GENERAR LA TABLA DE HISTORIAL
    // ========================================================

    function render(records) {

        // Limpia la selección y devuelve la papelera
        // a su contenedor antes de reconstruir la tabla.
        clearSelection();

        historyBody.replaceChildren();

        // Si la lista está vacía, informa al usuario.
        if (records.length === 0) {

            showTableMessage("No records found.");

            setMessage("No records to select");

            return;
        }

        // Genera una fila por cada registro recibido.
        records.forEach((record) => {

            // Crea una nueva fila HTML.
            const row = document.createElement("tr");

            // Aplica las clases compartidas del CSS.
            row.classList.add("log-selectable");

            // Contenedor reservado para la papelera.
            const actionSlot =
                document.createElement("span");

            actionSlot.className = "log-row-action-slot";

            // Recorre las columnas configuradas por cada página.
            columns.forEach((column, index) => {

                // Crea una celda HTML.
                const cell = document.createElement("td");

                // Obtiene el valor correspondiente a la columna.
                const value = String(record[column] ?? "");

                // Elemento que mostrará el contenido de la celda.
                let content;

                // La primera columna permite selección por teclado.
                if (index === 0) {

                    content = document.createElement("button");

                    content.type = "button";

                    content.className = "log-row-select";

                    content.textContent = value;

                    content.setAttribute(
                        "aria-pressed",
                        "false"
                    );

                    content.setAttribute(
                        "aria-label",
                        `Select ${describeRecord(record)}`
                    );

                } else {

                    // Las demás columnas muestran texto normal.
                    content = document.createElement("span");

                    content.textContent = value;
                }

                // La última columna contiene también la papelera.
                if (index === columns.length - 1) {

                    // Contenedor flexible para el texto y el icono.
                    const wrapper =
                        document.createElement("div");

                    wrapper.className = "log-date-cell";

                    // Primero mostramos el contenido de la celda.
                    wrapper.appendChild(content);

                    // Después reservamos el espacio de la papelera.
                    wrapper.appendChild(actionSlot);

                    cell.appendChild(wrapper);

                } else {

                    cell.appendChild(content);
                }

                // Introduce la celda dentro de la fila.
                row.appendChild(cell);
            });

            // Permite seleccionar pulsando cualquier celda.
            row.addEventListener("click", () => {

                selectRow(record, row, actionSlot);
            });

            // Añade la fila completa a la tabla.
            historyBody.appendChild(row);
        });
    }


    // ========================================================
    // 10. ABRIR EL MODAL DE ELIMINACIÓN
    // ========================================================

    deleteButton.addEventListener("click", (event) => {

        // Evita que pulsar la papelera deseleccione la fila.
        event.stopPropagation();

        // Comprueba que existe una selección válida.
        if (loading ||
            deleting ||
            !selectedRecord ||
            !canDelete(selectedRecord)) {

            return;
        }

        // Guarda el registro que estamos confirmando.
        pendingRecord = selectedRecord;

        // Muestra sus datos en el modal.
        deleteDetails.textContent =
            describeRecord(pendingRecord);

        // Elimina los mensajes de error anteriores.
        deleteError.textContent = "";
        deleteError.hidden = true;

        // Abre el modal nativo de HTML.
        confirmModal.showModal();
    });


    // ========================================================
    // 11. CANCELAR LA ELIMINACIÓN
    // ========================================================

    cancelButton.addEventListener("click", () => {

        // Solo permite cancelar si no hay una petición en curso.
        if (!deleting) {

            confirmModal.close();
        }
    });

    // Impide cerrar el modal con Escape durante una petición.
    confirmModal.addEventListener("cancel", (event) => {

        if (deleting) {

            event.preventDefault();
        }
    });

    // Limpia el registro pendiente al cerrar el modal.
    confirmModal.addEventListener("close", () => {

        pendingRecord = null;
    });


    // ========================================================
    // 12. CONFIRMAR LA ELIMINACIÓN
    // ========================================================

    confirmButton.addEventListener("click", async () => {

        // Comprueba que existe un registro válido.
        if (deleting ||
            !pendingRecord ||
            !canDelete(pendingRecord)) {

            return;
        }

        // Guarda el registro confirmado.
        const record = pendingRecord;

        // Conserva una referencia a la fila eliminada.
        const row = selectedRow;

        // Indica que estamos ejecutando una petición.
        deleting = true;

        // Evita eliminaciones duplicadas.
        confirmButton.disabled = true;
        cancelButton.disabled = true;
        deleteButton.disabled = true;

        // Informa del estado a la página correspondiente.
        onBusyChange(true);

        // Cambia temporalmente el texto del botón.
        confirmButton.textContent = "Deleting...";

        // Limpia errores anteriores.
        deleteError.hidden = true;

        try {

            // Ejecuta la función DELETE proporcionada por la página.
            // Aquí el componente no necesita conocer el endpoint.
            await deleteRecord(record);

        } catch (error) {

            // Si la API falla, conserva el registro seleccionado.
            console.error("Error deleting record:", error);

            deleteError.textContent =
                error.message || "Unable to delete record.";

            deleteError.hidden = false;

            // Restablece los botones para permitir otro intento.
            deleting = false;

            confirmButton.disabled = false;
            cancelButton.disabled = false;
            deleteButton.disabled = false;

            confirmButton.textContent = "Delete";

            onBusyChange(false);

            return;
        }

        // A partir de aquí, el backend confirmó la eliminación.
        clearSelection();

        // Cierra el modal para impedir repetir el DELETE.
        confirmModal.close();

        // Elimina la fila anterior, si todavía existe.
        row?.remove();

        try {

            // Permite que la página actualice sus propios datos.
            await onDeleted(record);

            setMessage("Record deleted successfully.");

        } catch (error) {

            // El DELETE ya fue exitoso aunque falle la
            // actualización posterior del historial.
            console.error("Error updating history:", error);

            setMessage(
                "Record deleted. Refresh the history."
            );

        } finally {

            // Restablece los controles.
            deleting = false;

            confirmButton.disabled = false;
            cancelButton.disabled = false;

            confirmButton.textContent = "Delete";

            onBusyChange(false);
        }
    });


    // ========================================================
    // 13. ESTADO DE CARGA
    // ========================================================

    function setLoading(value) {

        // Convierte el valor recibido en true o false.
        loading = Boolean(value);

        // Limpia la selección anterior.
        clearSelection();

        // Informa de que se están consultando registros.
        if (loading) {

            setMessage("Loading history...");
        }
    }


    // ========================================================
    // 14. FUNCIONES DISPONIBLES PARA LAS DEMÁS PÁGINAS
    // ========================================================

    // El botón comienza oculto y deshabilitado.
    hideDeleteButton();

    // Expone únicamente las operaciones que las páginas necesitan.
    return {

        render,

        clearSelection,

        showTableMessage,

        setLoading,

        setMessage,

        isDeleting: () => deleting
    };
};