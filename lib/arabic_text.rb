# frozen_string_literal: true

require_relative "arabic_text/version"
require_relative "arabic_text/plans"
require_relative "arabic_text/search"
require_relative "arabic_text/phone"

# Arabic text for search, and phone numbers of the Arab countries.
#
# {ArabicText.normalize} gives one spelling to words that people type in many ways, {ArabicText.find} finds such a word
# and says where it stands in the original text, {ArabicText.phone} turns a number as people write it into E.164.
module ArabicText
end
