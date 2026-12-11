import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  cp,
  readFile,
  writeFile,
  readdir,
  mkdir,
  rm,
  stat,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { build, normalizeBase } from "../scripts/build.mjs";

const project = fileURLToPath(new URL("../", import.meta.url));
async function fixture(t, { publishedContent = false } = {}) {
  const source = await mkdtemp(path.join(os.tmpdir(), "campus-notes-test-"));
  t.after(() => rm(source, { recursive: true, force: true }));
  for (const item of ["content", "public", "site.config.json"])
    await cp(path.join(project, item), path.join(source, item), {
      recursive: true,
    });
  // Keep generator fixtures independent from the site's published articles.
  if (!publishedContent) {
    const fixturePosts = path.join(source, "content/posts");
    await rm(fixturePosts, { recursive: true });
    await mkdir(fixturePosts);
    await writeFile(path.join(fixturePosts, "course-planning.md"), note());
    await writeFile(path.join(fixturePosts, "library-first-visit.md"), note());
    const fixturePages = path.join(source, "content/pages");
    await rm(fixturePages, { recursive: true });
    await mkdir(fixturePages);
    await writeFile(
      path.join(fixturePages, "about.md"),
      "---\ntitle: このサイトについて\ndescription: テスト用の案内\nnavigation: true\n---\n案内",
    );
  }
  return source;
}
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map(async (entry) =>
        entry.isDirectory()
          ? files(path.join(directory, entry.name))
          : [path.join(directory, entry.name)],
      ),
    )
  ).flat();
}
const note = (extra = "", body = "## 新しい見出し\n\n本文です。") =>
  `---\ntitle: "追加した記事"\ndescription: "記事追加のテスト"\ndate: "2026-12-09"\ncategory: "学生生活"\n${extra}\n---\n${body}\n`;

test("all internal links, assets, and heading fragments resolve in the built site", async (t) => {
  const source = await fixture(t);
  const { posts, pages, outputPath } = await build({
    source,
    destination: path.join(source, "dist"),
  });
  assert.equal(posts.length, 2);
  assert.equal(pages.length, 1);
  for (const file of (await files(outputPath)).filter((file) =>
    file.endsWith(".html"),
  )) {
    const html = await readFile(file, "utf8");
    assert.match(html, /<html lang="ja">/);
    assert.doesNotMatch(
      html,
      /<meta[^>]*name="author"|PRIVATE_AUTHOR|user\.email|\.git\/|node_modules/,
    );
    for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (!raw.startsWith("/") && !raw.startsWith("#")) continue;
      const link = new URL(
        raw.replaceAll("&amp;", "&"),
        "https://example.test",
      );
      const target = raw.startsWith("#")
        ? file
        : path.join(
            outputPath,
            decodeURIComponent(link.pathname),
            link.pathname.endsWith("/") ? "index.html" : "",
          );
      assert.ok((await stat(target)).isFile(), `Broken link ${raw} in ${file}`);
      if (link.hash) {
        const content = await readFile(target, "utf8");
        assert.ok(
          content.includes(`id="${decodeURIComponent(link.hash.slice(1))}"`),
          `Broken fragment ${raw}`,
        );
      }
    }
  }
  const deployedFiles = (await files(outputPath)).map((file) =>
    path.relative(outputPath, file).replaceAll("\\", "/"),
  );
  assert.ok(
    deployedFiles.every(
      (file) =>
        file.endsWith(".html") ||
        file.startsWith("assets/") ||
        file === ".nojekyll",
    ),
  );
});

test("adding a Markdown note and nested standalone page creates their routes and navigation", async (t) => {
  const source = await fixture(t);
  await mkdir(path.join(source, "content/posts/library"), { recursive: true });
  await writeFile(
    path.join(source, "content/posts/library/new-note.md"),
    note("author: PRIVATE_AUTHOR"),
  );
  await mkdir(path.join(source, "content/pages/guides"), { recursive: true });
  await writeFile(
    path.join(source, "content/pages/guides/new-page.md"),
    "---\ntitle: 新しい固定ページ\ndescription: 固定ページの説明\nnavigation: true\n---\n\n本文",
  );
  const { outputPath, posts, pages } = await build({
    source,
    destination: path.join(source, "dist"),
  });
  assert.equal(posts.length, 3);
  assert.equal(pages.length, 2);
  const home = await readFile(path.join(outputPath, "index.html"), "utf8");
  assert.match(home, /href="\/notes\/library\/new-note\/"/);
  assert.match(home, /href="\/guides\/new-page\/"/);
  assert.doesNotMatch(home, /PRIVATE_AUTHOR/);
  assert.match(
    await readFile(
      path.join(outputPath, "notes/library/new-note/index.html"),
      "utf8",
    ),
    /追加した記事/,
  );
});

test("drafts stay out of pages, search data, related notes, and generated files", async (t) => {
  const source = await fixture(t);
  await writeFile(
    path.join(source, "content/posts/private-draft.md"),
    note("draft: true", "NEVER_PUBLISH_THIS"),
  );
  const { outputPath } = await build({
    source,
    destination: path.join(source, "dist"),
  });
  for (const file of (await files(outputPath)).filter((file) =>
    file.endsWith(".html"),
  ))
    assert.doesNotMatch(
      await readFile(file, "utf8"),
      /NEVER_PUBLISH_THIS|private-draft/,
    );
});

test("a project site base path applies to assets, article links, and Markdown links/images", async (t) => {
  const source = await fixture(t);
  await writeFile(
    path.join(source, "content/posts/base-test.md"),
    note("", "[案内](/about/)\n\n![本](/assets/favicon.svg)"),
  );
  const { outputPath } = await build({
    source,
    destination: path.join(source, "dist"),
    basePath: "/campus",
  });
  for (const file of (await files(outputPath)).filter((file) =>
    file.endsWith(".html"),
  )) {
    const html = await readFile(file, "utf8");
    for (const [, link] of html.matchAll(/(?:href|src)="(\/[^\"]*)"/g))
      assert.ok(link.startsWith("/campus/"), link);
  }
  const article = await readFile(
    path.join(outputPath, "notes/base-test/index.html"),
    "utf8",
  );
  assert.match(article, /href="\/campus\/about\/"/);
  assert.match(article, /src="\/campus\/assets\/favicon.svg"/);
  assert.throws(() => normalizeBase("//bad.example"));
  assert.throws(() => normalizeBase("/../outside"));
});

test("Markdown HTML and metadata cannot inject executable HTML; duplicate headings get unique IDs", async (t) => {
  const source = await fixture(t);
  await writeFile(
    path.join(source, "content/posts/escaping.md"),
    note(
      "",
      "<script>alert(1)</script>\n\n## 同じ見出し\n\n## 同じ見出し\n\n[危険](javascript:alert(1))",
    ).replace('title: "追加した記事"', "title: '<img src=x onerror=alert(1)>'"),
  );
  const { outputPath } = await build({
    source,
    destination: path.join(source, "dist"),
  });
  const html = await readFile(
    path.join(outputPath, "notes/escaping/index.html"),
    "utf8",
  );
  assert.doesNotMatch(html, /<script>alert|<img src=x|href="javascript:/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /id="同じ見出し"/);
  assert.match(html, /id="同じ見出し-2"/);
});

test("external embedded images fail the build instead of leaking visitor requests", async (t) => {
  const source = await fixture(t);
  await writeFile(
    path.join(source, "content/posts/image-test.md"),
    note("", "![外部画像](https://example.test/tracker.png)"),
  );
  await assert.rejects(
    build({ source, destination: path.join(source, "dist") }),
    /Images must use a local/,
  );
});

test("invalid article data and route collisions fail visibly", async (t) => {
  const source = await fixture(t);
  const filename = path.join(source, "content/posts/invalid.md");
  await writeFile(filename, note().replace("2026-12-09", "2026-02-30"));
  await assert.rejects(
    build({ source, destination: path.join(source, "dist") }),
    /valid YYYY-MM-DD/,
  );
  await writeFile(filename, note('draft: "false"'));
  await assert.rejects(
    build({ source, destination: path.join(source, "dist") }),
    /draft must be/,
  );
  await writeFile(
    filename,
    note().replace('category: "学生生活"', 'category: "未定義"'),
  );
  await assert.rejects(
    build({ source, destination: path.join(source, "dist") }),
    /Unknown category/,
  );
  await writeFile(filename, note('permalink: "/../outside/"'));
  await assert.rejects(
    build({ source, destination: path.join(source, "dist") }),
    /permalink must be a safe URL path/,
  );
  await rm(filename);
  await mkdir(path.join(source, "content/pages/notes"), { recursive: true });
  await writeFile(
    path.join(source, "content/pages/notes/course-planning.md"),
    "---\ntitle: 衝突\ndescription: 重複したURL\n---\n本文",
  );
  await assert.rejects(
    build({ source, destination: path.join(source, "dist") }),
    /Duplicate or reserved URL/,
  );
});

test("empty site builds with no blank featured link or broken article routes", async (t) => {
  const source = await fixture(t);
  const postsPath = path.join(source, "content/posts");
  await rm(postsPath, { recursive: true });
  await mkdir(postsPath);
  const { posts, outputPath } = await build({
    source,
    destination: path.join(source, "dist"),
  });
  assert.equal(posts.length, 0);
  const html = await readFile(path.join(outputPath, "index.html"), "utf8");
  assert.match(html, /まだノートはありません/);
  assert.doesNotMatch(html, /href="undefined"|class="featured"/);
});

test("copyable prompts preserve text safely and do not inflate reading time", async (t) => {
  const source = await fixture(t);
  const prompt =
    "# Instructions\n\n</code><script>alert(1)</script>\n" +
    "Long instruction.\n".repeat(500);
  await writeFile(
    path.join(source, "content/posts/prompt.md"),
    note("", "## コピー用プロンプト\n\n```prompt\n" + prompt + "```\n"),
  );
  const { posts, outputPath } = await build({
    source,
    destination: path.join(source, "dist"),
  });
  const post = posts.find((post) => post.path === "/notes/prompt/");
  assert.equal(post.minutes, 1);
  const html = await readFile(
    path.join(outputPath, "notes/prompt/index.html"),
    "utf8",
  );
  assert.match(html, /data-copy-prompt hidden/);
  assert.match(html, /<details><summary>プロンプト全文をひらく<\/summary>/);
  assert.match(html, /&lt;\/code&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert\(1\)/);
  assert.equal((html.match(/Long instruction\./g) || []).length, 500);
});

test("the setup guide is separate and linked before the Academic Express instructions", async (t) => {
  const source = await fixture(t, { publishedContent: true });
  const { posts, pages, outputPath } = await build({
    source,
    destination: path.join(source, "dist"),
  });
  assert.equal(posts.length, 2);
  assert.equal(pages.length, 1);
  assert.equal(
    posts.find((post) => post.path === "/notes/academic-express-3-chatgpt/")
      .sample,
    false,
  );
  assert.equal(
    posts.find((post) => post.path === "/chatgpt-chrome-setup/").category,
    "手続きと準備",
  );
  const article = await readFile(
    path.join(outputPath, "notes/academic-express-3-chatgpt/index.html"),
    "utf8",
  );
  const images = [...article.matchAll(/<img[^>]+src="([^"]+)"/g)];
  assert.equal(images.length, 2);
  for (const [, image] of images)
    assert.ok((await stat(path.join(outputPath, image))).isFile());
  for (const task of [
    "Vocabulary Bank",
    "Grammar Bank",
    "Reading",
    "Long Dialogue / Monologue",
    "ディクタン",
    "リスタン",
  ])
    assert.ok(article.includes(task));
  assert.ok(article.includes("## 6. 完了確認と最終報告"));
  const articleBody = article.slice(
    article.indexOf('<div class="prose">'),
    article.indexOf('<div class="article-end">'),
  );
  assert.doesNotMatch(
    articleBody,
    /アカウントがなければ|Computer Use|01-install-work|02-connect-chrome/,
  );
  const guideLink = 'href="/chatgpt-chrome-setup/"';
  assert.ok(article.includes(guideLink));
  assert.ok(article.indexOf(guideLink) < article.indexOf("<h2"));
  const setup = await readFile(
    path.join(outputPath, "chatgpt-chrome-setup/index.html"),
    "utf8",
  );
  assert.ok(setup.includes("アカウントがなければ"));
  assert.ok(setup.includes("Computer Use"));
  assert.ok(setup.includes('href="/notes/academic-express-3-chatgpt/"'));
  const setupImages = [...setup.matchAll(/<img[^>]+src="([^"]+)"/g)];
  assert.equal(setupImages.length, 2);
  for (const [, image] of setupImages)
    assert.ok((await stat(path.join(outputPath, image))).isFile());
  assert.ok(article.includes("プロンプトをコピー"));
  const home = await readFile(path.join(outputPath, "index.html"), "utf8");
  assert.match(home, /data-category="手続きと準備"/);
  assert.match(home, /href="\/chatgpt-chrome-setup\/"/);
  assert.doesNotMatch(
    home,
    /notes\/(?:course-planning|library-first-visit|report-checklist|student-portal|study-routine)\//,
  );
  for (const oldSlug of [
    "course-planning",
    "library-first-visit",
    "report-checklist",
    "student-portal",
    "study-routine",
  ])
    await assert.rejects(stat(path.join(outputPath, "notes", oldSlug)));
});
