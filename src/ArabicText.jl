"""
Arabic text for search, and phone numbers of the Arab countries.

- [`ArabicWord`](@ref) finds a word whatever its spelling: `findfirst(arabic"احمد", text)`.
- [`normalize_arabic`](@ref) gives one spelling, for comparing, grouping and joining.
- [`ArabPhone`](@ref) reads a phone number as people write it, and gives the international form.
"""
module ArabicText

using Unicode: Unicode

export ArabicWord, @arabic_str, normalize_arabic, strip_marks, ascii_digits, arabic_digits, persian_digits
export ArabPhone, ismobile

include("search.jl")
include("plans.jl")
include("phone.jl")

end
