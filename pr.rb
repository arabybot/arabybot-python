require 'prawn'; puts "prawn #{Prawn::VERSION}"
t=File.read('t.txt',encoding:'utf-8')
Prawn::Document.generate(ENV['O']+'/s/prawn.pdf',page_size:[420,60],margin:6){ font 'Amiri.ttf'; font_size 22; text t }
Prawn::Document.generate(ENV['O']+'/s/prawn_rtl.pdf',page_size:[420,60],margin:6){ font 'Amiri.ttf'; font_size 22; self.text_direction=:rtl; text t }
