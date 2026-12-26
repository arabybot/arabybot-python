function stripped = arabic_strip_marks(text)
    // The text without vowel signs, Quran marks and tatweel. The letters stay as they are, so it can be shown.
    stripped = %arabic_each(text, "marks", %F);
endfunction
