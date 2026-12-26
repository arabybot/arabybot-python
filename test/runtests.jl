using ArabicText
using Test

# The answers come from the PostgreSQL extension with the same rules (github.com/arabybot/pg-arabic).
const CASES = [split(line, '\t') for line in eachline(joinpath(@__DIR__, "cases.tsv"))]

@testset "ArabicText" begin
    include("search.jl")
    include("phone.jl")
    include("examples.jl")
end
