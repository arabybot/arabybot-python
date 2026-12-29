// Gives every paragraph, heading, list, quote and table of a comment its own direction.
// The direction comes from the words: names in code and in links do not count, because
// an Arabic sentence often starts with the name of a function.

const ARABIC = /[\u0620-\u064A\u066E-\u06D3\u06D5\u06FA-\u06FF\u0750-\u077F\u0870-\u08C9\uFB50-\uFDFF\uFE70-\uFEFC]/;
const WORD = /[\p{L}\p{M}]+/gu;

const BLOCKS = new Set([
    "paragraph_open",
    "heading_open",
    "bullet_list_open",
    "ordered_list_open",
    "blockquote_open",
    "table_open",
]);

/** The words of an inline token, without code and without the text of links. */
export function wordsOf(token) {
    const words = [];
    let link = 0;
    for (const child of token.children || []) {
        if (child.type === "link_open") link++;
        else if (child.type === "link_close") link--;
        else if (child.type === "html_inline") {
            if (/^<a[\s>]/i.test(child.content)) link++;
            else if (/^<\/a\s*>/i.test(child.content)) link--;
        } else if (child.type === "text" && link <= 0) {
            words.push(...(child.content.match(WORD) || []));
        }
    }
    return words;
}

/**
 * "rtl", "ltr" or "" when there is no word to judge by.
 * On a page in Arabic one Arabic word is enough. On any other page the block has to
 * start with an Arabic word, or at least half of its words have to be Arabic.
 */
export function directionOf(words, arabicPage) {
    if (!words.length) return "";
    const arabic = words.filter((w) => ARABIC.test(w)).length;
    if (!arabic) return "ltr";
    if (arabicPage || ARABIC.test(words[0]) || arabic * 2 >= words.length) return "rtl";
    return "ltr";
}

/** A plugin for markdown-it. `isArabicPage` is asked each time a text is read. */
export function directionPlugin(md, isArabicPage) {
    md.core.ruler.push("arabic-direction", (state) => {
        const arabicPage = isArabicPage();
        const blocks = new Map();
        let open = [];
        for (const token of state.tokens) {
            if (token.nesting === 1) {
                const block = BLOCKS.has(token.type) ? [] : null;
                if (block) blocks.set(token, block);
                open.push(block);
            } else if (token.nesting === -1) {
                open.pop();
            } else if (token.type === "inline") {
                const words = wordsOf(token);
                for (const block of open) if (block) block.push(...words);
            }
        }

        // The attribute is written only where the direction changes.
        open = [arabicPage ? "rtl" : "ltr"];
        for (const token of state.tokens) {
            if (token.nesting === 1) {
                const around = open[open.length - 1];
                const own = blocks.has(token) ? directionOf(blocks.get(token), arabicPage) || around : around;
                if (own !== around) token.attrSet("dir", own);
                open.push(own);
            } else if (token.nesting === -1) {
                open.pop();
            }
        }
    });
}
