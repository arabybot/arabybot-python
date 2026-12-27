form: "x"
  sentence: "File", ""
  sentence: "Png", ""
endform
s = Read from file: file$
dur = Get total duration
writeInfoLine: file$, " dur ", fixed$ (dur, 3)
sp = To Spectrogram: 0.005, 5000, 0.002, 20, "Gaussian"
selectObject: s
int = To Intensity: 100, 0.005, "yes"
selectObject: s
p = To Pitch: 0.005, 75, 500
t = 0.02
while t < dur
  selectObject: int
  i = Get value at time: t, "cubic"
  selectObject: p
  f = Get value at time: t, "Hertz", "linear"
  appendInfo: fixed$ (t, 2), ":", fixed$ (i, 0), "/", fixed$ (f, 0), " "
  t += 0.01
endwhile
appendInfoLine: ""
Erase all
Times
12
Select outer viewport: 0, 10, 0, 3.4
selectObject: sp
Paint: 0, 0, 0, 5000, 100, "yes", 50, 6, 0, "no"
Draw inner box
Marks bottom every: 1, 0.05, "yes", "yes", "yes"
Select outer viewport: 0, 10, 3, 5.6
selectObject: s
Draw: 0, 0, 0, 0, "no", "Curve"
Draw inner box
Marks bottom every: 1, 0.05, "yes", "yes", "yes"
Select outer viewport: 0, 10, 0, 5.6
Save as 300-dpi PNG file: png$
