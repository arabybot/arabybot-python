import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ParameterType, RendererEvent } from "typedoc";
import { basePath, htaccess, merge, notFoundPage, redirectProblems } from "./rules.js";

/** @param {import("typedoc").Application} app */
export function load(app) {
    app.options.addDeclaration({
        name: "htaccessBase",
        help: "[typedoc-plugin-htaccess] Path of the documentation on your site, such as /docs/. Taken from hostedBaseUrl when left out",
        type: ParameterType.String,
        defaultValue: "",
    });
    app.options.addDeclaration({
        name: "htaccessRedirects",
        help: "[typedoc-plugin-htaccess] Pages that moved: the old page and the new one",
        type: ParameterType.Object,
        defaultValue: {},
        validate(value) {
            const problems = redirectProblems(value || {});
            if (problems.length) throw new Error(`htaccessRedirects: ${problems.join("; ")}`);
        },
    });
    app.options.addDeclaration({
        name: "htaccessNoIndex",
        help: "[typedoc-plugin-htaccess] Ask search engines to leave these pages out, for old versions",
        type: ParameterType.Boolean,
        defaultValue: false,
    });
    app.options.addDeclaration({
        name: "htaccessOwn",
        help: "[typedoc-plugin-htaccess] A file with lines of your own, added to the .htaccess",
        type: ParameterType.Path,
        defaultValue: "",
    });

    app.renderer.on(RendererEvent.END, (event) => {
        const get = (name) => app.options.getValue(name);
        const base = basePath(get("htaccessBase"), get("hostedBaseUrl"));
        const redirects = get("htaccessRedirects");

        if (!base) {
            app.logger.warn(
                "typedoc-plugin-htaccess: set hostedBaseUrl or htaccessBase, without it there is no page for wrong addresses" +
                    (Object.keys(redirects).length ? " and no redirect" : ""),
            );
        }

        let own = "";
        if (get("htaccessOwn")) {
            if (existsSync(get("htaccessOwn"))) own = readFileSync(get("htaccessOwn"), "utf-8");
            else app.logger.error(`typedoc-plugin-htaccess: cannot read ${get("htaccessOwn")}`);
        }

        const file = join(event.outputDirectory, ".htaccess");
        const block = htaccess({ base, redirects, own, cacheBust: get("cacheBust"), noIndex: get("htaccessNoIndex") });
        writeFileSync(file, merge(existsSync(file) ? readFileSync(file, "utf-8") : "", block));

        if (base) {
            writeFileSync(
                join(event.outputDirectory, "404.html"),
                notFoundPage({ base, lang: get("lang"), name: event.project.name }),
            );
        }
    });
}
