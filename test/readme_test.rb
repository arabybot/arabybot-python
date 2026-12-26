# frozen_string_literal: true

require "minitest/autorun"
require "arabic_text"

# Runs the examples of the README and of the comments, and compares what stands after "# =>".
class ReadmeTest < Minitest::Test
  FILES = %w[README.md lib/arabic_text/search.rb lib/arabic_text/phone.rb].freeze

  FILES.each do |name|
    define_method("test_#{name}") do
      source = File.read(File.expand_path("../#{name}", __dir__), encoding: "UTF-8")
      blocks = name.end_with?(".md") ? source.scan(/^```ruby\n(.*?)^```/m).flatten : source.scan(/@example\n((?: +#   .*\n)+)/).flatten.map { |text| text.gsub(/^ +# +/, "") }
      checked = blocks.sum do |block|
        place = binding
        block.lines.count do |line|
          code, expected = line.split(/# => /, 2)
          value = place.eval(code)
          assert_equal expected.chomp, value.inspect, line if expected
          expected
        end
      end
      assert_operator checked, :>=, 4
    end
  end
end
