form: "x"
  sentence: "Dir", "/tmp"
endform
s = Read from file: dir$ + "/كاتب.wav"
dur = Get total duration
g = To TextGrid: "كلمة مقطع", ""
Set interval text: 1, 1, "كاتَبَ"
Insert boundary: 2, dur * 0.45
Insert boundary: 2, dur * 0.72
Set interval text: 2, 1, "كا"
Set interval text: 2, 2, "تَ"
Set interval text: 2, 3, "بَ"
Save as text file: dir$ + "/كاتب.TextGrid"
appendInfoLine: "grid saved"
Erase all
Times
12
Select outer viewport: 0, 6, 0, 4
selectObject: s, g
Draw: 0, 0, "yes", "yes", "yes"
appendInfoLine: "drawn"
Save as 300-dpi PNG file: dir$ + "/figure1.png"
Erase all
Select outer viewport: 0, 6, 0, 3
selectObject: s
sp = To Spectrogram: 0.005, 5000, 0.002, 20, "Gaussian"
Paint: 0, 0, 0, 5000, 100, "yes", 50, 6, 0, "yes"
Select outer viewport: 0, 6, 2.6, 5
selectObject: g
Draw: 0, 0, "yes", "yes", "yes"
Select outer viewport: 0, 6, 0, 5
Save as 300-dpi PNG file: dir$ + "/figure2.png"
appendInfoLine: "figures saved"
