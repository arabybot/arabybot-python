# Runs the examples of the README and of the documentation, and compares the answers.
@testset "examples in $name" for name in ("README.md", "src/search.jl", "src/phone.jl")
    source = read(joinpath(@__DIR__, "..", name), String)
    checked = 0
    for block in eachmatch(r"^```(?:julia-repl|jldoctest)\n(.*?)^```"ms, source)
        place = Module()
        Core.eval(place, :(using ArabicText))
        for example in split(block[1], r"^julia> "m; keepempty=false)
            code, answer = split(example, '\n'; limit=2)
            value = Base.include_string(place, code)
            shown = endswith(code, ';') || value === nothing ? "" : Base.invokelatest(repr, "text/plain", value; context=:module => place)
            @test shown == strip(answer)
            checked += 1
        end
    end
    @test checked >= 2
end
