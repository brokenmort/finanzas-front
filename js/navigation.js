// ==================================================
// COMPONENTE DE NAVEGACIÓN JERÁRQUICA
// ==================================================

// Definimos a qué página debe regresar cada vista.
const navigationRoutes = {

    // Nivel 1: páginas principales que regresan a Home.
    "wallet.html": "home.html",
    "report.html": "home.html",
    "profile.html": "home.html",

    // Nivel 2: módulos financieros que regresan a Wallet.
    "income.html": "wallet.html",
    "expenses.html": "wallet.html",
    "savings.html": "wallet.html",
    "loans.html": "wallet.html",

    // Nivel 3: formularios de ingresos.
    "newIncome.html": "income.html",
    "newSuppIncome.html": "income.html?tab=supp",
    "logIncome.html": "income.html",

    // Nivel 3: formularios de egresos.
    "newExpense.html": "expenses.html",
    "newExtraExp.html": "expenses.html",
    "logPayment.html": "expenses.html",

    // Nivel 3: formularios de ahorros.
    "newSavings.html": "savings.html",
    "logSavings.html": "savings.html",

    // Análisis de préstamos.
    "loanAnalysis.html": "loans.html"
};


// ==================================================
// INICIALIZACIÓN DE LA NAVEGACIÓN
// ==================================================

function initializeNavigation() {

    // Obtiene el nombre del archivo HTML actual.
    const currentPage = window.location.pathname
        .split("/")
        .pop();

    // Busca el destino correspondiente a la página.
    let targetPage = navigationRoutes[currentPage];

    // Si estamos convirtiendo un ingreso extra a fijo,
    // regresamos a la pestaña de ingresos extra.
    const params = new URLSearchParams(window.location.search);

    if (currentPage === "newIncome.html" && params.has("fromExtra")) {
        targetPage = "income.html?tab=supp";
    }

    // Si la página no está configurada, no modificamos
    // su comportamiento de navegación existente.
    if (!targetPage) return;

    // Busca todas las flechas de retroceso.
    document.querySelectorAll(".backArrow").forEach(element => {

        // Conservamos el botón si ya existe.
        let button = element;

        // Si todavía es una imagen, la convertimos en botón.
        if (element.tagName === "IMG") {

            button = document.createElement("button");

            // Conserva las clases CSS originales.
            button.className = element.className;

            // Conserva el ID si existe.
            button.id = element.id;

            // Sustituye la imagen por el nuevo botón.
            element.replaceWith(button);
        }

        // Evita que el botón envíe formularios.
        button.type = "button";

        // Mejora la accesibilidad.
        button.setAttribute("aria-label", "Volver");

        // Establece nuestro icono de Bootstrap.
        button.innerHTML = '<i class="bi bi-chevron-left"></i>';

        // Sustituye el comportamiento anterior de history.back().
        button.onclick = () => {

            // Navega directamente a la página superior.
            window.location.replace(targetPage);
        };
    });
}


// ==================================================
// EJECUCIÓN DEL COMPONENTE
// ==================================================

// Espera a que el documento HTML esté disponible.
if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeNavigation
    );

} else {

    initializeNavigation();
}