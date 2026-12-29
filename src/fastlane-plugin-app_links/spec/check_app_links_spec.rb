# frozen_string_literal: true

require 'fastlane'
require 'fastlane/plugin/app_links'
require_relative '../../support/web'

FINGERPRINT = Array.new(32) { |n| format('%02X', n + 100) }.join(':')
OTHER = Array.new(32) { |n| format('%02X', n) }.join(':')
APP = 'ABCDE12345.com.example.shop'

describe Fastlane::Helper::AppLinksHelper do
  let(:web) { Web.new }
  let(:domain) { web.url.sub('http://', '') }
  let(:helper) { described_class.new(scheme: 'http', timeout: 2) }

  after { web.stop }

  def android(body, code: 200, type: 'application/json', extra: '')
    web.pages[described_class::ANDROID] = [code, type, body, extra]
    helper.android(domain, 'com.example.shop', [FINGERPRINT]).map { |line| line.split('assetlinks.json: ').last }
  end

  def apple(body, code: 200, type: 'application/json', extra: '')
    web.pages[described_class::APPLE] = [code, type, body, extra]
    helper.apple(domain, [APP]).map { |line| line.split('apple-app-site-association: ').last }
  end

  def target(name = 'com.example.shop', prints = [OTHER, FINGERPRINT.downcase], relation = [described_class::OPENS_LINKS])
    { 'relation' => relation, 'target' => { 'namespace' => 'android_app', 'package_name' => name, 'sha256_cert_fingerprints' => prints } }
  end

  it 'accepts a right Android file' do
    expect(android([{ 'relation' => ['x'], 'target' => { 'namespace' => 'web', 'site' => 'https://a.b' } }, 'odd', target])).to be_empty
    expect(android([target], type: 'Application/JSON; charset=utf-8')).to be_empty
    expect(web.asked.uniq).to eq(['/.well-known/assetlinks.json'])
  end

  it 'finds what is wrong with an Android file' do
    expect(android([target('com.example.shop', [OTHER])])).to eq(["the certificate #{FINGERPRINT[0, 11]}… is not in it for com.example.shop"])
    expect(android([target('com.example.other')])).to match([/com\.example\.shop is not in it/])
    expect(android([target('com.example.shop', [FINGERPRINT], ['delegate_permission/common.get_login_creds'])])).to match([/handle_all_urls/])
    expect(android(target)).to match([/has to be a list/])
    expect(android([target], type: 'text/plain')).to eq(['it is sent as text/plain, and Android wants application/json'])
    expect(android([target], type: nil)).to match([/no type/])
    expect(android('[{,}]')).to eq(['the file is not valid JSON'])
    expect(android('no', code: 404)).to eq(['the website answered HTTP 404, so the file is missing'])
    expect(android('no', code: 403)).to eq(['the website answered HTTP 403'])
    expect(android('', code: 301, extra: "Location: https://www.example.com/x\r\n")).to eq(['it redirects to https://www.example.com/x, and phones do not follow that'])
  end

  it 'accepts every form of the Apple file' do
    [[{ 'appIDs' => ['X', APP], 'components' => [{ '/' => '/*' }] }], [{ 'appID' => APP, 'paths' => ['*'] }], { APP => { 'paths' => ['*'] } }].each do |details|
      expect(apple({ 'applinks' => { 'apps' => [], 'details' => details } }, type: 'application/octet-stream')).to be_empty
    end
  end

  it 'finds what is wrong with an Apple file' do
    expect(apple({ 'applinks' => { 'details' => [{ 'appID' => 'ABCDE12345.com.other' }] } })).to eq(["#{APP} is not in its \"applinks\" part"])
    expect(apple({ 'webcredentials' => { 'apps' => [APP] } })).to eq(['it has no "applinks" part'])
    expect(apple([])).to eq(['it has no "applinks" part'])
    expect(apple({ 'applinks' => { 'details' => [{ 'appID' => APP }] }, 'x' => 'y' * 131_072 })).to match([/128 KB at most/])
  end

  it 'says when nobody answers' do
    expect(helper.apple('127.0.0.1:9', [APP])).to match([/the website did not answer/])
  end
end

describe Fastlane::Actions::CheckAppLinksAction do
  let(:helper) { instance_double(Fastlane::Helper::AppLinksHelper) }
  let(:said) { [] }

  before do
    allow(Fastlane::Helper::AppLinksHelper).to receive(:new).and_return(helper)
    %i[success error].each { |way| allow(Fastlane::UI).to receive(way) { |text| said << text } }
  end

  def lane(text)
    Fastlane::FastFile.new.parse("lane :test do\n check_app_links(#{text})\nend").runner.execute(:test)
  end

  it 'asks for both phones and each domain once' do
    expect(helper).to receive(:android).with('example.com', 'com.example.shop', [FINGERPRINT]).and_return([])
    expect(helper).to receive(:apple).with('example.com', [APP]).and_return([])
    expect(lane("domains: 'https://Example.com/x,example.com', package_name: 'com.example.shop', fingerprints: '#{FINGERPRINT}', app_ids: '#{APP}'")).to eq('example.com' => [])
    expect(said).to include('example.com: its links open the app')
  end

  it 'stops the lane, or only tells' do
    allow(helper).to receive(:android).and_return(['a problem'], [])
    text = "domains: ['a.example.com', 'b.example.com'], package_name: 'com.example.shop'"
    expect { lane(text) }.to raise_error(FastlaneCore::Interface::FastlaneError, /1 of 2 domains/)
    allow(helper).to receive(:android).and_return(['a problem'], [])
    expect(lane("#{text}, fail_on_error: false")).to eq('a.example.com' => ['a problem'], 'b.example.com' => [])
    expect(said).to include('a problem')
  end

  it 'names a wrong setting' do
    { "domains: 'localhost', package_name: 'a.b'" => /not a domain/, "domains: 'example.com'" => /package_name for Android/, "domains: 'example.com', fingerprints: '#{FINGERPRINT}'" => /belong to/,
      "domains: 'example.com', package_name: 'a.b', fingerprints: '14:6D'" => /32 pairs/, "domains: 'example.com', app_ids: 'com.example.shop'" => /team ID/ }.each do |text, words|
      expect { lane(text) }.to raise_error(FastlaneCore::Interface::FastlaneError, words)
    end
  end

  it 'is documented' do
    expect(described_class.category).to eq(:testing)
    expect { Fastlane::ActionsList.run(filter: 'check_app_links') }.not_to raise_error
  end
end
