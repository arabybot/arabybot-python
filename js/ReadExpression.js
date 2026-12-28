"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReadExpression = void 0;
const Scanner_1 = require("./expression/Scanner");
const Parser_1 = require("./expression/Parser");
/** Nothing when the expression can be read, otherwise the place where it cannot, as "column:text from there". */
function ReadExpression(text) {
    const parser = new Parser_1.Parser(new Scanner_1.Scanner(text));
    parser.Parse();
    if (!parser.errors.count)
        return undefined;
    const col = parser.errors.list[0].col;
    return col > text.length ? "" : text.slice(Math.max(0, col - 1));
}
exports.ReadExpression = ReadExpression;
