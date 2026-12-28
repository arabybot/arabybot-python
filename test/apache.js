// Puts every file of the corpus in front of a real Apache and compares the two answers.
const fs = require("fs"), http = require("http"), path = require("path");
const {Check} = require("../js/Check");
const root = "/var/www/html/t", log = "/var/log/apache2/error.log";
const cases = require("./corpus.js").map(text => ({name: JSON.stringify(text).slice(0, 110), text}));
for (const f of fs.existsSync("real") ? fs.readdirSync("real") : []) cases.push({name: "real/" + f, text: fs.readFileSync("real/" + f, "utf8"), real: true});
const get = url => new Promise(done => http.get(url, r => { r.resume(); r.on("end", () => done(r.statusCode)); }).on("error", () => done(0)));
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
})();
