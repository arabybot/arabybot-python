# frozen_string_literal: true

require 'test/unit'
require 'arabybot'
require_relative '../../support/stub'

class ArabybotTest < Test::Unit::TestCase
  def setup
    @stubs = []
  end

  def teardown
    @stubs.each(&:stop)
  end

  def stub(&answer)
    Stub.new(&answer).tap { |one| @stubs << one }
  end

  def client(server, **options)
    Arabybot::Client.new('abk_test', host: server.url, **options).tap { |one| no_pause(one) }
  end

  # Tries follow each other at once in the tests; the waits are kept to look at.
  def no_pause(one)
    @waits = waits = []
    one.instance_variable_get(:@http).define_singleton_method(:pause) { |seconds| waits << seconds }
  end

  test 'a template goes out with the fields that were given' do
    server = stub
    answer = client(server, agent: 'shop/2').send_template(to: '966501234567', template: 'order_shipped', language: 'ar', variables: %w[سارة 1042], reference: 'order-1042')
    assert_equal 'accepted', answer['status']
    asked = server.asked.first
    assert_equal 'POST /api/v1/messages/template HTTP/1.1', asked.line
    assert_equal 'Bearer abk_test', asked.headers['authorization']
    assert_equal 'application/json', asked.headers['content-type']
    assert_match(%r{\Aarabybot-ruby/1\.\S+ Ruby/\S+ shop/2\z}, asked.headers['user-agent'])
    assert_equal({ 'to' => '966501234567', 'template' => 'order_shipped', 'language' => 'ar', 'variables' => %w[سارة 1042], 'reference' => 'order-1042' }, asked.body)
  end

  test 'text, templates, one message and the key' do
    server = stub { |_, _| [200, { 'success' => true, 'templates' => [{ 'name' => 'a' }], 'status' => 'read' }] }
    one = client(server)
    one.send_text(to: '1', text: 'hi')
    assert_equal [{ 'name' => 'a' }], one.templates(from: '+20 1')
    assert_equal 'read', one.message('5/6')['status']
    one.me
    assert_equal ['POST /api/v1/messages/text', 'GET /api/v1/templates?from=%2B20+1', 'GET /api/v1/messages/5%2F6', 'GET /api/v1/me'],
                 (server.asked.map { |asked| asked.line.sub(' HTTP/1.1', '') })
    assert_equal({ 'to' => '1', 'text' => 'hi' }, server.asked.first.body)
  end

  test 'a refusal is raised with its code and is not repeated' do
    server = stub { [409, { 'success' => false, 'error_code' => 'TEMPLATE_NOT_APPROVED', 'message' => 'ع', 'message_en' => 'In review.' }] }
    error = assert_raise(Arabybot::Error) { client(server).send_template(to: '1', template: 't', reference: 'r') }
    assert_equal ['TEMPLATE_NOT_APPROVED', 409, 'In review.', false], [error.code, error.status, error.message, error.temporary?]
    assert_equal 1, server.asked.length
  end

  test 'a send with a reference is tried again' do
    server = stub { |_, time| time < 3 ? [503, { 'success' => false, 'error_code' => 'TRY_AGAIN' }] : [200, { 'id' => 1 }] }
    assert_equal 1, client(server).send_text(to: '1', text: 'x', reference: 'r')['id']
    assert_equal 3, server.asked.length
    assert_equal [0.5, 1.0], @waits
  end

  test 'a send without a reference is not' do
    server = stub { [503, '<html>'] }
    error = assert_raise(Arabybot::Error) { client(server).send_text(to: '1', text: 'x') }
    assert_equal ['HTTP_503', true, {}], [error.code, error.temporary?, error.body]
    assert_equal 1, server.asked.length
  end

  test 'Retry-After is respected and a long one is handed to the caller' do
    server = stub { |_, time| time == 1 ? [429, {}, "Retry-After: 7\r\n"] : [429, {}, "Retry-After: 900\r\n"] }
    error = assert_raise(Arabybot::Error) { client(server).me }
    assert_equal [7], @waits
    assert_equal 900, error.retry_after
  end

  test 'an unconfirmed message is an answer, not an error' do
    server = stub { [202, { 'success' => false, 'error_code' => 'UNCERTAIN', 'id' => 8 }] }
    answer = client(server).send_text(to: '1', text: 'x', reference: 'r')
    assert_equal [true, 8], answer.values_at('uncertain', 'id')
    assert_equal 1, server.asked.length
  end

  test 'nobody answers' do
    one = Arabybot::Client.new('abk_x', host: 'http://127.0.0.1:9')
    no_pause(one)
    error = assert_raise(Arabybot::Error) { one.me }
    assert_equal ['NETWORK', 0, true], [error.code, error.status, error.temporary?]
    assert_equal 2, @waits.length
  end

  test 'a slow answer is a timeout' do
    server = stub { sleep 3 }
    error = assert_raise(Arabybot::Error) { client(server, timeout: 0.3, retries: 0).me }
    assert_equal 'TIMEOUT', error.code
  end

  test 'the key and the host are checked before anything is sent' do
    assert_equal('NO_KEY', assert_raise(Arabybot::Error) { Arabybot::Client.new(' ') }.code)
    assert_raise(ArgumentError) { Arabybot::Client.new('abk_x', host: 'http://example.com') }
    assert_equal('NO_KEY', assert_raise(Arabybot::Error) { Arabybot::Otp.new(public_key: nil) }.code)
  end

  test 'codes are signed, sent, checked and sent again' do
    server = stub { |body, _| body['code'] == '1' ? [400, { 'ok' => false, 'error' => 'invalid_code', 'attempts_remaining' => 2 }] : [200, { 'ok' => true, 'request_id' => 'r1' }] }
    otp = Arabybot::Otp.new(public_key: 'ab_otp_x', secret: 'sk_otp_y', host: server.url)
    assert_equal 'r1', otp.deliver(phone: '966501234567', lang: 'ar')['request_id']
    asked = server.asked.first
    assert_equal 'POST /wa_otp_api/send HTTP/1.1', asked.line
    assert_equal 'ab_otp_x', asked.headers['x-public-key']
    assert_equal "sha256=#{OpenSSL::HMAC.hexdigest('SHA256', 'sk_otp_y', asked.raw)}", asked.headers['x-signature']
    assert_nil asked.headers['authorization']
    assert_true otp.valid?('r1', 482_913)
    assert_equal '482913', server.asked.last.body['code']
    assert_false otp.valid?('r1', '1')
    assert_equal 2, (assert_raise(Arabybot::Error) { otp.verify('r1', '1') }.attempts_remaining)
    otp.resend('r1')
    assert_equal 'POST /wa_otp_api/resend HTTP/1.1', server.asked.last.line
  end

  test 'a limit on codes is never waited out silently, and unsigned requests are possible' do
    server = stub { [429, { 'ok' => false, 'error' => 'cooldown', 'retry_after' => 40 }] }
    otp = Arabybot::Otp.new(public_key: 'ab_otp_x', secret: nil, host: server.url)
    error = assert_raise(Arabybot::Error) { otp.valid?('r', '2') }
    assert_equal ['cooldown', 40, 1], [error.code, error.retry_after, server.asked.length]
    assert_false server.asked.first.headers.key?('x-signature')
  end
end
