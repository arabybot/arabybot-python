"""Writes src/probe-font.ts: a font of under 2 KB in which every Latin and Arabic character is an empty box 2.713 em wide.

It stands last in a font list: whatever comes out exactly 2.713 em wide was in none of the fonts before it.
Run: python3 scripts/make-probe-font.py
"""
import base64
import struct
from pathlib import Path

UPM, WIDTH = 1000, 2713
SEGMENTS = [(0x20, 0x7E), (0x600, 0x6FF), (0x750, 0x77F), (0x8A0, 0x8C9), (0xFFFF, 0xFFFF)]


def cmap() -> bytes:
    n = len(SEGMENTS)
    power = 1
    while power * 2 <= n:
        power *= 2
    ids, offsets = b"", []
    for i, (first, last) in enumerate(SEGMENTS[:-1]):
        offsets.append(2 * (n - i) + len(ids))
        ids += struct.pack(">H", 1) * (last - first + 1)
    offsets.append(0)
    body = struct.pack(">4H", 2 * n, 2 * power, power.bit_length() - 1, 2 * (n - power))
    body += b"".join(struct.pack(">H", last) for _, last in SEGMENTS) + struct.pack(">H", 0)
    body += b"".join(struct.pack(">H", first) for first, _ in SEGMENTS)
    body += struct.pack(">H", 0) * (n - 1) + struct.pack(">H", 1)
    body += b"".join(struct.pack(">H", o) for o in offsets) + ids
    table = struct.pack(">3H", 4, 6 + len(body), 0) + body
    return struct.pack(">2H", 0, 1) + struct.pack(">2HL", 3, 1, 12) + table


def names() -> bytes:
    values = {1: "Arabic Text Probe", 2: "Regular", 3: "ArabicTextProbe", 4: "Arabic Text Probe", 6: "ArabicTextProbe"}
    records, data = b"", b""
    for key, value in values.items():
        text = value.encode("utf-16-be")
        records += struct.pack(">6H", 3, 1, 0x409, key, len(text), len(data))
        data += text
    return struct.pack(">3H", 0, len(values), 6 + len(records)) + records + data


# One triangle for .notdef, so that the outline table is not empty; the box itself has no outline.
triangle = struct.pack(">5h", 1, 0, 0, 100, 100) + struct.pack(">2H", 2, 0) + bytes([1, 1, 1])
triangle += struct.pack(">6h", 0, 100, -100, 0, 0, 100) + b"\0"
triangle += b"\0" * (-len(triangle) % 4)

tables = {
    b"OS/2": struct.pack(">H h 3H 11h", 4, WIDTH, 400, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0)
    + bytes(10) + struct.pack(">4L", 1 | 1 << 6, 0, 0, 0) + b"    " + struct.pack(">3H", 0x40, 0x20, 0xFFFF)
    + struct.pack(">3h2H", 800, -200, 0, 800, 200) + struct.pack(">2L", 1, 0) + struct.pack(">2h3H", 500, 700, 0, 32, 1),
    b"cmap": cmap(),
    b"glyf": triangle,
    b"head": struct.pack(">4L2H2Q4h2H3h", 0x10000, 0x10000, 0, 0x5F0F3CF5, 3, UPM, 0, 0, 0, 0, 100, 100, 0, 8, 2, 0, 0),
    b"hhea": struct.pack(">L3hH11hH", 0x10000, 800, -200, 0, WIDTH, 0, 0, 100, 1, 0, 0, 0, 0, 0, 0, 0, 2),
    b"hmtx": struct.pack(">HhHh", 500, 0, WIDTH, 0),
    b"loca": struct.pack(">3H", 0, len(triangle) // 2, len(triangle) // 2),
    b"maxp": struct.pack(">L14H", 0x10000, 2, 3, 1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
    b"name": names(),
    b"post": struct.pack(">Ll2h5L", 0x30000, 0, 0, 0, 0, 0, 0, 0, 0),
}


def checksum(data: bytes) -> int:
    data += b"\0" * (-len(data) % 4)
    return sum(struct.unpack(f">{len(data) // 4}L", data)) & 0xFFFFFFFF


count = len(tables)
power = 1
while power * 2 <= count:
    power *= 2
directory = struct.pack(">L4H", 0x10000, count, power * 16, power.bit_length() - 1, count * 16 - power * 16)
offset, body = 12 + 16 * count, b""
for tag in sorted(tables):
    data = tables[tag]
    if tag == b"head":
        head_at = offset + len(body)
    directory += tag + struct.pack(">3L", checksum(data), offset + len(body), len(data))
    body += data + b"\0" * (-len(data) % 4)
font = bytearray(directory + body)
font[head_at + 8:head_at + 12] = struct.pack(">L", (0xB1B0AFBA - checksum(bytes(font))) & 0xFFFFFFFF)

target = Path(__file__).resolve().parent.parent / "src" / "probe-font.ts"
target.write_text(
    "/** Made by scripts/make-probe-font.py: every Latin and Arabic character is an empty box this many em wide. */\n"
    f"export const PROBE_WIDTH = {WIDTH / UPM};\n\n"
    f"export const PROBE_FONT =\n  '{base64.b64encode(bytes(font)).decode()}';\n"
)
print(len(font), "bytes")
