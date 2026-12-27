import * as fk from '/home/arabyhost/platform/node_modules/fontkitten/dist/index.js';
import fs from 'node:fs';
const f=(fk.create||fk.default.create)(fs.readFileSync(process.argv[2])); const cp=parseInt(process.argv[3],16);
if(!f.hasGlyphForCodePoint(cp)) { console.log('no glyph',f.postscriptName); process.exit(); }
const g=f.glyphForCodePoint(cp), b=g.path.bbox; console.log(f.postscriptName,JSON.stringify({u:f.unitsPerEm,box:[b.minX,b.minY,b.maxX,b.maxY],d:g.path.toSVG()}));
