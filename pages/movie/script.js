const id = new URLSearchParams(location.search).get("id");
const message = document.querySelector("#status");

function plainText(description) {
    const template = document.createElement("template");
    template.innerHTML = String(description || "");
    template.content.querySelectorAll("br, div, p").forEach(element => element.after("\n"));
    return template.content.textContent.trim().replace(/\n{3,}/g, "\n\n");
}

async function loadMovie() {
    if (!id || !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(id)) {
        message.textContent = "Выберите фильм в каталоге.";
        return;
    }

    const archive = "https://archive.org";
    const player = document.querySelector("#player");
    player.querySelector("iframe").src = `${archive}/embed/${id}`;
    player.querySelector("a").href = `${archive}/details/${id}`;
    player.hidden = false;

    try {
        const response = await fetch(`${archive}/metadata/${id}/metadata`);
        if (!response.ok) throw new Error(response.status);
        const { result: movie } = await response.json();
        if (!movie?.title) throw new Error("Movie not found");

        document.title = `${movie.title} | Online Cinema`;
        document.querySelector("h1").textContent = movie.title;
        document.querySelector("img").src = `${archive}/services/img/${id}`;
        document.querySelector("#date").textContent = movie.date || movie.year || "";
        document.querySelector("#description").textContent = plainText(movie.description);
        document.querySelector("article").hidden = false;
        const favorite = createFavoriteButton({
            identifier: id,
            title: movie.title,
            year: movie.year || movie.date?.slice(0, 4)
        }, true);
        document.querySelector("#date").after(favorite);
        refreshFavorites();
        message.hidden = true;
    } catch (error) {
        console.error(error);
        message.textContent = "Не удалось загрузить информацию о фильме.";
    }
}

loadMovie();
