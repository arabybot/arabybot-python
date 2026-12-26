const { test } = require("node:test")
const assert = require("node:assert/strict")
const { whatsappNumber } = require("../.medusa/server/src/lib/phone.js")

test("reads a number typed the local way with the country of the address", () => {
  assert.equal(whatsappNumber("0100 123 4567", "eg"), "201001234567")
  assert.equal(whatsappNumber("٠١٠٠١٢٣٤٥٦٧", "eg"), "201001234567")
  assert.equal(whatsappNumber("050 123 4567", "sa"), "966501234567")
  assert.equal(whatsappNumber("07700 900123", "gb"), "447700900123")
})

test("a number with its country code wins over the country of the address", () => {
  assert.equal(whatsappNumber("+966 50 123 4567", "eg"), "966501234567")
  assert.equal(whatsappNumber("00966501234567", "eg"), "966501234567")
  assert.equal(whatsappNumber("٠٠٩٦٦٥٠١٢٣٤٥٦٧", "eg"), "966501234567")
  assert.equal(whatsappNumber("201001234567", "eg"), "201001234567")
})

test("works without a country when the code is there", () => {
  assert.equal(whatsappNumber("201001234567"), "201001234567")
  assert.equal(whatsappNumber("00201001234567", null), "201001234567")
  assert.equal(whatsappNumber("+201001234567", ""), "201001234567")
})

test("gives null instead of guessing", () => {
  for (const wrong of ["", "  ", null, undefined, 42, "call me", "12", "0100 123 456"]) assert.equal(whatsappNumber(wrong, "eg"), null, String(wrong))
  assert.equal(whatsappNumber("01001234567"), null)
  assert.equal(whatsappNumber("01001234567", "zz"), null)
})
