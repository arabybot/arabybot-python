# frozen_string_literal: true

require 'test/unit'
require 'fluent/test'
require 'fluent/test/helpers'
require 'fluent/test/driver/output'
require 'fluent/plugin/out_arabybot'
require_relative '../../support/stub'

class ArabybotOutputTest < Test::Unit::TestCase
  include Fluent::Test::Helpers

  def setup
    Fluent::Test.setup
    @stubs = []
  end

  def teardown
    @stubs.each(&:stop)
  end

  def stub(&answer)
    Stub.new(&answer).tap { |one| @stubs << one }
  end

  def driver(text, url: nil)
    base = "api_key abk_test\nto 201001234567\ntemplate log_alert\n"
    base += "endpoint #{url}\n" if url
    Fluent::Test::Driver::Output.new(Fluent::Plugin::ArabybotOutput).configure(base + text)
  end

  def plain(text)
    Fluent::Test::Driver::Output.new(Fluent::Plugin::ArabybotOutput).configure(text)
  end

  def held(made, tag)
    found = made.instance.instance_variable_get(:@groups).find { |group, _| group.first == tag }
    found && found.last[:held]
  end

  def feed(made, tag: 'app.error', records: [{ 'service' => 'checkout', 'message' => 'card declined' }])
    made.run(default_tag: tag) { records.each { |record| made.feed(event_time('2026-12-29 10:00:00 UTC'), record) } }
  end

  def refuses(text, words)
    error = assert_raise(Fluent::ConfigError) { plain(text) }
    assert_match(words, error.message)
  end

  test 'the message carries the template, the values and a reference' do
    server = stub
    feed(driver("language ar\nfrom 201110001111\nvariables $.service,$.message,${count},${tag}\n", url: server.url))
    assert_equal 1, server.asked.length
    asked = server.asked.first
    assert_equal 'POST /api/v1/messages/template HTTP/1.1', asked.line
    assert_equal 'Bearer abk_test', asked.headers['authorization']
    assert_match(%r{\Aarabybot-ruby/\S+ Ruby/\S+ fluent-plugin-arabybot/\d}, asked.headers['user-agent'])
    reference = asked.body.delete('reference')
    assert_match(/\Afluentd-[0-9a-f]{32}-0\z/, reference)
    assert_equal({ 'to' => '201001234567', 'template' => 'log_alert', 'language' => 'ar', 'from' => '201110001111',
                   'variables' => ['checkout', 'card declined', '1', 'app.error'] }, asked.body)
  end

  test 'a burst is one message that says how many events there were' do
    server = stub
    feed(driver("variables $.message,${count}\n", url: server.url), records: (1..40).map { |n| { 'message' => "error #{n}" } })
    assert_equal([['error 1', '40']], server.asked.map { |one| one.body['variables'] })
  end

  test 'a template without variables is sent without them' do
    server = stub
    feed(driver('', url: server.url))
    assert_false server.asked.first.body.key?('variables')
  end

  test 'every phone gets the message with its own reference' do
    server = stub
    text = "api_key abk_test\nto +20 100 123 4567,00966501234567,201001234567\ntemplate t\nendpoint #{server.url}\n"
    feed(plain(text))
    assert_equal(%w[201001234567 966501234567], server.asked.map { |one| one.body['to'] })
    assert_equal 2, server.asked.map { |one| one.body['reference'] }.uniq.length
  end

  test 'the group stays quiet and its events are counted in the next message' do
    server = stub
    made = driver("variables $.message,${count}\nquiet 1h\n<buffer tag>\nflush_mode immediate\n</buffer>\n", url: server.url)
    clock = 1000.0
    made.instance.define_singleton_method(:now) { clock }
    made.run(default_tag: 'app.error', wait_flush_completion: false) do
      made.feed('app.error', event_time, { 'message' => 'a' })
      wait_until { server.asked.length == 1 }
      made.feed('app.error', event_time, { 'message' => 'b' })
      made.feed('app.error', event_time, { 'message' => 'c' })
      made.feed('other', event_time, { 'message' => 'x' })
      wait_until { server.asked.length == 2 && held(made, 'app.error') == 2 }
      clock += 3601
      made.feed('app.error', event_time, { 'message' => 'd' })
      wait_until { server.asked.length == 3 }
    end
    assert_equal([%w[a 1], %w[d 3], %w[x 1]], server.asked.map { |one| one.body['variables'] }.sort)
  end

  test 'a passing failure is tried again with the same reference' do
    server = stub { |_, time| time < 3 ? [503, { 'success' => false, 'error_code' => 'TRY_AGAIN', 'message_en' => 'busy' }] : [200, { 'id' => 'm1' }] }
    made = driver("variables $.message,${count}\n<buffer tag>\nflush_mode immediate\nretry_wait 0.1\nretry_randomize false\nretry_exponential_backoff_base 1\n</buffer>\n", url: server.url)
    # The test driver stops at the first error; outside a test Fluentd tries again.
    made.instance.under_plugin_development = false
    made.run(default_tag: 'app.error', wait_flush_completion: false) do
      made.feed(event_time, { 'message' => 'down' })
      wait_until { server.asked.length == 3 }
    end
    assert_equal 1, server.asked.map { |one| one.body }.uniq.length
    assert_equal ['down', '1'], server.asked.last.body['variables']
  end

  test 'a refusal is not repeated and the key stays out of the log' do
    server = stub { [401, { 'success' => false, 'error_code' => 'INVALID_KEY', 'message_en' => 'The key is wrong or was revoked.' }] }
    made = driver("variables $.message\n", url: server.url)
    feed(made)
    assert_equal 1, server.asked.length
    text = made.logs.join
    assert_match(/INVALID_KEY: The key is wrong/, text)
    assert_match(/201…567/, text)
    assert_no_match(/abk_test|201001234567/, text)
  end

  test 'one refused phone does not hold back the others' do
    server = stub { |body, _| body['to'].start_with?('966') ? [409, { 'success' => false, 'error_code' => 'OPTED_OUT', 'message_en' => 'no' }] : [200, { 'id' => 'm' }] }
    text = "api_key abk_test\nto 966501234567,201001234567\ntemplate t\nendpoint #{server.url}\n"
    made = plain(text)
    feed(made)
    assert_equal(%w[966501234567 201001234567], server.asked.map { |one| one.body['to'] })
    assert_match(/OPTED_OUT/, made.logs.join)
  end

  test 'an unconfirmed message is not sent again' do
    server = stub { [202, { 'success' => false, 'error_code' => 'UNCERTAIN', 'id' => 1 }] }
    made = driver('', url: server.url)
    feed(made)
    assert_equal 1, server.asked.length
    assert_match(/may have arrived/, made.logs.join)
  end

  test 'values are cleaned and cut' do
    server = stub
    record = { 'a' => "line one\n\tline   two", 'b' => 'م' * 400, 'c' => nil, 'd' => { 'k' => [1, 2] }, 'e' => "bad \xff byte".b, 'f' => 7 }
    feed(driver("variables $.a,$.b,$.c,$.d,$.e,$.f,$.none.deep\nmax_length 50\nmissing none\n", url: server.url), records: [record])
    values = server.asked.first.body['variables']
    assert_equal 'line one line two', values[0]
    assert_equal "#{'م' * 49}…", values[1]
    assert_equal ['none', '{"k":[1,2]}', 'bad ? byte', '7', 'none'], values[2..]
  end

  test 'a list with commas and the time' do
    server = stub
    feed(driver(%(variables ["Host ${hostname}, tag ${tag}", "${time}"]\ntime_format %Y\n), url: server.url))
    assert_equal ["Host #{Socket.gethostname}, tag app.error", '2026'], server.asked.first.body['variables']
  end

  test 'wrong settings are named at the start' do
    refuses("api_key wrong\nto 201001234567\ntemplate t\n", /abk_/)
    refuses("api_key abk_x\nto 01001234567\ntemplate t\n", /country code/)
    refuses("api_key abk_x\nto 201001234567\ntemplate t\nendpoint http://example.com\n", /https/)
    refuses("api_key abk_x\nto 201001234567\ntemplate t\nmax_length 2000\n", /max_length/)
    refuses("api_key abk_x\nto 201001234567\n", /template/)
  end

  private

  def wait_until(seconds = 15)
    finish = Process.clock_gettime(Process::CLOCK_MONOTONIC) + seconds
    until yield
      raise 'waited too long' if Process.clock_gettime(Process::CLOCK_MONOTONIC) > finish

      sleep 0.05
    end
  end
end
