# frozen_string_literal: true

require 'json'
require 'socket'

# A small stand-in for ArabyBot: it keeps what it was asked and answers what the test queued.
class Stub
  Asked = Struct.new(:line, :headers, :body, :raw)
  attr_reader :asked, :url

  def initialize(&answer)
    @asked = []
    @answer = answer || ->(_, _) { [200, { 'id' => 'm1', 'status' => 'accepted' }] }
    @server = TCPServer.new('127.0.0.1', 0)
    @url = "http://127.0.0.1:#{@server.addr[1]}"
    @thread = Thread.new { loop { serve(@server.accept) } }
  end

  def stop
    @thread.kill
    @server.close
  end

  private

  def serve(socket)
    line = socket.gets.to_s.strip
    headers = {}
    while (row = socket.gets) && row != "\r\n"
      name, value = row.split(':', 2)
      headers[name.downcase] = value.strip
    end
    text = socket.read(headers['content-length'].to_i)
    body = text.empty? ? nil : JSON.parse(text)
    @asked << Asked.new(line, headers, body, text)
    code, answer, extra = @answer.call(body, @asked.length)
    text = answer.is_a?(String) ? answer : JSON.generate(answer)
    socket.write("HTTP/1.1 #{code} X\r\nContent-Type: application/json\r\n#{extra}Content-Length: #{text.bytesize}\r\nConnection: close\r\n\r\n#{text}")
  ensure
    socket.close
  end
end
