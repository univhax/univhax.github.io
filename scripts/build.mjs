import { readFile, readdir, mkdir, writeFile, cp, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import MarkdownIt from "markdown-it";
import { parse } from "yaml";

const root = fileURLToPath(new URL("../", import.meta.url));
export const escapeHtml = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const book =
  '<svg viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M14 7c-4-3-8-3-11-2v17c4-1 7-1 11 2 4-3 7-3 11-2V5c-3-1-7-1-11 2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M14 7v17M7 10l3 1M7 14l3 1M18 11l3-1M18 15l3-1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const searchIcon =
  '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" stroke-width="1.7"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

export function normalizeBase(value = "") {
  if (!value || value === "/") return "";
  if (
    !/^\/[a-zA-Z0-9_/-]+\/?$/.test(value) ||
    value.includes("..") ||
    value.includes("//")
  )
    throw new Error(
      "SITE_BASE_PATH must be a safe URL path such as /campus-notes",
    );
  return value.replace(/\/$/, "");
}

async function markdownFiles(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const results = await Promise.all(
    entries.map(async (entry) => {
      const name = path.posix.join(prefix, entry.name);
      if (entry.isDirectory())
        return markdownFiles(path.join(directory, entry.name), name);
      return entry.isFile() && entry.name.endsWith(".md") ? [name] : [];
    }),
  );
  return results.flat().sort();
}

export async function build({
  source = root,
  destination = path.join(root, "dist"),
  basePath = process.env.SITE_BASE_PATH || "",
} = {}) {
  const base = normalizeBase(basePath);
  const url = (p) => `${base}${p}`;
  const config = JSON.parse(
    await readFile(path.join(source, "site.config.json"), "utf8"),
  );
  if (
    !config.title ||
    !Array.isArray(config.categories) ||
    !config.categories.length
  )
    throw new Error("Site title and categories are required");
  const e = escapeHtml;
  const markdown = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: true,
  });
  const defaultFence = markdown.renderer.rules.fence;
  markdown.renderer.rules.fence = (tokens, idx, options, env, self) => {
    if (tokens[idx].info.trim() !== "prompt")
      return defaultFence(tokens, idx, options, env, self);
    return `<section class="prompt-card" aria-label="コピー用プロンプト"><div class="prompt-toolbar"><span>そのまま使えるプロンプト</span><button type="button" class="prompt-copy" data-copy-prompt hidden>プロンプトをコピー</button></div><p class="prompt-status" role="status" aria-live="polite" data-copy-status></p><details><summary>プロンプト全文をひらく</summary><pre class="prompt-code" tabindex="0"><code>${e(tokens[idx].content)}</code></pre></details><p class="prompt-fallback">コピーできない場合は、全文をひらいて選択・コピーしてください。</p></section>`;
  };
  const defaultLink =
    markdown.renderer.rules.link_open ||
    ((tokens, idx, options, env, self) =>
      self.renderToken(tokens, idx, options));
  markdown.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = tokens[idx].attrGet("href");
    if (href?.startsWith("/") && !href.startsWith("//"))
      tokens[idx].attrSet("href", url(href));
    return defaultLink(tokens, idx, options, env, self);
  };
  // Images are local-only; remote embeds can expose readers to third-party tracking.
  const defaultImage = markdown.renderer.rules.image;
  markdown.renderer.rules.image = (tokens, idx, options, env, self) => {
    const src = tokens[idx].attrGet("src") || "";
    if (!src.startsWith("/assets/") || src.includes(".."))
      throw new Error("Images must use a local /assets/ path");
    tokens[idx].attrSet("src", url(src));
    tokens[idx].attrSet("loading", "lazy");
    return defaultImage(tokens, idx, options, env, self);
  };
  const load = async (kind) => {
    const directory = path.join(source, "content", kind);
    const documents = [];
    for (const file of await markdownFiles(directory)) {
      if (!/^[a-z0-9][a-z0-9/-]*\.md$/.test(file))
        throw new Error(`Use lowercase Latin slugs for filenames: ${file}`);
      const text = await readFile(path.join(directory, file), "utf8");
      const match = text.match(
        /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/,
      );
      if (!match) throw new Error(`Missing front matter: ${file}`);
      const data = parse(match[1]);
      if (!data || typeof data !== "object" || Array.isArray(data))
        throw new Error(`Invalid front matter: ${file}`);
      if (data.draft !== undefined && typeof data.draft !== "boolean")
        throw new Error(`draft must be true or false: ${file}`);
      if (data.draft === true) continue;
      if (
        data.permalink !== undefined &&
        (typeof data.permalink !== "string" ||
          !/^\/(?:[a-z0-9][a-z0-9-]*\/)+$/.test(data.permalink))
      )
        throw new Error(
          `permalink must be a safe URL path ending with /: ${file}`,
        );
      if (
        typeof data.title !== "string" ||
        !data.title.trim() ||
        typeof data.description !== "string" ||
        !data.description.trim()
      )
        throw new Error(`title and description are required: ${file}`);
      if (kind === "posts") {
        if (!config.categories.includes(data.category))
          throw new Error(`Unknown category: ${file}`);
        if (
          typeof data.date !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
          !Number.isFinite(Date.parse(data.date)) ||
          new Date(data.date).toISOString().slice(0, 10) !== data.date
        )
          throw new Error(`Use a valid YYYY-MM-DD date: ${file}`);
      }
      const headings = [];
      const ids = new Map();
      markdown.renderer.rules.heading_open = (
        tokens,
        idx,
        options,
        env,
        self,
      ) => {
        const title = tokens[idx + 1].content;
        const stem =
          title
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, "-")
            .replace(/^-|-$/g, "") || "section";
        const n = (ids.get(stem) || 0) + 1;
        ids.set(stem, n);
        const id = `${stem}${n === 1 ? "" : `-${n}`}`;
        tokens[idx].attrSet("id", id);
        if (tokens[idx].tag === "h2") headings.push({ title, id });
        return self.renderToken(tokens, idx, options);
      };
      const body = markdown.render(match[2]);
      const readingText = markdown
        .parse(match[2], {})
        .filter(
          (token) => token.type !== "fence" || token.info.trim() !== "prompt",
        )
        .map((token) => token.content)
        .join("");
      const slug = file.slice(0, -3);
      documents.push({
        title: data.title,
        description: data.description,
        date: data.date,
        category: data.category,
        sample: data.sample === true,
        pinned: data.pinned === true,
        navigation: data.navigation === true,
        body,
        headings,
        search: `${data.title} ${data.description} ${match[2]}`,
        minutes: Math.max(1, Math.ceil(readingText.length / 500)),
        path:
          data.permalink ??
          (kind === "posts" ? `/notes/${slug}/` : `/${slug}/`),
      });
    }
    return documents;
  };
  const posts = (await load("posts")).sort(
    (a, b) => b.date.localeCompare(a.date) || a.path.localeCompare(b.path),
  );
  const pages = await load("pages");
  const routes = new Set(["/", "/404.html"]);
  for (const item of [...posts, ...pages]) {
    if (routes.has(item.path) || item.path.startsWith("/assets/"))
      throw new Error(`Duplicate or reserved URL: ${item.path}`);
    routes.add(item.path);
  }
  const date = (value) => value.replaceAll("-", ".");
  const badge = (p) =>
    `<span class="category category-${Math.max(0, config.categories.indexOf(p.category))}">${e(p.category)}</span>${p.sample ? '<span class="sample-label">サンプル</span>' : ""}`;
  const layout = ({
    title,
    description,
    content,
    active = "",
    article = false,
  }) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(title ? `${title} | ${config.title}` : config.title)}</title><meta name="description" content="${e(description || config.description)}"><meta name="referrer" content="strict-origin-when-cross-origin"><meta name="color-scheme" content="light"><meta property="og:title" content="${e(title || config.title)}"><meta property="og:description" content="${e(description || config.description)}"><meta property="og:type" content="${article ? "article" : "website"}"><meta property="og:locale" content="ja_JP"><link rel="icon" type="image/svg+xml" href="${url("/assets/favicon.svg")}"><link rel="stylesheet" href="${url("/assets/style.css")}"><script src="${url("/assets/site.js")}" defer></script></head>
<body><a class="skip-link" href="#main">本文へスキップ</a><header class="site-header"><div class="container header-inner"><a class="brand" href="${url("/")}"><span class="brand-icon">${book}</span><span>${e(config.title)}<small>CAMPUS NOTES</small></span></a><nav aria-label="メインナビゲーション"><a href="${url("/#notes")}"${active === "home" ? ' aria-current="page"' : ""}>記事一覧</a>${pages
    .filter((p) => p.navigation)
    .map(
      (p) =>
        `<a href="${url(p.path)}"${active === p.path ? ' aria-current="page"' : ""}>${e(p.title)}</a>`,
    )
    .join("")}</nav></div></header>
<main id="main">${content}</main><footer class="site-footer"><div class="container footer-inner"><a class="footer-brand" href="${url("/")}">${book}<span>${e(config.title)}</span></a><p>学びと暮らしに、ちいさな道しるべ。</p><a href="${url("/about/")}">このサイトについて</a><span class="footer-note">大学情報の個人メディア</span></div></footer></body></html>`;
  const card = (p) =>
    `<article class="note-card" data-note data-category="${e(p.category)}" data-search="${e(p.search)}"><div class="card-meta">${badge(p)}</div><h3><a href="${url(p.path)}">${e(p.title)}</a></h3><p>${e(p.description)}</p><div class="card-bottom"><time datetime="${p.date}">${date(p.date)}</time><span>${p.minutes}分で読める</span><span class="card-book" aria-hidden="true">${book}</span></div></article>`;
  const featured = posts.find((p) => p.pinned) || posts[0];
  const home = `<section class="hero"><div class="container hero-inner"><div class="hero-copy"><span class="eyebrow"><span></span> 学びと暮らしの、小さなノート</span><h1>大学生活の「知りたい」を、<br><em>ひとつずつ。</em></h1><p>履修のこと、図書館のこと、日々のちょっとしたこと。<br class="desktop-break">大学生活に役立つ情報を、読みやすくまとめました。</p><a class="primary-link" href="#notes">ノートをひらく ${book}</a></div><div class="hero-art" aria-hidden="true"><div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div><span class="art-spark spark-one">✳</span><span class="art-spark spark-two">＋</span><div class="paper paper-back"></div><div class="paper paper-front"><span class="paper-label">MY CAMPUS NOTES</span><span class="paper-book">${book}</span><strong>知っておくと、<br>ちょっといいこと。</strong><div class="paper-lines"><i></i><i></i><i></i></div><span class="paper-footer">日々の学びに、栞をひとつ。</span></div><div class="art-tag">今日の「なるほど」を見つけよう</div></div></div></section>
<div class="container home-content">${featured ? `<section class="featured" aria-label="はじめに読みたい記事"><div class="featured-icon">${book}<span>はじめの一冊</span></div><div class="featured-copy"><div class="card-meta">${badge(featured)}</div><h2><a href="${url(featured.path)}">${e(featured.title)}</a></h2><p>${e(featured.description)}</p></div><a class="featured-link" href="${url(featured.path)}">この記事を読む</a></section>` : ""}
<section id="notes" class="notes-section" aria-labelledby="notes-title"><div class="section-heading"><div><span class="eyebrow">THE NOTEBOOK</span><h2 id="notes-title">ノート一覧<span>${posts.length} articles</span></h2></div><p>気になるテーマから、探してみよう。</p></div><div class="content-columns"><div class="notes-main"><form class="search-form" role="search" data-search-form hidden><label class="search-box">${searchIcon}<span class="sr-only">記事を検索</span><input type="search" name="q" placeholder="キーワードでノートを探す" autocomplete="off" data-search-input><kbd aria-hidden="true">検索</kbd></label></form><div class="filters" role="group" aria-label="カテゴリで絞り込む" data-filters hidden><button type="button" class="filter-button active" data-filter="" aria-pressed="true">すべて<span>${posts.length}</span></button>${config.categories.map((c) => `<button type="button" class="filter-button" data-filter="${e(c)}" aria-pressed="false">${e(c)}</button>`).join("")}</div><div class="results-line"><span data-results role="status" aria-live="polite">${posts.length}件のノート</span><span>新しい順</span></div><div class="notes-grid">${posts.map(card).join("")}</div><div class="empty-state" data-empty hidden>${searchIcon}<h3>該当するノートがありません</h3><p>キーワードを短くするか、別のカテゴリで探してみてください。</p><button class="text-button" type="button" data-reset>検索条件をリセット</button></div>${!posts.length ? '<p class="no-posts">まだノートはありません。最初の一冊をお待ちください。</p>' : ""}<noscript><p class="noscript-note">すべての記事を表示しています。ページ内検索もご利用いただけます。</p></noscript></div><aside class="sidebar"><section class="welcome-box"><span class="sidebar-icon">${book}</span><h2>このノートについて</h2><p>知っていると少し助かる。<br>そんな大学の情報を、<br>一冊のノートのように。</p><a href="${url("/about/")}">このサイトについて</a></section><section class="category-box"><h2>テーマから探す</h2>${config.categories.map((c, i) => `<a href="${url("/")}?category=${encodeURIComponent(c)}#notes"><span class="category-dot dot-${i}"></span>${e(c)}<span class="category-count">${posts.filter((p) => p.category === c).length}</span></a>`).join("")}</section><div class="sidebar-tip"><span>栞のひとこと</span><p>大切な日程や条件は、<br>大学の公式案内でも<br>確認しておこう。</p></div></aside></div></section><div class="closing-note">${book}<p>ひとつ知ると、明日が少し変わる。<br><span>あなたの大学生活に、小さな栞を。</span></p></div></div>`;
  const outputs = [
    { route: "/", html: layout({ content: home, active: "home" }) },
  ];
  for (const p of posts) {
    const related = posts
      .filter((other) => other.path !== p.path)
      .sort(
        (a, b) =>
          Number(b.category === p.category) - Number(a.category === p.category),
      )
      .slice(0, 2);
    const content = `<div class="container article-shell"><nav class="breadcrumb" aria-label="パンくずリスト"><a href="${url("/")}">ホーム</a><span aria-hidden="true">/</span><a href="${url("/")}?category=${encodeURIComponent(p.category)}#notes">${e(p.category)}</a><span aria-hidden="true">/</span><span>ノート</span></nav><div class="article-columns"><article class="article"><header class="article-header"><div class="card-meta">${badge(p)}</div><h1>${e(p.title)}</h1><p class="article-description">${e(p.description)}</p><div class="article-meta"><time datetime="${p.date}">${date(p.date)}</time><span>${p.minutes}分で読める</span></div></header>${p.sample ? '<div class="sample-notice"><strong>記事サンプル</strong><p>サイトの使い方を示す一般的な記事例です。特定の大学の制度・日程を案内するものではありません。</p></div>' : ""}<div class="prose">${p.body}</div><div class="article-end"><span>情報を確かめるときは、大学の公式案内もご確認ください。</span><a href="${url("/#notes")}">ノート一覧に戻る</a></div></article>${p.headings.length ? `<aside class="toc"><p>このノートの内容</p><nav aria-label="記事の目次">${p.headings.map((h) => `<a href="#${e(h.id)}">${e(h.title)}</a>`).join("")}</nav></aside>` : ""}</div>${related.length ? `<section class="related"><div class="section-heading"><h2>こちらのノートも</h2><a href="${url("/#notes")}">すべて見る</a></div><div class="notes-grid">${related.map(card).join("")}</div></section>` : ""}</div>`;
    outputs.push({
      route: p.path,
      html: layout({
        title: p.title,
        description: p.description,
        content,
        article: true,
      }),
    });
  }
  for (const p of pages)
    outputs.push({
      route: p.path,
      html: layout({
        title: p.title,
        description: p.description,
        active: p.path,
        content: `<div class="container page-shell"><nav class="breadcrumb" aria-label="パンくずリスト"><a href="${url("/")}">ホーム</a><span aria-hidden="true">/</span><span>${e(p.title)}</span></nav><article class="standalone-page"><span class="eyebrow">CAMPUS NOTES</span><h1>${e(p.title)}</h1><p class="article-description">${e(p.description)}</p><div class="prose">${p.body}</div><a class="primary-link" href="${url("/#notes")}">ノート一覧をひらく ${book}</a></article></div>`,
      }),
    });
  outputs.push({
    route: "/404.html",
    html: layout({
      title: "ページが見つかりません",
      content: `<section class="container not-found"><span class="eyebrow">404 / NOT FOUND</span><span class="not-found-book">${book}</span><h1>このページは見つかりませんでした。</h1><p>URLが変わったか、まだ書かれていないノートかもしれません。</p><a class="primary-link" href="${url("/")}">ホームに戻る</a></section>`,
    }),
  });
  // Only the generated pages and public assets are deployed. No source/Git metadata is copied.
  const outputPath = path.resolve(destination);
  const sourcePath = path.resolve(source);
  if (
    outputPath === sourcePath ||
    sourcePath.startsWith(`${outputPath}${path.sep}`) ||
    outputPath !== path.join(sourcePath, "dist")
  )
    throw new Error(
      "Build destination must be a dist directory and cannot contain the source",
    );
  await mkdir(outputPath, { recursive: true });
  await rm(outputPath, { recursive: true, force: true });
  await mkdir(outputPath, { recursive: true });
  for (const item of outputs) {
    const filename = path.join(
      outputPath,
      item.route === "/"
        ? "index.html"
        : item.route.endsWith(".html")
          ? item.route.slice(1)
          : `${item.route.slice(1)}index.html`,
    );
    await mkdir(path.dirname(filename), { recursive: true });
    await writeFile(filename, item.html);
  }
  await cp(
    path.join(source, "public", "assets"),
    path.join(outputPath, "assets"),
    { recursive: true },
  );
  await writeFile(path.join(outputPath, ".nojekyll"), "");
  console.log(
    `Built ${posts.length} notes, ${pages.length} pages, and a 404 page → ${outputPath}`,
  );
  return { posts, pages, outputPath };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
)
  await build();
