// Turns a finished page around, and keeps names and types in it from left to right.
// Without this, "Order<string>" next to an Arabic word would be shown as "<string>Order".

const ltr = (code) => (code.trim() ? `<bdi dir="ltr">${code}</bdi>` : code);

/**
 * @param {string} html The page as TypeDoc wrote it
 * @param {string} kind The kind that stands before the name in the title, "" for none
 */
export function mirrorPage(html, kind) {
    return html
        .replace(/<html\b(?![^>]*\sdir=)/, '<html dir="rtl"')
        // The title: "صنف Map<K, V>"
        .replace(/(<h1\b[^>]*>)([^<]*)/, (all, tag, text) =>
            kind && text.startsWith(kind + " ") ? `${tag}${kind} ${ltr(text.slice(kind.length + 1))}` : all)
        // "القيمة المرجعة Order<string>"
        .replace(/(<h[45] class="tsd-returns-title">[^<]*)([\s\S]*?)(<\/h[45]>)/g, (_, before, type, end) =>
            before + ltr(type) + end)
        // The types of a hierarchy, each on its own line
        .replace(
            /(<li(?: class="tsd-hierarchy-item")?>)(<(?:a|span)\b[^>]*class="tsd-(?:signature|hierarchy)[\s\S]*?)(?=\s*<ul|<\/li>)/g,
            (_, before, type) => before + ltr(type),
        );
}
