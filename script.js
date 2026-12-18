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

const API_URL = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=year&sort[]=year%20desc&rows=10&output=json`;

const moviesContainer = document.querySelector(".movies");

async function getMovies() {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Server error");
        }

        const data = await response.json();

        const movies = data.response.docs;

        console.log(movies);

        renderMovies(movies);

    } catch (error) {
        console.error(error);

        moviesContainer.textContent = "Не удалось загрузить фильмы";
    }
}

function renderMovies(movies) {
    moviesContainer.innerHTML = "";

    movies.forEach(movie => {
        const card = document.createElement("article");
        card.classList.add("movie");

        const image = document.createElement("img");
        image.src = `https://archive.org/services/img/${movie.identifier}`;
        image.alt = movie.title;

        const title = document.createElement("h2");
        title.textContent = movie.title;

        const year = document.createElement("p");
        year.textContent = `Год: ${movie.year}`;

        const link = document.createElement("a");
        link.href = `https://archive.org/embed/${movie.identifier}`;
        link.textContent = "Смотреть фильм";
        link.target = "_blank";

        card.append(image, title, year, link);

        moviesContainer.appendChild(card);
    });
}

getMovies();