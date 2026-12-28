import {Scanner} from "./expression/Scanner";
import {Parser} from "./expression/Parser";

/** Nothing when the expression can be read, otherwise the place where it cannot, as "column:text from there". */
export function ReadExpression(text: string): string | undefined {
    const parser = new Parser(new Scanner(text));
    parser.Parse();
    if (!parser.errors.count) return undefined;
    const col = parser.errors.list[0].col;
    return col > text.length ? "" : text.slice(Math.max(0, col - 1));
}
