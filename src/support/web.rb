# frozen_string_literal: true

require 'json'
require 'socket'

# A small web server for the tests: { '/path' => [200, 'application/json', body, extra headers] }
class Web
  attr_reader :asked, :url, :pages

  def initialize(pages = {})
    @pages = pages
    @asked = []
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
    path = socket.gets.to_s.split[1]
    nil while (row = socket.gets) && row != "\r\n"
    @asked << path
    code, type, body, extra = @pages.fetch(path) { [404, 'text/html', 'none'] }
    body = JSON.generate(body) unless body.is_a?(String)
    socket.write("HTTP/1.1 #{code} X\r\n#{"Content-Type: #{type}\r\n" if type}Content-Length: #{body.bytesize}\r\n#{extra}Connection: close\r\n\r\n")
    socket.write(body)
  rescue SystemCallError
    nil
  ensure
    socket.close
  end
end
