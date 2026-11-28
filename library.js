// library.js — the Library tab: searchable articles with filters and bookmarks.
//
// The articles below are PLACEHOLDERS. Replace them with text your team has written
// or summarized from trusted sources, and fill in `source`, `date` and (optionally) `url`.
// Set `draft: false` once a person on the team has reviewed an item; drafts show a
// "Draft" badge so unreviewed text can't be mistaken for vetted advice.
//
// cat: "research" (new therapies, studies, diet) | "care" (care tips) | "you" (caregiver wellbeing)


const ARTICLES = [
  { id: "r1", cat: "research", draft: true, source: "", date: "", url: "",
    title: "New and emerging therapies",
    summary: "Placeholder: a plain-language summary of recent therapy news, reviewed by your team before it is published.",
    tags: "therapy treatment new research trial" },
  { id: "r2", cat: "research", draft: true, source: "", date: "", url: "",
    title: "Reading a clinical trial listing",
    summary: "Placeholder: what the terms mean and which questions to ask before agreeing to enroll.",
    tags: "clinical trial enrollment research" },
  { id: "r3", cat: "research", draft: true, source: "", date: "", url: "",
    title: "Diet and nutrition research",
    summary: "Placeholder: a summary of recent studies on diet and cognitive health, with a note on what changes when eating gets harder.",
    tags: "diet nutrition food eating research" },
  { id: "c1", cat: "care", draft: true, source: "", date: "", url: "",
    title: "Managing sundowning in the evening",
    summary: "Placeholder: routines, lighting and calming steps for late-afternoon restlessness.",
    tags: "sundowning agitation evening sleep restless" },
  { id: "c2", cat: "care", draft: true, source: "", date: "", url: "",
    title: "Keeping fluids up when appetite fades",
    summary: "Placeholder: practical ways to offer drinks and water-rich foods through the day.",
    tags: "hydration water diet fluids appetite" },
  { id: "c3", cat: "care", draft: true, source: "", date: "", url: "",
    title: "Safe movement and preventing falls",
    summary: "Placeholder: gentle movement ideas to confirm with the physician, and how to make the home safer.",
    tags: "exercise falls mobility stretches movement" },
  { id: "y1", cat: "you", draft: true, source: "", date: "", url: "",
    title: "Recognizing caregiver burnout",
    summary: "Placeholder: signs to watch for in yourself, and why noticing them early matters.",
    tags: "burnout stress tired mental health wellbeing" },
  { id: "y2", cat: "you", draft: true, source: "", date: "", url: "",
    title: "Finding respite care and asking for help",
    summary: "Placeholder: how to start the conversation with family and what to ask when comparing respite options.",
    tags: "respite help family support" },
  { id: "y3", cat: "you", draft: true, source: "", date: "", url: "",
    title: "A five-minute reset between tasks",
    summary: "Placeholder: short breathing and stretching breaks you can take in the next room.",
    tags: "stress breathing calm self care wellbeing" },
];

const ARTICLE_CATEGORY_LABELS = { research: "Research", care: "Care tip", you: "For you" };
const BOOKMARK_SVG = `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>`;

let query = "";
let filter = "all";

function initLibrary() {
  $("lib-search").addEventListener("input", (e) => {
    query = e.target.value;
    renderLibrary();
  });

  for (const btn of document.querySelectorAll("#lib-filters .chip-btn")) {
    btn.addEventListener("click", () => {
      filter = btn.dataset.filter;
      for (const b of document.querySelectorAll("#lib-filters .chip-btn")) {
        b.setAttribute("aria-pressed", String(b === btn));
      }
      renderLibrary();
    });
  }
  renderLibrary();
}

async function renderLibrary() {
  const saved = await getSaved();
  const needle = query.trim().toLowerCase();

  const matches = ARTICLES.filter((a) => {
    if (filter === "saved") return saved.includes(a.id);
    if (filter !== "all" && a.cat !== filter) return false;
    if (!needle) return true;
    return `${a.title} ${a.summary} ${a.tags}`.toLowerCase().includes(needle);
  }).filter((a) => {
    // The saved filter also respects the search box.
    if (filter !== "saved" || !needle) return true;
    return `${a.title} ${a.summary} ${a.tags}`.toLowerCase().includes(needle);
  });

  $("lib-count").textContent = `${matches.length} ${matches.length === 1 ? "item" : "items"}`;

  const list = $("lib-list");
  if (matches.length === 0) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = filter === "saved" && !needle
      ? "Nothing saved yet. Tap the bookmark on an item to keep it here."
      : "Nothing matches that search. Try a shorter word like \"sleep\" or \"diet\".";
    list.replaceChildren(p);
    return;
  }

  list.replaceChildren(...matches.map((a) => articleCard(a, saved.includes(a.id))));
}

function articleCard(article, isSaved) {
  const card = document.createElement("article");
  card.className = "card article";

  const top = document.createElement("div");
  top.className = "article-top";

  const tags = document.createElement("span");
  tags.className = "article-tags";
  const cat = document.createElement("span");
  cat.className = `tag cat-tag-${article.cat}`;
  cat.textContent = ARTICLE_CATEGORY_LABELS[article.cat];
  tags.appendChild(cat);
  if (article.draft) {
    const draft = document.createElement("span");
    draft.className = "tag draft-tag";
    draft.textContent = "Draft";
    tags.appendChild(draft);
  }

  const save = document.createElement("button");
  save.type = "button";
  save.className = "bookmark";
  save.innerHTML = BOOKMARK_SVG;
  save.setAttribute("aria-pressed", String(isSaved));
  save.setAttribute("aria-label", isSaved ? `Remove "${article.title}" from saved` : `Save "${article.title}" for later`);
  save.addEventListener("click", async () => {
    await toggleSaved(article.id);
    renderLibrary();
  });

  top.append(tags, save);

  const title = document.createElement("h3");
  title.textContent = article.title;

  const summary = document.createElement("p");
  summary.textContent = article.summary;

  const meta = document.createElement("p");
  meta.className = "hint article-meta";
  const source = article.source || "[add source]";
  const date = article.date || "[add date]";
  meta.textContent = `Source: ${source} · ${date}`;

  card.append(top, title, summary);
  if (article.url) {
    const link = document.createElement("a");
    link.href = article.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Read the original";
    card.appendChild(link);
  }
  card.appendChild(meta);
  return card;
}
