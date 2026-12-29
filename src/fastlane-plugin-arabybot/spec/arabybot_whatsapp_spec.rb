# frozen_string_literal: true

require 'fastlane'
require 'fastlane/plugin/arabybot'
require_relative '../../support/stub'

describe Fastlane::Actions::ArabybotWhatsappAction do
  let(:answers) { ->(_, _) { [200, { 'success' => true, 'id' => 7, 'status' => 'accepted' }] } }
  let(:server) { Stub.new(&answers) }
  let(:said) { [] }

  before { %i[success error important message].each { |way| allow(Fastlane::UI).to receive(way) { |text| said << text } } }
  after { server.stop }

  def lane(text)
    Fastlane::FastFile.new.parse("lane :test do\n arabybot_whatsapp(api_key: 'abk_test', host: '#{server.url}', #{text})\nend").runner.execute(:test)
  end

  it 'sends the template to every phone once' do
    result = lane("to: ['+20 100 123 4567', '966501234567', '201001234567'], template: 'build_result', language: 'en', reference: 'v2.4.0', variables: [\"Shop 2.4.0\\nis out\", '']")
    expect(result).to eq('201001234567' => 7, '966501234567' => 7)
    expect(server.asked.map(&:body)).to eq([
      { 'to' => '201001234567', 'template' => 'build_result', 'language' => 'en', 'variables' => ['Shop 2.4.0 is out', '-'], 'reference' => 'v2.4.0-201001234567' },
      { 'to' => '966501234567', 'template' => 'build_result', 'language' => 'en', 'variables' => ['Shop 2.4.0 is out', '-'], 'reference' => 'v2.4.0-966501234567' }
    ])
    expect(server.asked.first.headers['user-agent']).to include('fastlane-plugin-arabybot/1.')
    expect(Fastlane::Actions.lane_context[:ARABYBOT_WHATSAPP_MESSAGES]).to eq(result)
    expect(said.join).not_to match(/abk_test|201001234567/)
  end

  it 'takes the phones as one text' do
    lane("to: '201001234567,966501234567', template: 't'")
    expect(server.asked.map { |one| one.body['to'] }).to eq(%w[201001234567 966501234567])
    expect(server.asked.first.body).not_to have_key('variables')
  end

  context 'when ArabyBot refuses' do
    let(:answers) { ->(body, _) { body['to'].start_with?('966') ? [409, { 'success' => false, 'error_code' => 'OPTED_OUT', 'message_en' => 'No.' }] : [200, { 'id' => 7 }] } }

    it 'goes on with the lane and says why' do
      expect(lane("to: ['966501234567', '201001234567'], template: 't'")).to eq('201001234567' => 7)
      expect(said.join).to include('966…567: OPTED_OUT, No.')
    end

    it 'stops when asked to' do
      expect { lane("to: ['966501234567', '201001234567'], template: 't', fail_on_error: true") }.to raise_error(FastlaneCore::Interface::FastlaneError, /could not be sent/)
      expect(server.asked.length).to eq(2)
    end
  end

  it 'names a wrong phone or key before anything is sent' do
    expect { lane("to: '01001234567', template: 't'") }.to raise_error(FastlaneCore::Interface::FastlaneError, /country code/)
    expect { described_class.available_options.first.verify!('wrong') }.to raise_error(FastlaneCore::Interface::FastlaneError, /abk_/)
    expect(server.asked).to be_empty
  end

  it 'is documented' do
    expect(described_class.category).to eq(:notifications)
    expect(described_class.available_options.map(&:description)).to all(be_a(String))
    expect { Fastlane::ActionsList.print_detail(filter: 'arabybot_whatsapp') }.not_to raise_error
  end
end
