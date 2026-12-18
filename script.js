const query = "mediatype:movies AND collection:feature_films";
const API_URL = "https://archive.org/advancedsearch.php";
const pageSize = 20;

const moviesContainer = document.querySelector(".movies");

const filters = document.querySelector(".filters");
const search = document.querySelector("#search");
const yearSelect = document.querySelector("#year");
const qualitySelect = document.querySelector("#quality");
const sortSelect = document.querySelector("#sort");
const results = document.querySelector("#results");
let activeRequest;
let searchTimer;
const pagination = document.querySelector(".pagination");
const previous = document.querySelector("#prev");
const next = document.querySelector("#next");
const retry = document.querySelector("#retry");
let page = 1;
let renderedUrl = "";

let total = 0;
const genreSelect = document.querySelector("#genre");
const jump = document.querySelector("#jump");
const pageInput = document.querySelector("#page");
const pageLimit = 10000;
let fullResults = null;
let datedCount = null;

for (let year = new Date().getFullYear(); year >= 1888; year--) {
    yearSelect.add(new Option(year, year));
}

function getQuality(movie) {
    // В нашем каталоге качество указано в идентификаторе фильма.
    return movie.identifier.match(/\b\d{3,4}p\b/i)?.[0].toLowerCase() || "";
}

function buildTitleFilter(text) {
    // Передаём только слова, чтобы ввод не менял синтаксис запроса.
    const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    return words.map(word => `title:*${word}*`).join(" AND ");
}

function buildQuery() {
    const conditions = [query];
    const title = buildTitleFilter(search.value);
    if (title) conditions.push(title);
    if (yearSelect.value) conditions.push(`year:${yearSelect.value}`);
    if (genreSelect.value) conditions.push(`subject:"${genreSelect.value}"`);
    if (qualitySelect.value) conditions.push(`identifier:*${qualitySelect.value}*`);
    return conditions.join(" AND ");
}

function buildMoviesUrl(number) {
    const url = new URL(API_URL);
    const params = url.searchParams;
    params.set("q", buildQuery());
    params.set("output", "json");
    params.append("sort[]", sortSelect.value);
    params.append("sort[]", "identifier asc");
    for (const field of ["identifier", "title", "year"]) {
        params.append("fl[]", field);
    }

    // Internet Archive ограничивает запросы с page первыми 10 000 записями.
    if (number * pageSize <= pageLimit) {
        params.set("rows", pageSize);
        params.set("page", number);
    } else {
        params.set("rows", total);
    }
    return url;
}

function resetFilters() {
    search.value = "";
    filters.querySelectorAll("select").forEach(select => select.selectedIndex = 0);
    reloadCatalog();
}

function reloadCatalog() {
    clearTimeout(searchTimer);
    fullResults = null;
    datedCount = null;
    total = 0;
    page = 1;
    pagination.hidden = true;
    moviesContainer.replaceChildren();
    return showPage(1);
}

function scheduleSearch() {
    activeRequest?.abort();
    clearTimeout(searchTimer);
    pagination.hidden = true;
    retry.hidden = true;
    searchTimer = setTimeout(reloadCatalog, 350);
}

async function fetchResults(url, signal) {
    const response = await fetch(url, { signal, cache: "no-store" });
    if (!response.ok) throw new Error(response.status);
    const data = await response.json();
    signal.throwIfAborted();
    const result = data.response;
    if (!Array.isArray(result?.docs) || !Number.isInteger(result.numFound)) {
        throw new Error("Invalid search response");
    }
    return result;
}

// При date desc записи без даты идут после всех датированных фильмов.
async function loadUndatedPage(start, signal) {
    const url = buildMoviesUrl(1);
    const params = url.searchParams;
    params.set("q", buildQuery() + " AND -date:[* TO *]");
    if (datedCount === null) {
        params.set("rows", 1);
        const result = await fetchResults(url, signal);
        signal.throwIfAborted();
        datedCount = total - result.numFound;
    }

    const offset = start - datedCount;
    if (offset < 0 || offset + pageSize > pageLimit) return null;

    // Начало группы может оказаться в середине страницы.
    const first = Math.floor(offset / pageSize) + 1;
    const skip = offset % pageSize;
    const pages = skip ? [first, first + 1] : [first];
    const parts = await Promise.all(pages.map(number => {
        const part = new URL(url);
        part.searchParams.set("rows", pageSize);
        part.searchParams.set("page", number);
        return fetchResults(part, signal);
    }));
    if (parts.some(part => part.numFound + datedCount !== total)) return null;
    const items = parts.flatMap(part => part.docs).slice(skip, skip + pageSize);
    return items.length === Math.min(pageSize, total - start) ? items : null;
}

async function loadPage(number, signal) {
    const start = (number - 1) * pageSize;
    if (fullResults) return fullResults.slice(start, start + pageSize);

    const url = buildMoviesUrl(number);
    if (!url.searchParams.has("page") && sortSelect.value === "date desc") {
        try {
            const items = await loadUndatedPage(start, signal);
            if (items) return items;
        } catch (error) {
            signal.throwIfAborted();
            console.warn("Falling back to full search", error);
        }
    }

    const { docs, numFound } = await fetchResults(url, signal);
    signal.throwIfAborted();
    total = numFound;
    if (url.searchParams.has("page")) return docs;

    // Каталог мог вырасти после первого запроса.
    if (docs.length >= total) fullResults = docs;
    if (docs.length < Math.min(total, start + pageSize)) {
        throw new Error("Incomplete page");
    }
    return docs.slice(start, start + pageSize);
}

const pageStatus = document.querySelector("#page-status");

function setPageLoading(number) {
    const loading = Boolean(number);
    randomButton.disabled = loading || !moviesContainer.childElementCount;
    moviesContainer.classList.toggle("loading", loading);
    pagination.querySelectorAll("button, input").forEach(control => {
        control.disabled = loading;
    });
    pageStatus.textContent = loading ? `Загружаем страницу ${number}…` : "";
    if (loading) pageInput.value = number;
}

function updatePagination() {
    setPageLoading(null);
    const pages = Math.ceil(total / pageSize);
    pagination.hidden = pages <= 1;
    previous.disabled = page <= 1;
    next.disabled = page >= pages;
    pageInput.max = pages;
    pageInput.value = page;
    document.querySelector("#page-count").textContent = `из ${pages}`;
}

async function showPage(number) {
    activeRequest?.abort();
    activeRequest = new AbortController();
    const { signal } = activeRequest;
    const requestQuery = buildQuery();
    const order = sortSelect.value;
    setPageLoading(number);
    retry.hidden = true;
    results.textContent = `Загружаем страницу ${number}…`;


    try {
        const visible = await loadPage(number, signal);
        if (signal.aborted) return;
        if (requestQuery !== buildQuery() || order !== sortSelect.value) return reloadCatalog();
        const last = Math.max(1, Math.ceil(total / pageSize));
        if (number > last) return showPage(last);

        const start = (number - 1) * pageSize;

        const changed = page !== number;
        page = number;
        renderedUrl = buildMoviesUrl(1).href;
        renderMovies(visible);
        if (changed) results.scrollIntoView();
        updatePagination();
        results.textContent = total
            ? `Страница ${number} · Фильмы ${start + 1}–${start + visible.length} из ${total}`
            : "Фильмы не найдены. Измените условия или сбросьте фильтры.";
    } catch (error) {
        if (signal.aborted) return;
        console.error(error);
        updatePagination();
        pageStatus.textContent = `Страница ${number} не загрузилась. Попробуйте ещё раз.`;
        pageInput.value = number;
        results.textContent = `Не удалось загрузить страницу ${number}.`;
        retry.hidden = false;
        retry.onclick = () => showPage(number);
    }
}

jump.addEventListener("submit", event => {
    event.preventDefault();
    if (pageInput.checkValidity()) showPage(pageInput.valueAsNumber);
});

search.addEventListener("input", scheduleSearch);
filters.querySelectorAll("select").forEach(select => {
    select.addEventListener("input", reloadCatalog);
});
window.addEventListener("pageshow", event => {
    if (event.persisted && renderedUrl !== buildMoviesUrl(1).href) reloadCatalog();
});

filters.querySelector("button").addEventListener("click", resetFilters);
previous.addEventListener("click", () => showPage(page - 1));
next.addEventListener("click", () => showPage(page + 1));

const randomButton = document.querySelector("#random");
const densityButton = document.querySelector("#density");

densityButton.addEventListener("click", () => {
    const compact = moviesContainer.classList.toggle("compact");
    densityButton.setAttribute("aria-pressed", String(compact));
});

randomButton.addEventListener("click", () => {
    const cards = moviesContainer.children;
    const index = Math.floor(Math.random() * cards.length);
    cards[index]?.click();
});

function renderMovies(movies) {
    randomButton.disabled = movies.length === 0;
    moviesContainer.innerHTML = "";

    movies.forEach(movie => {
        const card = document.createElement("a");
        card.classList.add("movie");
        card.href = `pages/movie/index.html?id=${encodeURIComponent(movie.identifier)}`;

        const image = document.createElement("img");
        image.addEventListener("error", () => image.remove());
        image.src = `https://archive.org/services/img/${movie.identifier}`;
        image.alt = "";
        image.loading = "lazy";

        const title = document.createElement("h2");
        const name = movie.title || movie.identifier;
        title.textContent = name;
        card.title = name;

        const year = document.createElement("p");
        year.textContent = [movie.year, getQuality(movie)].filter(Boolean).join(" · ");

        const label = document.createElement("span");
        label.textContent = "Смотреть фильм";

        card.append(image, year, title, label);

        moviesContainer.appendChild(card);
    });
}

reloadCatalog();
