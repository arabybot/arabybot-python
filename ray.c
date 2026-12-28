#include "raylib.h"
#include "arabic_line.h"
#include <stdio.h>
int main(void) {
  const char *L[3] = { "ابدأ اللعبة", "المستوى 12: لا تتوقف!", "Score 1,250 نقطة (الأعلى)" };
  char line[1024], all[1024]; int i, f;
  InitWindow(760, 300, "t");
  Font title = LoadFont("title.fnt"), pixel = LoadFont("pixel.fnt");
  printf("raylib %s glyphs %d %d\n", RAYLIB_VERSION, title.glyphCount, pixel.glyphCount);
  for (f = 0; f < 4; f++) {
    BeginDrawing(); ClearBackground((Color){43, 23, 102, 255});
    for (i = 0; i < 3; i++) { arabic_line_utf8(L[i], line, sizeof line, 0, 0); DrawTextEx(title, line, (Vector2){20, 8 + i * 78}, title.baseSize, 0, WHITE); }
    snprintf(all, sizeof all, "%s · %s · %s", L[0], L[1], L[2]); arabic_line_utf8(all, line, sizeof line, 0, 0);
    DrawTextEx(pixel, line, (Vector2){20, 255}, pixel.baseSize, 0, WHITE);
    EndDrawing();
    if (f == 2) TakeScreenshot("raylib.png");
  }
  CloseWindow(); return 0;
}
