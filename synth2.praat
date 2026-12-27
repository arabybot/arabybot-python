runScript: "synth.praat"
sound = selected ("Sound")
grid = selected ("TextGrid")
nt = Get number of tiers
selectObject: sound
f = To Formant (burg): 0, 5, 5000, 0.025, 50
v = Get value at time: 2, 0.247, "hertz", "linear"
writeInfoLine: selected$ (), " tiers ", nt, " F2 ", fixed$ (v, 0)
