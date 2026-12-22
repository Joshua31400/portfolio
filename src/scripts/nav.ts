// La barre de navigation prend la couleur de la section qui passe dessous.
const nav = document.querySelector<HTMLElement>('.nav')!;
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && (nav.dataset.tone = (e.target as HTMLElement).dataset.tone)),
  { rootMargin: '-32px 0px -95% 0px' },
);
document.querySelectorAll('[data-tone]:not(.nav)').forEach((s) => io.observe(s));
