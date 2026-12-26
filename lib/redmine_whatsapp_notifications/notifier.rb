# frozen_string_literal: true

module RedmineWhatsappNotifications
  # Picks the people who asked for WhatsApp among those Redmine is telling, and queues their messages.
  module Notifier
    class << self
      def issue_added(issue, users, mentioned)
        each_wanting(users, issue, mentioned, issue.author) do |user|
          DeliveryJob.perform_later('issue_added', user, issue)
        end
      end

      def issue_updated(journal, users, mentioned)
        each_wanting(users, journal.journalized, mentioned, journal.user) do |user|
          DeliveryJob.perform_later('issue_updated', user, journal)
        end
      end

      def reminder(user, issues, days)
        return if user.pref.whatsapp_notify == 'none' || Phone.parse(user.pref.whatsapp_phone).nil?

        DeliveryJob.perform_later('reminder', user, issues.map(&:id), days.to_i)
      end

      private

      def each_wanting(users, issue, mentioned, author)
        users.uniq.each do |user|
          next if user == author && user.pref.no_self_notified
          next if Phone.parse(user.pref.whatsapp_phone).nil?

          case user.pref.whatsapp_notify
          when 'all'
            yield user
          when 'mine'
            yield user if mentioned.include?(user) || (issue.assigned_to && user.is_or_belongs_to?(issue.assigned_to))
          end
        end
      end
    end
  end
end
