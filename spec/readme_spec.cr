require "./spec_helper"

describe "README.md" do
  it "shows real answers" do
    checked = 0
    # Every line `code # => answer` of the Crystal blocks becomes a comparison when this file is compiled
    {% begin %}
      {% inside = false %}
      {% for line in read_file("#{__DIR__}/../README.md").lines.map(&.chomp) %}
        {% if line.starts_with?("```") %}
          {% inside = line == "```crystal" %}
        {% elsif inside && line.includes?(" # => ") %}
          {% parts = line.split(" # => ") %}
          ({{ parts[0].id }}).inspect.should eq({{ parts[1] }})
          checked += 1
        {% elsif inside && !line.starts_with?("require") %}
          {{ line.id }}
        {% end %}
      {% end %}
    {% end %}
    checked.should eq(14)
  end
end
