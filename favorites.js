const favoritesKey = "onlineCinema.favorites";

function getFavorites() {
    try {
        const saved = JSON.parse(localStorage.getItem(favoritesKey) || "[]");
        return saved.filter(movie => typeof movie?.identifier === "string");
    } catch {
        return [];
    }
}

function toggleFavorite(movie) {
    const favorites = getFavorites();
    const index = favorites.findIndex(item => item.identifier === movie.identifier);
    if (index === -1) {
        const { identifier, title, year } = movie;
        favorites.unshift({ identifier, title, year });
    } else {
        favorites.splice(index, 1);
    }

    try {
        localStorage.setItem(favoritesKey, JSON.stringify(favorites));
    } catch {
        alert("Не удалось сохранить избранное. Проверьте настройки хранилища браузера.");
        return;
    }
    refreshFavorites();
}

function createFavoriteButton(movie, withText = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = withText ? "favorite full" : "favorite";
    button.dataset.id = movie.identifier;
    button.addEventListener("click", () => toggleFavorite(movie));
    return button;
}

function refreshFavorites() {
    const favorites = getFavorites();
    const list = document.querySelector("#favorites");
    if (list) {
        list.replaceChildren(...favorites.map(createMovieCard));
        document.querySelector("#empty").hidden = favorites.length > 0;
    }

    const ids = new Set(favorites.map(movie => movie.identifier));
    document.querySelectorAll(".favorite").forEach(button => {
        const saved = ids.has(button.dataset.id);
        const label = saved ? "Удалить из избранного" : "Добавить в избранное";
        button.title = label;
        button.setAttribute("aria-label", label);
        button.setAttribute("aria-pressed", String(saved));
        button.textContent = saved ? "♥" : "♡";
        if (button.classList.contains("full")) button.append(" " + label);
    });
}

window.addEventListener("storage", event => {
    if (event.key === favoritesKey || event.key === null) refreshFavorites();
});
window.addEventListener("pageshow", refreshFavorites);
