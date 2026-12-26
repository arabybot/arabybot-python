require "./arabic_text/plans"
require "./arabic_text/search"
require "./arabic_text/phone"

# Arabic text for search, and phone numbers of the Arab countries.
#
# `ArabicText.normalize` gives one spelling to words that people type in many ways, `ArabicText.find` finds such a word
# and says where it stands in the original text, `ArabicText.phone` turns a number as people write it into E.164.
module ArabicText
  # The version of this shard.
  VERSION = "1.0.0"
end
