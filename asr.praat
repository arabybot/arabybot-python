form: "x"
  sentence: "File", ""
  sentence: "Model", ""
endform
s = Read from file: file$
g = To TextGrid: "كلام", ""
selectObject: s
stopwatch
r = Create SpeechRecognizer: model$, "Arabic"
selectObject: r, s
t$ = Transcribe
appendInfoLine: model$, " | ", t$, " | ", fixed$ (stopwatch, 1), " s"
