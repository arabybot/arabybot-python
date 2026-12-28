local arabic_line = require("arabic_line")
local L = { "ابدأ اللعبة", "المستوى 12: لا تتوقف!", "Score 1,250 نقطة (الأعلى)" }
local title, pixel, n = nil, nil, 0
function love.load() title = love.graphics.newFont("title.fnt"); pixel = love.graphics.newFont("pixel.fnt"); love.graphics.setBackgroundColor(43/255, 23/255, 102/255) end
function love.draw()
  love.graphics.setFont(title)
  for i, t in ipairs(L) do love.graphics.print(arabic_line(t), 20, 8 + (i - 1) * 78) end
  love.graphics.setFont(pixel); love.graphics.print(arabic_line(table.concat(L, " · ")), 20, 255)
  n = n + 1
  if n == 5 then love.graphics.captureScreenshot(function(d) d:encode("png", "love.png"); io.write("LOVE ", love.getVersion(), "\n"); love.event.quit() end) end
end
