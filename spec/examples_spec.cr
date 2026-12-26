require "./spec_helper"

# Every line `code # => answer` in the Crystal blocks of the README and of the documentation becomes a comparison when this
# file is compiled.
describe "examples" do
  {% for name, count in {"README.md" => 14, "src/arabic_text/search.cr" => 8, "src/arabic_text/phone.cr" => 4} %}
    it "in {{ name.id }} show real answers" do
      checked = 0
      {% inside = false %}
      {% for source in read_file("#{__DIR__}/../#{name.id}").lines %}
        {% line = source.strip.gsub(/^# /, "") %}
        {% if line == "```crystal" || (line == "```" && !inside && name != "README.md") %}
          {% inside = true %}
        {% elsif line.starts_with?("```") %}
          {% inside = false %}
        {% elsif inside && line.includes?("# => ") %}
          {% parts = line.split("# => ") %}
          ({{ parts[0].id }}).inspect.should eq({{ parts[1] }})
          checked += 1
        {% elsif inside && !line.starts_with?("require") %}
          {{ line.id }}
        {% end %}
      {% end %}
      checked.should eq({{ count }})
    end
  {% end %}
end
