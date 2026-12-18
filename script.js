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

const API_URL = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=year&fl[]=date&fl[]=downloads&rows=${movieIds.length}&output=json`;

const moviesContainer = document.querySelector(".movies");

const filters = document.querySelector(".filters");
const search = document.querySelector("#search");
const yearSelect = document.querySelector("#year");
const qualitySelect = document.querySelector("#quality");
const sortSelect = document.querySelector("#sort");
const results = document.querySelector("#results");
let allMovies = [];

function getQuality(movie) {
    // В нашем каталоге качество указано в идентификаторе фильма.
    return movie.identifier.match(/\b\d{3,4}p\b/i)?.[0].toLowerCase() || "";
}

function fillOptions(select, values) {
    const options = [...new Set(values.filter(Boolean))];
    options.sort((a, b) => parseInt(b) - parseInt(a));
    options.forEach(value => select.add(new Option(value, value)));
}

function filterByTitle(movies, text) {
    const query = text.trim().toLowerCase();
    return movies.filter(movie => movie.title.toLowerCase().includes(query));
}

function filterByYear(movies, year) {
    if (!year) return movies;
    return movies.filter(movie => String(movie.year) === year);
}

function filterByQuality(movies, quality) {
    if (!quality) return movies;
    return movies.filter(movie => movie.quality === quality);
}

function compareTitles(a, b) {
    return a.title.localeCompare(b.title, "ru", { ignorePunctuation: true, sensitivity: "base" });
}

function sortMovies(movies, order) {
    const sorted = [...movies];
    switch (order) {
        case "az":
            return sorted.sort(compareTitles);
        case "za":
            return sorted.sort((a, b) => compareTitles(b, a));
        case "downloads":
            return sorted.sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0));
        case "old":
            return sorted.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
        default:
            return sorted.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    }
}

function updateCatalog() {
    let movies = filterByTitle(allMovies, search.value);
    movies = filterByYear(movies, yearSelect.value);
    movies = filterByQuality(movies, qualitySelect.value);
    movies = sortMovies(movies, sortSelect.value);

    results.textContent = movies.length
        ? `Показано фильмов: ${movies.length} из ${allMovies.length}`
        : "Фильмы не найдены. Измените условия или сбросьте фильтры.";
    renderMovies(movies);
}

function resetFilters() {
    search.value = "";
    yearSelect.value = "";
    qualitySelect.value = "";
    sortSelect.value = "new";
    updateCatalog();
}

filters.addEventListener("input", updateCatalog);
filters.querySelector("button").addEventListener("click", resetFilters);

async function getMovies() {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Server error");
        }

        const data = await response.json();

        allMovies = data.response.docs.map(movie => ({
            ...movie,
            quality: getQuality(movie)
        }));

        fillOptions(yearSelect, allMovies.map(movie => movie.year));
        fillOptions(qualitySelect, allMovies.map(movie => movie.quality));
        filters.disabled = false;
        updateCatalog();

    } catch (error) {
        console.error(error);

        results.textContent = "Не удалось загрузить фильмы";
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
        year.textContent = [movie.year, movie.quality].filter(Boolean).join(" · ");

        const label = document.createElement("span");
        label.textContent = "Смотреть фильм";

        card.append(image, title, year, label);

        moviesContainer.appendChild(card);
    });
}

getMovies();
