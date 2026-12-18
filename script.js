const query = "mediatype:movies AND collection:feature_films";
const API_URL = "https://archive.org/services/search/v1/scrape";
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
let movies = [];
let cursor = "";
let total = 0;
let batchSize = 100;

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
    if (qualitySelect.value) conditions.push(`identifier:*${qualitySelect.value}*`);
    return conditions.join(" AND ");
}

function buildMoviesUrl() {
    const url = new URL(API_URL);
    url.searchParams.set("q", buildQuery());
    url.searchParams.set("sorts", sortSelect.value);
    url.searchParams.set("fields", "identifier,title,year");
    url.searchParams.set("count", batchSize);
    if (cursor) url.searchParams.set("cursor", cursor);
    return url;
}

function resetFilters() {
    search.value = "";
    yearSelect.value = "";
    qualitySelect.value = "";
    sortSelect.selectedIndex = 0;
    reloadCatalog();
}

function reloadCatalog() {
    clearTimeout(searchTimer);
    activeRequest?.abort();
    movies = [];
    cursor = "";
    total = 0;
    batchSize = 100;
    page = 1;
    pagination.hidden = true;
    moviesContainer.replaceChildren();
    showPage(1);
}

function scheduleSearch() {
    activeRequest?.abort();
    clearTimeout(searchTimer);
    pagination.hidden = true;
    retry.hidden = true;
    searchTimer = setTimeout(reloadCatalog, 350);
}

async function loadBatch(signal) {
    const response = await fetch(buildMoviesUrl(), { signal });
    if (!response.ok) throw new Error(response.status);
    const data = await response.json();
    signal.throwIfAborted();

    if (!Array.isArray(data.items) || (cursor && data.cursor === cursor)) {
        throw new Error("Invalid or repeated batch");
    }

    movies.push(...data.items);
    cursor = data.cursor || "";
    total = data.total;
    // При одинаковом count сервис иногда повторяет предыдущую порцию.
    batchSize += pageSize;
}

function updatePagination() {
    const pages = Math.ceil(total / pageSize);
    pagination.hidden = pages <= 1;
    previous.disabled = page === 1;
    next.disabled = page >= pages || (page * pageSize >= movies.length && !cursor);
    document.querySelector("#page").textContent = `Страница ${page} из ${pages}`;
}

async function showPage(number) {
    const start = (number - 1) * pageSize;
    activeRequest = new AbortController();
    const { signal } = activeRequest;
    previous.disabled = next.disabled = true;
    retry.hidden = true;
    results.textContent = "Загружаем фильмы…";

    try {
        if (start >= movies.length) await loadBatch(signal);
        if (signal.aborted) return;
        const visible = movies.slice(start, start + pageSize);
        if (number !== page) results.scrollIntoView();
        page = number;
        renderMovies(visible);
        updatePagination();
        results.textContent = total
            ? `Фильмы ${start + 1}–${start + visible.length} из ${total}`
            : "Фильмы не найдены. Измените условия или сбросьте фильтры.";
    } catch (error) {
        if (signal.aborted) return;
        console.error(error);
        updatePagination();
        results.textContent = "Не удалось загрузить фильмы.";
        retry.hidden = false;
        retry.onclick = () => showPage(number);
    }
}

search.addEventListener("input", scheduleSearch);
yearSelect.addEventListener("change", reloadCatalog);
qualitySelect.addEventListener("change", reloadCatalog);
sortSelect.addEventListener("change", reloadCatalog);
filters.querySelector("button").addEventListener("click", resetFilters);
previous.addEventListener("click", () => showPage(page - 1));
next.addEventListener("click", () => showPage(page + 1));

function renderMovies(movies) {
    moviesContainer.innerHTML = "";

    movies.forEach(movie => {
        const card = document.createElement("a");
        card.classList.add("movie");
        card.href = `pages/movie/index.html?id=${encodeURIComponent(movie.identifier)}`;

        const image = document.createElement("img");
        image.src = `https://archive.org/services/img/${movie.identifier}`;
        image.alt = "";
        image.loading = "lazy";

        const title = document.createElement("h2");
        title.textContent = movie.title || movie.identifier;

        const year = document.createElement("p");
        year.textContent = [movie.year, getQuality(movie)].filter(Boolean).join(" · ");

        const label = document.createElement("span");
        label.textContent = "Смотреть фильм";

        card.append(image, title, year, label);

        moviesContainer.appendChild(card);
    });
}

reloadCatalog();
