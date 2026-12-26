require "spec"
require "../src/arabic_text"

# The answers come from the PostgreSQL extension with the same rules (github.com/arabybot/pg-arabic).
def shared_cases
  File.read_lines("#{__DIR__}/cases.tsv").map(&.split('\t'))
end
