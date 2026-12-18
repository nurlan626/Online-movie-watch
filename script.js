const movieIds = [
    "the-shadows-edge-2025-720p",
    "manhole-2023-1080p-blu-ray",
    "mom-is-that-you-2023-1080p-blu-ray",
    "analog-2023-1080p-blu-ray",
    "bad-lands-2023-1080p-webrip",
    "yudo-the-way-of-the-bath-2022-1080p-blu-ray",
    "dont-call-it-mystery-the-movie-2023-1080p-blu-ray",
    "the-blue-skies-at-your-feet-2022-1080p-webrip",
    "love-is-light-2022-1080p-blu-ray",
    "xxx-holic-2022-1080p-webrip"
];

const query = `identifier:(${movieIds.join(" OR ")})`;

const API_URL = "https://archive.org/advancedsearch.php";

const moviesContainer = document.querySelector(".movies");

const filters = document.querySelector(".filters");
const search = document.querySelector("#search");
const yearSelect = document.querySelector("#year");
const qualitySelect = document.querySelector("#quality");
const sortSelect = document.querySelector("#sort");
const results = document.querySelector("#results");
let activeRequest;
let searchTimer;
let catalogSize;

function getQuality(movie) {
    // В нашем каталоге качество указано в идентификаторе фильма.
    return movie.identifier.match(/\b\d{3,4}p\b/i)?.[0].toLowerCase() || "";
}

function fillOptions(select, values) {
    const options = [...new Set(values.filter(Boolean))];
    options.sort((a, b) => parseInt(b) - parseInt(a));
    options.forEach(value => select.add(new Option(value, value)));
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
    url.searchParams.set("sort[]", sortSelect.value);
    url.searchParams.set("rows", movieIds.length);
    url.searchParams.set("output", "json");
    for (const field of ["identifier", "title", "year"]) {
        url.searchParams.append("fl[]", field);
    }
    return url;
}

function resetFilters() {
    search.value = "";
    yearSelect.value = "";
    qualitySelect.value = "";
    sortSelect.selectedIndex = 0;
    getMovies();
}

function scheduleSearch() {
    activeRequest?.abort();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(getMovies, 350);
}

search.addEventListener("input", scheduleSearch);
yearSelect.addEventListener("change", getMovies);
qualitySelect.addEventListener("change", getMovies);
sortSelect.addEventListener("change", getMovies);
filters.querySelector("button").addEventListener("click", resetFilters);

async function getMovies() {
    clearTimeout(searchTimer);
    activeRequest?.abort();
    activeRequest = new AbortController();
    const { signal } = activeRequest;
    results.textContent = "Загружаем фильмы…";

    try {
        const response = await fetch(buildMoviesUrl(), { signal });
        if (!response.ok) throw new Error(response.status);

        const data = await response.json();
        if (signal.aborted) return;
        const { docs, numFound } = data.response;

        // Списки вариантов заполняем только при первой загрузке всего каталога.
        if (catalogSize === undefined) {
            fillOptions(yearSelect, docs.map(movie => movie.year));
            fillOptions(qualitySelect, docs.map(getQuality));
            catalogSize = numFound;
            filters.disabled = false;
        }

        renderMovies(docs);
        results.textContent = numFound
            ? `Показано фильмов: ${numFound} из ${catalogSize}`
            : "Фильмы не найдены. Измените условия или сбросьте фильтры.";
    } catch (error) {
        if (signal.aborted) return;
        console.error(error);
        moviesContainer.replaceChildren();
        results.textContent = "Не удалось загрузить фильмы. Попробуйте ещё раз.";
    }
}

function renderMovies(movies) {
    moviesContainer.innerHTML = "";

    movies.forEach(movie => {
        const card = document.createElement("a");
        card.classList.add("movie");
        card.href = `pages/movie/index.html?id=${encodeURIComponent(movie.identifier)}`;

        const image = document.createElement("img");
        image.src = `https://archive.org/services/img/${movie.identifier}`;
        image.alt = "";

        const title = document.createElement("h2");
        title.textContent = movie.title;

        const year = document.createElement("p");
        year.textContent = [movie.year, getQuality(movie)].filter(Boolean).join(" · ");

        const label = document.createElement("span");
        label.textContent = "Смотреть фильм";

        card.append(image, title, year, label);

        moviesContainer.appendChild(card);
    });
}

getMovies();
