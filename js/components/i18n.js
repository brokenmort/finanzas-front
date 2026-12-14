// Establece el español como idioma predeterminado
const DEFAULT_LANGUAGE = "es";

// Define los idiomas disponibles en nuestra aplicación
const SUPPORTED_LANGUAGES = ["es", "en"];

// Localiza la carpeta locales desde la ubicación de este script
const LOCALES_PATH = new URL(
    "../../locales/",
    document.currentScript.src
);

// Función encargada de cambiar el idioma de la aplicación
async function changeLanguage(language) {

    // Comprueba que el idioma solicitado está disponible
    if (!SUPPORTED_LANGUAGES.includes(language)) {
        language = DEFAULT_LANGUAGE;
    }

    try {

        // Solicita el archivo JSON del idioma seleccionado
        const response = await fetch(
            new URL(`${language}.json`, LOCALES_PATH)
        );

        // Comprueba que el archivo se ha cargado correctamente
        if (!response.ok) {
            throw new Error("Error al cargar las traducciones");
        }

        // Convierte el contenido JSON en un objeto de JavaScript
        const translations = await response.json();

        // Busca todos los elementos HTML con el atributo data-i18n
        document.querySelectorAll("[data-i18n]").forEach(element => {

            // Obtiene la clave de traducción de cada elemento
            const key = element.dataset.i18n;

            // Comprueba si existe una traducción para esa clave
            if (typeof translations[key] === "string") {

                // Reemplaza el texto por su traducción
                element.textContent = translations[key];
            }
        });

        // Actualiza el atributo lang del documento HTML
        document.documentElement.lang = language;

        // Guarda el idioma seleccionado en el navegador
        localStorage.setItem("language", language);

    } catch (error) {

        // Muestra un error en la consola si algo falla
        console.error("Error de internacionalización:", error);
    }
}

// Recupera el idioma guardado anteriormente por el usuario.
// Si no existe ninguno, utiliza el español.
const savedLanguage =
    localStorage.getItem("language") || DEFAULT_LANGUAGE;

// Aplica el idioma al cargar la página
changeLanguage(savedLanguage);