# make.py: letter outlines out of two open fonts (SIL OFL), as plain paths. Units: 1000 to the em, y down, baseline at 0.
import json, urllib.request, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
RAW = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'


class Font:
    def __init__(self, path, name):
        data = urllib.request.urlopen(RAW + path).read(); open(name, 'wb').write(data)
        self.tt = TTFont(name); self.glyphs = self.tt.getGlyphSet(); self.k = 1000 / self.tt['head'].unitsPerEm; self.order = self.tt.getGlyphOrder()
        self.hb = hb.Font(hb.Face(hb.Blob.from_file_path(name))); self.licence = self.tt['name'].getDebugName(13); self.owner = self.tt['name'].getDebugName(0)

    def draw(self, text, **features):
        buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(self.hb, buf, features)
        x = 0; pen = SVGPathPen(self.glyphs, ntos=lambda v: str(round(v))); box = BoundsPen(self.glyphs); k = self.k
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
            t = (k, 0, 0, -k, (x + pos.x_offset) * k, -pos.y_offset * k); g = self.glyphs[self.order[info.codepoint]]
            g.draw(TransformPen(pen, t)); g.draw(TransformPen(box, t)); x += pos.x_advance
        b = box.bounds or (0, 0, 0, 0)
        return [round(x * k), pen.getCommands(), [round(v) for v in b]]


zain, zain4 = Font('zain/Zain-Bold.ttf', 'zain-b.ttf'), Font('zain/Zain-Regular.ttf', 'zain-r.ttf')
months = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة']
ab = {'chars': {c: zain.draw(c) for c in '0123456789٠١٢٣٤٥٦٧٨٩'}, 'months': [zain.draw(m) for m in months],
      'art': {w: zain.draw(w) for w in ['A', 'ش', '3', 'ع', '7', 'ح', '15', 'خمسة عشر', 'كَتَبَ', 'كتب', 'هـ', 'ض', 'Q', 'أ', 'ب', 'ت']}, 'thin': {w: zain4.draw(w) for w in ['كَتَبَ', 'كتب', 'A', 'ش']}}
plex, bold = Font('ibmplexsanscondensed/IBMPlexSansCondensed-Medium.ttf', 'plex-m.ttf'), Font('ibmplexsanscondensed/IBMPlexSansCondensed-SemiBold.ttf', 'plex-b.ttf')
ascii_ = [chr(i) for i in range(33, 127)] + ['–', '…', '·', '✓']
ah = {'medium': {c: plex.draw(c)[:2] for c in ascii_ if ord(c) in plex.tt.getBestCmap()}, 'bold': {c: bold.draw(c)[:2] for c in ascii_ if ord(c) in bold.tt.getBestCmap()}}
json.dump(ab, open('../out/ab.json', 'w'), ensure_ascii=False, separators=(',', ':')); json.dump(ah, open('../out/ah.json', 'w'), ensure_ascii=False, separators=(',', ':'))
gsub = zain.tt['GSUB'].table; tags = sorted({f.FeatureTag for f in gsub.FeatureList.FeatureRecord}); print('features', tags, [g for g in zain.order if 'ar' in g.lower() and any(d in g.lower() for d in ('zero', 'one', 'two', 'three', '066'))][:20])
for tag in tags:
    if tag.startswith(('ss', 'cv', 'locl', 'salt')) and zain.draw('٣', **{tag: True})[1] != zain.draw('3')[1]: print('real digits with', tag)
other = Font('almarai/Almarai-Bold.ttf', 'almarai-b.ttf'); print(other.owner, '|', (other.licence or '')[:90])
ab['sets'] = {s: {c: zain.draw(c, **{s: True}) for c in '٠١٢٣٤٥٦٧٨٩'} for s in ('ss01', 'ss02', 'ss03')}; ab['east'] = {c: other.draw(c) for c in '٠١٢٣٤٥٦٧٨٩'}; print(ab['east']['٣'][1] != other.draw('3')[1], {c: v[0] for c, v in ab['east'].items()}, {c: v[2] for c, v in ab['east'].items()})
json.dump(ab, open('../out/ab.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('ab', len(open('../out/ab.json').read()), 'ah', len(open('../out/ah.json').read())); print(zain.owner, '|', zain.licence); print(plex.owner, '|', plex.licence); print(ab['months'][3][2], ab['art']['كَتَبَ'][2], ah['bold']['W'][0])
