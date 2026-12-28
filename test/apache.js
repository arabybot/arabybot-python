// Puts every file of the corpus in front of a real Apache and compares the two answers.
const fs = require("fs"), http = require("http"), path = require("path");
const {Check} = require("../js/Check"), {Fix} = require("../js/Fix");
const root = "/var/www/html/t", log = "/var/log/apache2/error.log";
const cases = require("./corpus.js").map(text => ({name: JSON.stringify(text).slice(0, 110), text}));
for (const f of fs.existsSync("real") ? fs.readdirSync("real") : []) cases.push({name: "real/" + f, text: fs.readFileSync("real/" + f, "utf8"), real: true});
const get = url => new Promise(done => http.get(url, r => { r.resume(); r.on("end", () => done(r.statusCode)); }).on("error", () => done(0)));
// and the same files after each repair
for (const {text} of cases.slice()) for (const finding of Check(text).findings) {
    const fixed = Fix(text, finding);
    if (fixed !== undefined) cases.push({name: "after the repair of " + finding.code + " " + JSON.stringify(fixed).slice(0, 90), text: fixed});
}
(async () => {
    let same = 0, different = 0;
    for (const [i, c] of cases.entries()) {
        const dir = path.join(root, String(i));
        fs.mkdirSync(dir, {recursive: true});
        fs.writeFileSync(dir + "/x.html", "ok");
        fs.writeFileSync(dir + "/.htaccess", c.text);
        const before = fs.statSync(log).size, status = await get("http://localhost/t/" + i + "/x.html");
        await new Promise(r => setTimeout(r, 4));
        const said = fs.readFileSync(log).subarray(before).toString().split("\n").find(l => l.includes("/.htaccess: ")) || "";
        const apache = !!said, message = said.replace(/^.*\/\.htaccess: /, "");
        const report = Check(c.text), errors = report.findings.filter(f => f.level == "error");
        if (apache == errors.length > 0) same++;
        else {
            different++;
            console.log("DIFF", c.name, "| Apache:", apache ? message : "takes it (" + status + ")", "| we:", JSON.stringify(errors.slice(0, 2)));
        }
        if (c.real) console.log("REAL", c.name, "Apache", status, message, "| lines", report.lines, "entries", report.entries.length, "findings", JSON.stringify(report.findings.map(f => f.line + f.level[0] + ":" + f.code + ":" + f.words.join("~").slice(0, 60))).slice(0, 900));
    }
    console.log("same answer", same, "different", different);

    // What our warnings say, shown by the server itself
    const ask = (name, text, url, headers = {}) => new Promise(done => {
        const dir = path.join(root, "claim-" + name);
        fs.mkdirSync(dir + "/sub", {recursive: true});
        for (const f of ["x.html", "y.html", "p.php", "a.png", "sub/x.html"]) fs.writeFileSync(dir + "/" + f, f);
        fs.writeFileSync(dir + "/.htaccess", text);
        http.get("http://localhost/t/claim-" + name + url, {headers}, r => { r.resume(); r.on("end", () => done(r)); });
    });
    const show = (what, r) => console.log("CLAIM", what, "->", r.statusCode, JSON.stringify({location: r.headers.location, date: r.headers.date, expires: r.headers.expires, x: r.headers["x-t"], etag: r.headers.etag}));
    show("ruleSlash ^/x.html$ never matches", await ask("s1", "RewriteEngine On\nRewriteRule ^/x\\.html$ /gone [R=302,L]", "/x.html"));
    show("ruleSlash ^x.html$ matches", await ask("s2", "RewriteEngine On\nRewriteRule ^x\\.html$ /gone [R=302,L]", "/x.html"));
    show("expiresCapital Access plus 1 month", await ask("e1", "ExpiresActive On\nExpiresDefault \"Access plus 1 month\"", "/x.html"));
    show("expires access plus 1 month", await ask("e2", "ExpiresActive On\nExpiresDefault \"access plus 1 month\"", "/x.html"));
    show("conditionText HTTP_HOST without %{}", await ask("c1", "RewriteEngine On\nRewriteCond HTTP_HOST localhost\nRewriteRule ^x /gone [R=302,L]", "/x.html"));
    show("redirectAll Redirect 301 /new.html, asking for y.html", await ask("r1", "Redirect 301 /new.html", "/y.html"));
    show("redirectFrom Redirect x.html /new", await ask("r2", "Redirect 302 x.html /new", "/x.html"));
    show("engineOff rules without RewriteEngine On", await ask("o1", "RewriteRule ^x /gone [R=302,L]", "/x.html"));
    show("empty Options, then a list of the folder", await ask("l1", "Options", "/sub/"));
    show("listing Options +Indexes", await ask("l2", "Options +Indexes", "/sub/"));
    show("accessMixed Require all denied + Allow from all", await ask("m1", "Require all denied\nOrder allow,deny\nAllow from all", "/x.html"));
    show("accessMixed Require all granted + Deny from all", await ask("m2", "Require all granted\nOrder allow,deny\nDeny from all", "/x.html"));
    show("loop https without a condition", await ask("h1", "RewriteEngine On\nRewriteRule ^(.*)$ http://%{HTTP_HOST}/t/claim-h1/$1 [R=302,L]", "/x.html"));
    show("errorAway ErrorDocument 404 http://...", await ask("a1", "ErrorDocument 404 http://localhost/", "/nothing"));
    show("errorDocument 404 /...", await ask("a2", "ErrorDocument 404 /t/claim-a2/x.html", "/nothing"));
    show("redirectLast R without L, a later rule still runs", await ask("d1", "RewriteEngine On\nRewriteRule ^x\\.html$ /one [R=302]\nRewriteRule one /two", "/x.html"));
})();
