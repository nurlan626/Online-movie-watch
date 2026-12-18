const trailers = [
    ["Аватар: Путь воды", "youtube-go-shGSz0dM", "go-shGSz0dM.mp4"],
    ["Головоломка 2", "inside-out-2-2024-official-trailer-4k-prores", "Inside_Out_2___Official_Trailer.mp4"],
    ["Человек-паук: Паутина вселенных", "youtube-Tt9oNCsWY2E", "Tt9oNCsWY2E.mp4"],
    ["Кот в сапогах 2: Последнее желание", "youtube-SJ_tQKAchk8", "SJ_tQKAchk8.mp4"],
    ["Ходячий замок", "howls.moving.castle.2004.deu.trailer", "Howls.Moving.Castle.2004.DEU.Trailer.mp4"],
    ["Бэтмен: Долгий Хэллоуин. Часть 1", "youtube-FD73jJcSQ6k", "FD73jJcSQ6k.mp4"],
    ["Монстры на каникулах: Трансформания", "youtube-LUNvGeaMlWM", "LUNvGeaMlWM.mp4"],
    ["Ван-Пис: Красный", "youtube-EB65MmxwzMI", "EB65MmxwzMI.mp4"],
    ["Щенячий патруль в кино", "youtube-BkvFkEIeKr8", "BkvFkEIeKr8.mp4"],
    ["Бэтмен и Супермен: Битва Суперсыновей", "youtube-VddvQqQfB0A", "VddvQqQfB0A.mp4"],
    ["Окно во двор", "HitchcockTrailers", "1954RearWindow.mp4"],
    ["Головокружение", "HitchcockTrailers", "1958Vertigo.mp4"]
];

const feed = document.querySelector("#feed");
const previous = document.querySelector("#prev");
const next = document.querySelector("#next");
const template = document.querySelector("#slide");
let current = -1;
let muted = true;

function goTo(index) {
    if (index < 0 || index >= trailers.length) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    feed.scrollTo({ top: index * feed.clientHeight, behavior: reduced ? "instant" : "smooth" });
}

function createSlide([title, id, file], index) {
    const slide = template.content.firstElementChild.cloneNode(true);
    const video = slide.querySelector("video");
    const status = slide.querySelector("p");
    slide.querySelector("h2").textContent = title;
    slide.querySelector("a").href = `https://archive.org/details/${id}`;
    video.setAttribute("aria-label", title);
    video.dataset.src = `https://archive.org/download/${id}/${encodeURIComponent(file)}`;
    video.addEventListener("volumechange", () => {
        if (index === current) muted = video.muted;
    });
    video.addEventListener("playing", () => {
        status.textContent = "";
        if (index !== current) video.pause();
    });
    video.addEventListener("error", () => {
        status.textContent = "Трейлер недоступен. Перейдите к следующему или откройте источник.";
    });
    video.addEventListener("ended", () => {
        if (index === current) goTo(index + 1);
    });
    return slide;
}

async function activate(index) {
    if (index === current) return;
    const old = feed.children[current]?.querySelector("video");
    if (old) {
        old.pause();
        old.removeAttribute("src");
        old.load();
    }

    current = index;
    previous.disabled = index === 0;
    next.disabled = index === trailers.length - 1;
    document.querySelector("#counter").textContent = `${index + 1} / ${trailers.length}`;
    const slide = feed.children[index];
    const video = slide.querySelector("video");
    const status = slide.querySelector("p");
    status.textContent = "Загружаем трейлер…";
    video.muted = muted;
    video.src = video.dataset.src;
    try {
        await video.play();
    } catch (error) {
        if (current !== index || video.error) return;
        status.textContent = "Нажмите ▶ для воспроизведения.";
    }
}

feed.append(...trailers.map(createSlide));
const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (entry.intersectionRatio >= 0.6) {
            activate(Array.from(feed.children).indexOf(entry.target));
        }
    }
}, { root: feed, threshold: 0.6 });

for (const slide of feed.children) observer.observe(slide);
previous.addEventListener("click", () => goTo(current - 1));
next.addEventListener("click", () => goTo(current + 1));
document.addEventListener("keydown", event => {
    if (document.fullscreenElement || event.target.tagName === "VIDEO") return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        goTo(current + (event.key === "ArrowDown" ? 1 : -1));
    }
});
