// LOG SAVINGS: NUEVO ARCHIVO, solo presentación hasta conectar la API.
document.addEventListener("DOMContentLoaded", () => {
    // Los ejemplos son ficticios, no se guardan ni se borran de una BD.
    const allPagos = [
        { id: "demo-1", name: "Vacation", amount: "200.00", date: "2025-10-10" },
        { id: "demo-2", name: "Emergency Fund", amount: "150.00", date: "2025-11-09" }
    ];

    // Referencias a las dos vistas y sus filtros.
    const logForm = document.querySelector(".log-form");
    const logButton = document.querySelector(".log-button");
    const statusTable = document.querySelector(".status-table");
    const historyTable = document.querySelector(".history-table");
    const filterGoal = document.getElementById("svng");
    const filterDate = document.getElementById("filterDate");
    const savings = document.getElementById("savings");

    // Configuramos la misma tabla seleccionable de Log Income.
    const history = window.createWalletTable({
        key: "savingsLog",
        selector: ".history-details",
        title: "Savings history",
        columns: ["name", "amount", "date"],
        // Solo permite probar el diálogo sobre los ejemplos identificados.
        canDelete: record => String(record.id).startsWith("demo-"),
        describeRecord: record => `${record.name} — ${record.amount} — ${record.date}`,
        // Sin endpoint ni función autenticada, rechaza la eliminación.
        deleteRecord: record => window.deleteWalletRecord("savingsLog", record),
        onDeleted: () => {
            // No hay eliminación posible todavía. Con la API, aquí
            // actualizaremos el array y el estado del plan de ahorros.
        }
    });

    // Construye opciones sin duplicar valores y sin inyectar HTML.
    function fillSelect(select, values, label) {
        select.replaceChildren(new Option(label, ""));
        [...new Set(values)].forEach(value => select.add(new Option(value, value)));
    }
    fillSelect(filterGoal, allPagos.map(record => record.name), "-- All --");
    fillSelect(filterDate, allPagos.map(record => record.date), "-- All --");
    fillSelect(savings, allPagos.map(record => record.name), "-- Select --");

    // Permite buscar en los registros de ejemplo.
    function renderFilteredHistory() {
        history.render(allPagos.filter(record =>
            (!filterGoal.value || record.name === filterGoal.value) &&
            (!filterDate.value || record.date === filterDate.value)
        ));
    }

    // Cambia de vista conservando el comportamiento original.
    function showHistory() {
        logForm.style.display = "none";
        logButton.style.display = "none";
        statusTable.style.display = "none";
        historyTable.style.display = "block";
        renderFilteredHistory();
    }

    function showForm() {
        if (history.isDeleting()) return;
        history.clearSelection();
        historyTable.style.display = "none";
        statusTable.style.display = "block";
        logForm.style.display = "block";
        logButton.style.display = "flex";
    }

    document.getElementById("history").addEventListener("click", showHistory);
    document.getElementById("logDetails").addEventListener("click", showForm);
    document.getElementById("logDetailsSelect").addEventListener("click", showForm);
    document.getElementById("search-btn").addEventListener("click", event => {
        event.preventDefault();
        if (!history.isDeleting()) renderFilteredHistory();
    });

    // No permitimos guardar un log sin un POST confirmado por el backend.
    document.getElementById("add-btn").disabled = true;
});
