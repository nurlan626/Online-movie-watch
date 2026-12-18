const moviePage = new URL("pages/movie/index.html", document.currentScript.src);

function getQuality(movie) {
    // В нашем каталоге качество указано в идентификаторе фильма.
    return movie.identifier.match(/\b\d{3,4}p\b/i)?.[0].toLowerCase() || "";
}

function createMovieCard(movie) {
    const card = document.createElement("article");
    const link = document.createElement("a");
    card.classList.add("movie");
    link.href = moviePage + `?id=${encodeURIComponent(movie.identifier)}`;

    const image = document.createElement("img");
    image.addEventListener("error", () => image.remove());
    image.src = `https://archive.org/services/img/${movie.identifier}`;
    image.alt = "";
    image.loading = "lazy";

    const title = document.createElement("h2");
    const name = movie.title || movie.identifier;
    title.textContent = name;
    link.title = name;
    link.setAttribute("aria-label", "Смотреть фильм " + name);

    const year = document.createElement("p");
    year.textContent = [movie.year, getQuality(movie)].filter(Boolean).join(" · ");

    const label = document.createElement("span");
    label.textContent = "Смотреть фильм";

    card.append(image, year, title, label, link, createFavoriteButton(movie));

    return card;
}
