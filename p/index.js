import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { JSX, PageEvent, ReflectionKind, RendererEvent } from "typedoc";
import { directionPlugin } from "./direction.js";
import { mirrorPage } from "./mirror.js";
import { strings } from "./strings.js";

const STYLE = "arabic.css";
const isArabic = (lang) => /^ar(-|$)/i.test(lang);

/** @param {import("typedoc").Application} app */
export function load(app) {
    app.internationalization.addTranslations("ar", strings);

    app.on("bootstrapEnd", () => {
        const lang = app.options.getValue("lang");
        // "ar-EG" and the like get the same words.
        if (isArabic(lang) && lang !== "ar") {
            app.internationalization.addTranslations(lang, strings);
        }
    });

    const arabicPage = () => isArabic(app.options.getValue("lang"));

    app.renderer.on(RendererEvent.BEGIN, () => {
        const loader = app.options.getValue("markdownItLoader");
        if (loader.arabicDirection) return;
        const withDirection = (parser) => {
            directionPlugin(parser, arabicPage);
            loader(parser);
        };
        withDirection.arabicDirection = true;
        app.options.setValue("markdownItLoader", withDirection);
    }, 1000);

    app.renderer.hooks.on("head.end", (context) =>
        JSX.createElement("link", {
            rel: "stylesheet",
            href: context.relativeURL(`assets/${STYLE}`, true),
        }));

    app.renderer.on(PageEvent.END, (page) => {
        if (!arabicPage() || !page.contents) return;
        const kind = "kind" in page.model ? ReflectionKind.singularString(page.model.kind) : "";
        page.contents = mirrorPage(page.contents, kind);
    });

    app.renderer.on(RendererEvent.END, (event) => {
        const css = readFileSync(new URL(`./${STYLE}`, import.meta.url));
        writeFileSync(join(event.outputDirectory, "assets", STYLE), css);
    });
}
