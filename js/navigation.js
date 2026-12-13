function initializeNavigation() {
    document.querySelectorAll("img.backArrow").forEach(image => {

        const button = document.createElement("button");

        button.type = "button";
        button.className = image.className;
        button.setAttribute("aria-label", "Go back");

        button.innerHTML = '<i class="bi bi-chevron-left"></i>';

        button.addEventListener("click", () => history.back());

        image.replaceWith(button);
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeNavigation);
} else {
    initializeNavigation();
}