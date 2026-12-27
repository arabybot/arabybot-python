# TextGrids of three real recordings, boundaries set by hand from the spectrogram
procedure grid: .name$, .word$, .start, .labels$#, .ends#
  .s = Read from file: "/tmp/g/" + .name$ + ".wav"
  .g = To TextGrid: "كلمة صوت", ""
  Insert boundary: 1, .start
  Insert boundary: 1, .ends# [size (.ends#)]
  Set interval text: 1, 2, .word$
  Insert boundary: 2, .start
  for .i to size (.ends#)
    Insert boundary: 2, .ends# [.i]
    Set interval text: 2, .i + 1, .labels$# [.i]
  endfor
  Save as text file: "/tmp/g/" + .name$ + ".TextGrid"
endproc
@grid: "kataba", "كَتَبَ", 0.257, { "ك", "فتحة", "ت", "فتحة", "ب", "فتحة" }, { 0.290, 0.367, 0.457, 0.535, 0.565, 0.630 }
@grid: "kattaba", "كَتَّبَ", 0.222, { "ك", "فتحة", "تّ", "فتحة", "ب", "فتحة" }, { 0.255, 0.296, 0.470, 0.540, 0.608, 0.680 }
@grid: "kaatib", "كاتِب", 0.241, { "ك", "ألف", "ت", "كسرة", "ب" }, { 0.263, 0.437, 0.550, 0.600, 0.660 }
writeInfoLine: "grids ok"
