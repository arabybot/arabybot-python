# frozen_string_literal: true

require 'test/unit'
require 'fluent/test'
require 'fluent/test/helpers'
require 'fluent/test/driver/input'
require 'fluent/plugin/in_domain_expiry'
require_relative '../../support/web'

class DomainExpiryInputTest < Test::Unit::TestCase
  def setup
    Fluent::Test.setup
    @web = Web.new
    @web.pages['/dns.json'] = ok('services' => [[%w[com net], ["#{@web.url}/com"]], [['uk'], ['http://refused.example/', "#{@web.url}/uk/"]], [['shop'], ["#{@web.url}/shop/"]], ['odd'], nil])
  end

  def teardown
    @web.stop
  end

  def ok(body)
    [200, 'application/rdap+json', body]
  end

  def domain(days, status: ['active'], registrar: 'Example Registrar')
    events = days ? [{ 'eventAction' => 'registration', 'eventDate' => '2001-01-01T00:00:00Z' }, { 'eventAction' => 'expiration', 'eventDate' => (Time.now.utc + (days * 86_400)).iso8601 }] : []
    ok('objectClassName' => 'domain', 'status' => status, 'events' => events,
       'entities' => [{ 'roles' => ['registrar'], 'vcardArray' => ['vcard', [['version', {}, 'text', '4.0'], ['fn', {}, 'text', registrar]]] }])
  end

  def driver(text)
    Fluent::Test::Driver::Input.new(Fluent::Plugin::DomainExpiryInput).configure("list #{@web.url}/dns.json\n#{text}")
  end

  def records(text)
    made = driver(text)
    made.instance.check
    @logs = made.logs
    made.events
  end

  test 'the date, the days left and the registrar' do
    @web.pages['/com/domain/example.com'] = domain(40)
    tag, _, record = records("domains example.com\n").first
    assert_equal 'domain.expiry', tag
    assert_equal({ 'domain' => 'example.com', 'watched' => 'example.com', 'status' => 'ok', 'days_left' => 40, 'registrar' => 'Example Registrar',
                   'expires_on' => (Time.now.utc + (40 * 86_400)).strftime('%Y-%m-%d') }, record)
  end

  test 'the domain is found in a web address, below a public suffix too' do
    @web.pages['/uk/domain/co.uk'] = domain(nil)
    @web.pages['/uk/domain/example.co.uk'] = domain(5)
    record = records("domains https://Shop.Example.co.uk/cart?x=1\n").first[2]
    assert_equal ['example.co.uk', 'shop.example.co.uk', 5], record.values_at('domain', 'watched', 'days_left')
    assert_not_include @web.asked, '/uk/domain/shop.example.co.uk'
  end

  test 'states' do
    @web.pages.merge!('/com/domain/a.com' => domain(-3), '/com/domain/b.com' => domain(3, status: ['Redemption Period', 'server hold']),
                      '/com/domain/c.com' => domain(300, status: ['client hold']), '/com/domain/d.com' => domain(nil))
    found = records("domains a.com,b.com,c.com,d.com,e.com,f.eg,g.nosuchending\n").to_h { |event| event[2].values_at('watched', 'status') }
    assert_equal({ 'a.com' => 'expired', 'b.com' => 'redemption', 'c.com' => 'on_hold', 'd.com' => 'no_date', 'e.com' => 'not_found', 'f.eg' => 'no_date', 'g.nosuchending' => 'not_found' }, found)
  end

  test 'only names that need somebody' do
    @web.pages.merge!('/com/domain/far.com' => domain(300), '/com/domain/near.com' => domain(30), '/com/domain/held.com' => domain(300, status: ['client hold']), '/com/domain/none.com' => domain(nil))
    assert_equal(%w[near.com held.com], records("domains far.com,near.com,held.com,none.com\nwithin_days 30\ntag dns\n").map { |event| event[2]['domain'] })
  end

  test 'a silent registry is asked once a round' do
    @web.pages.merge!('/com/domain/a.com' => [503, 'text/html', 'busy'], '/uk/domain/b.uk' => domain(9))
    found = records("domains a.com,c.com,b.uk\n").map { |event| event[2]['status'] }
    assert_equal %w[unreachable unreachable ok], found
    assert_equal 1, @web.asked.count { |path| path.start_with?('/com/') }
    assert_match(/did not answer/, @logs.join)
  end

  test 'a registry that sends on to another address' do
    @web.pages.merge!('/shop/domain/a.shop' => [302, 'text/html', '', "Location: /new/a.shop\r\n"], '/new/a.shop' => domain(7))
    assert_equal 7, records("domains a.shop\n").first[2]['days_left']
  end

  test 'odd answers do not stop the round' do
    @web.pages.merge!('/com/domain/a.com' => ok([1]), '/com/domain/b.com' => domain(1))
    assert_equal(%w[unreachable unreachable], records("domains a.com,b.com\n").map { |event| event[2]['status'] })
    @web.pages['/com/domain/a.com'] = ok('objectClassName' => 'domain', 'status' => 'active', 'events' => [{ 'eventAction' => 'expiration', 'eventDate' => 'soon' }, 4], 'entities' => [{ 'roles' => ['registrar'] }])
    assert_equal(%w[no_date ok], records("domains a.com,b.com\n").map { |event| event[2]['status'] })
  end

  test 'without the list nothing is claimed' do
    @web.pages['/dns.json'] = [500, 'text/html', 'x']
    assert_equal 'unreachable', records("domains a.com\n").first[2]['status']
  end

  test 'it starts by itself' do
    @web.pages['/com/domain/example.com'] = domain(12)
    made = driver("domains example.com\n")
    made.run(expect_emits: 1, timeout: 10)
    assert_equal 12, made.events.first[2]['days_left']
  end

  test 'wrong settings are named at the start' do
    { "domains localhost\n" => /not a domain name/, "domains 192.0.2.1\n" => /not a domain name/, "domains مثال.شبكة\n" => /xn--/, "domains ,\n" => /at least one/,
      "domains a.com\ninterval 5m\n" => /once an hour/ }.each do |text, words|
      assert_match(words, assert_raise(Fluent::ConfigError) { driver(text) }.message)
    end
    assert_nothing_raised { driver("domains xn--mgbh0fb.xn--ngbc5azd\n") }
  end
end
