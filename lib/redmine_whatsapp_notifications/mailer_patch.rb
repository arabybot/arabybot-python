# frozen_string_literal: true

module RedmineWhatsappNotifications
  # Redmine decides who hears about an issue when it writes the emails, so the messages start from the same place.
  module MailerPatch
    MUTED = :whatsapp_notifications_muted
    REMINDED = :whatsapp_notifications_reminded

    def deliver_issue_add(issue)
      super
      whatsapp do
        mentioned = issue.notified_mentions
        Notifier.issue_added(issue, issue.notified_users | issue.notified_watchers | mentioned, mentioned)
      end
    end

    def deliver_issue_edit(journal)
      super
      whatsapp do
        mentioned = journal.notified_mentions | journal.journalized.notified_mentions
        users = journal.notified_users | journal.notified_watchers | mentioned
        users = users.select {|user| journal.notes? || journal.visible_details(user).any?}
        Notifier.issue_updated(journal, users, mentioned)
      end
    end

    # The daily task. Each person's reminder comes through here twice, when Redmine queues the email and when it
    # writes it, so the people already told are kept for as long as the task runs.
    def reminders(...)
      Thread.current[REMINDED] = Set.new
      super
    ensure
      Thread.current[REMINDED] = nil
    end

    def reminder(user, issues, days)
      whatsapp {Notifier.reminder(user, issues, days)} if Thread.current[REMINDED]&.add?(user.id)
      super
    end

    # Copying a project "without email notifications" must not send messages either.
    def with_deliveries(enabled = true)
      was_muted = Thread.current[MUTED]
      Thread.current[MUTED] = !enabled
      super
    ensure
      Thread.current[MUTED] = was_muted
    end

    # A rake task ends before a background thread does, so what it sends goes out at once.
    def with_synched_deliveries
      adapter = DeliveryJob.queue_adapter
      DeliveryJob.queue_adapter = ActiveJob::QueueAdapters::InlineAdapter.new
      super
    ensure
      DeliveryJob.queue_adapter = adapter
    end

    private

    # Work in Redmine goes on whatever happens here.
    def whatsapp
      yield unless Thread.current[MUTED]
    rescue StandardError => e
      Rails.logger.error "WhatsApp: #{e.class}: #{e.message}"
    end
  end
end
