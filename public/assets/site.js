(() => {
  for (const button of document.querySelectorAll("[data-copy-prompt]")) {
    const card = button.closest(".prompt-card");
    const status = card.querySelector("[data-copy-status]");
    button.hidden = false;
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(
          card.querySelector(".prompt-code code").textContent,
        );
        status.textContent =
          "コピーしました。ChatGPTの入力欄に貼り付けてください。";
      } catch {
        card.querySelector("details").open = true;
        status.textContent =
          "コピーできませんでした。下の全文を選択してコピーしてください。";
      }
    });
  }
})();

(() => {
  const form = document.querySelector("[data-search-form]");
  if (!form) return;
  const input = document.querySelector("[data-search-input]");
  const filters = document.querySelector("[data-filters]");
  const buttons = [...filters.querySelectorAll("[data-filter]")];
  const cards = [...document.querySelectorAll("[data-note]")];
  const results = document.querySelector("[data-results]");
  const empty = document.querySelector("[data-empty]");
  let category = "";
  const normalize = (value) =>
    value.normalize("NFKC").toLocaleLowerCase("ja").trim();
  const index = cards.map((card) => ({
    card,
    text: normalize(card.dataset.search),
  }));

  function filter({ updateUrl = true } = {}) {
    const terms = normalize(input.value).split(/\s+/).filter(Boolean);
    let count = 0;
    for (const { card, text } of index) {
      const visible =
        (!category || card.dataset.category === category) &&
        terms.every((term) => text.includes(term));
      card.hidden = !visible;
      if (visible) count++;
    }
    for (const button of buttons) {
      const active = button.dataset.filter === category;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    results.textContent = `${count}件のノート${category ? ` · ${category}` : ""}`;
    empty.hidden = count > 0 || cards.length === 0;
    if (updateUrl) {
      const url = new URL(location.href);
      const query = input.value.trim();
      if (query) url.searchParams.set("q", query);
      else url.searchParams.delete("q");
      if (category) url.searchParams.set("category", category);
      else url.searchParams.delete("category");
      history.replaceState(null, "", url);
    }
  }
  function readUrl() {
    const params = new URLSearchParams(location.search);
    input.value = params.get("q") || "";
    category = buttons.some(
      (button) => button.dataset.filter === params.get("category"),
    )
      ? params.get("category")
      : "";
    filter({ updateUrl: false });
  }
  form.hidden = false;
  filters.hidden = false;
  input.addEventListener("input", () => filter());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    filter();
  });
  buttons.forEach((button) =>
    button.addEventListener("click", () => {
      category = button.dataset.filter;
      filter();
    }),
  );
  document.querySelector("[data-reset]").addEventListener("click", () => {
    input.value = "";
    category = "";
    filter();
    input.focus();
  });
  window.addEventListener("popstate", readUrl);
  readUrl();
})();
