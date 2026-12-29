// Writes the text of the .htaccess file and of the "not found" page.
// Nothing here uses mod_rewrite: a "RewriteEngine On" in this folder would switch off
// the rules of the folder above it, such as the one that sends people to https.

export const BEGIN = "# BEGIN typedoc-plugin-htaccess";
export const END = "# END typedoc-plugin-htaccess";

/** "docs", "/docs" or "https://example.com/docs/" to "/docs/". "" when there is no path. */
export function basePath(base, hostedBaseUrl) {
    let path = base;
    if (!path && hostedBaseUrl) path = new URL(hostedBaseUrl).pathname;
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) path = new URL(path).pathname;
    return `/${path}/`.replace(/\/{2,}/g, "/");
}

const word = (s) => (/[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);

/** Problems of the redirects, as sentences. An empty list when all is well. */
export function redirectProblems(redirects) {
    const problems = [];
    for (const [from, to] of Object.entries(redirects)) {
        if (typeof to !== "string" || !to.trim()) problems.push(`"${from}" has no target`);
        else if (/[\r\n]/.test(from + to)) problems.push(`"${from.trim()}" has a line break in it`);
        else if (/^[a-z]+:/i.test(from) || /[?#]/.test(from)) {
            problems.push(`"${from}" has to be the path of a page in this documentation, without ? or #`);
        } else if (clean(from) === clean(to)) problems.push(`"${from}" points to itself`);
    }
    return problems;
}

const clean = (path) => path.replace(/^\.?\//, "");

function target(to, base) {
    // Spaces and letters outside ASCII are written as the browser needs them.
    const address = encodeURI(/^https?:\/\//i.test(to) ? to : base + clean(to));
    return address.replace(/%25([0-9a-f]{2})/gi, "%$1");
}

/**
 * @param {object} o
 * @param {string} o.base Path of the documentation on the site, "" when it is not known
 * @param {boolean} o.cacheBust TypeDoc's option of the same name
 * @param {boolean} o.noIndex Ask search engines to leave these pages out
 * @param {Record<string, string>} o.redirects Old page to new page
 * @param {string} o.own Lines of the user
 */
export function htaccess({ base, cacheBust, noIndex, redirects, own }) {
    const lines = [BEGIN, "DirectoryIndex index.html", "Options -Indexes", "AddDefaultCharset UTF-8"];

    if (base) lines.push(`ErrorDocument 404 ${base}404.html`);

    const list = base ? Object.entries(redirects) : [];
    if (list.length) {
        lines.push("", "# Pages that moved");
        for (const [from, to] of list) {
            lines.push(`Redirect 301 ${word(base + clean(from))} ${target(to, base)}`);
        }
    }

    lines.push("", "<IfModule mod_headers.c>");
    if (noIndex) lines.push('    Header set X-Robots-Tag "noindex"');
    lines.push(
        "    # Always ask for the newest page. The answer is short when nothing changed.",
        '    <FilesMatch "\\.(html|svg|json|xml)$">',
        '        Header set Cache-Control "no-cache"',
        "    </FilesMatch>",
        '    <FilesMatch "\\.(css|js)$">',
        cacheBust
            ? '        Header set Cache-Control "public, max-age=31536000, immutable"'
            : '        Header set Cache-Control "no-cache"',
        "    </FilesMatch>",
        "</IfModule>",
        "",
        "<IfModule mod_deflate.c>",
        "    AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript application/json application/xml image/svg+xml",
        "</IfModule>",
    );

    if (own.trim()) lines.push("", "# Your own lines", own.trim());
    lines.push(END, "");
    return lines.join("\n");
}

/** Puts the block into a file that may already hold lines of somebody else. */
export function merge(existing, block) {
    if (!existing.trim()) return block;
    const start = existing.indexOf(BEGIN);
    const end = existing.indexOf(END);
    if (start !== -1 && end > start) {
        return existing.slice(0, start) + block.trimEnd() + existing.slice(end + END.length);
    }
    return `${existing.trimEnd()}\n\n${block}`;
}

const texts = {
    en: ["Page not found", "This page does not exist, or it moved in a newer version.", "Go to the first page"],
    ar: ["الصفحة غير موجودة", "هذه الصفحة غير موجودة، أو تغيّر مكانها في إصدار أحدث.", "اذهب إلى الصفحة الأولى"],
    fr: ["Page introuvable", "Cette page n’existe pas, ou elle a changé d’adresse dans une version plus récente.", "Aller à la première page"],
};

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** The page for wrong addresses. Its links start at the root, because it is shown for every address. */
export function notFoundPage({ base, lang, name }) {
    const key = lang.toLowerCase().split("-")[0];
    const [title, text, link] = texts[key] || texts.en;
    return `<!DOCTYPE html>
<html class="default" lang="${texts[key] ? escapeHtml(lang) : "en"}"${key === "ar" ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title} | ${escapeHtml(name)}</title>
<link rel="stylesheet" href="${escapeHtml(base)}assets/style.css">
</head>
<body>
<script>document.documentElement.dataset.theme = localStorage.getItem("tsd-theme") || "os"</script>
<main style="max-width: 40rem; margin: 15vh auto; padding: 0 1.5rem">
<h1>${title}</h1>
<p>${text}</p>
<p><a href="${escapeHtml(base)}">${link}: ${escapeHtml(name)}</a></p>
</main>
</body>
</html>
`;
}
