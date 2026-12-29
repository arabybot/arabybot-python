# frozen_string_literal: true

module Arabybot
  # Every failure: an answer that is not a success, a request that got no answer, or a missing key.
  class Error < StandardError
    # ArabyBot's fixed word for the failure, such as "TEMPLATE_NOT_APPROVED" or "invalid_code".
    # "NETWORK" and "TIMEOUT" mean that no answer arrived.
    attr_reader :code
    # The HTTP status, 0 when no answer arrived.
    attr_reader :status
    # The answer as ArabyBot sent it.
    attr_reader :body
    # Seconds to wait before the next try, when ArabyBot said so.
    attr_reader :retry_after

    def initialize(message, code: 'ERROR', status: 0, body: {}, retry_after: nil)
      super(message)
      @code = code
      @status = status
      @body = body
      @retry_after = retry_after
    end

    # The same request may work in a moment. A wrong key or an unapproved template never does.
    def temporary?
      status.zero? ? %w[NETWORK TIMEOUT].include?(code) : [408, 425, 429].include?(status) || status >= 500
    end

    # Sign-in codes only: the tries left after a wrong code.
    def attempts_remaining
      body['attempts_remaining']
    end
  end
end
