// SAVINGS: NUEVO ARCHIVO. Define la tabla visual hasta disponer de la API.
document.addEventListener("DOMContentLoaded", () => {
    // Estos dos objetivos son ficticios; no representan finanzas reales.
    const savingsPlans = [
        {
            id: "demo-1", payment: "200.00", creationDate: "2025-10-01",
            targetDate: "2026-10-01", name: "Vacation",
            targetAmount: "2400.00", installments: 12, period: "Monthly",
            loans: "—", savedAmount: "200.00", remainingAmount: "2200.00"
        },
        {
            id: "demo-2", payment: "150.00", creationDate: "2025-11-01",
            targetDate: "2026-11-01", name: "Emergency Fund",
            targetAmount: "1800.00", installments: 12, period: "Monthly",
            loans: "—", savedAmount: "150.00", remainingAmount: "1650.00"
        }
    ];

    // Orden de las propiedades: debe coincidir con los diez <th> del HTML.
    const savingsTable = window.createWalletTable({
        key: "savingsGoal",
        selector: ".savings-table",
        title: "Total savings",
        columns: [
            "payment", "creationDate", "targetDate", "name",
            "targetAmount", "installments", "period", "loans",
            "savedAmount", "remainingAmount"
        ],
        canDelete: record => String(record.id).startsWith("demo-"),
        describeRecord: record => record.name + " — " + record.targetAmount,
        warning: "Deleting a savings plan may also affect its payment history.",
        // Sin DELETE ni datos reales: solo se puede probar el diálogo.
        deleteRecord: record => window.deleteWalletRecord("savingsGoal", record),
        onDeleted: () => {
            // Aquí actualizaremos los planes y sus saldos tras el DELETE real.
        }
    });

    // Genera las filas de ejemplo mediante el mismo componente de selección.
    savingsTable.render(savingsPlans);
});
