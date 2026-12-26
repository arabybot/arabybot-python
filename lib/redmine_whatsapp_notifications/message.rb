# frozen_string_literal: true

module RedmineWhatsappNotifications
  # What a message says: the issue, then what happened and the link, in the language of the person who gets it.
  class Message
    include Redmine::I18n

    attr_reader :title, :details

    def self.build(kind, user, *subject)
      new(user) {|message| message.public_send(kind, *subject)}
    end

    # As Redmine does for its emails: in the person's language, and with what this person may see.
    def initialize(user)
      before = [User.current, ::I18n.locale]
      User.current = user
      set_language_if_valid(user.language.presence || Setting.default_language)
      yield self
    ensure
      User.current, ::I18n.locale = before
    end

    def issue_added(issue)
      about(issue)
      what_happened(l(:text_issue_added, id: "##{issue.id}", author: issue.author), [], issue.description, link(issue))
    end

    def issue_updated(journal)
      issue = journal.journalized
      changes = IssuesController.helpers.details_to_strings(journal.visible_details, true)
      about(issue)
      what_happened(l(:text_issue_updated, id: "##{issue.id}", author: journal.user), changes,
                    journal.notes, link(issue, anchor: "change-#{journal.id}"))
    end

    def reminder(ids, days)
      issues = Issue.where(id: ids).order(:due_date, :id).select(&:visible?)
      @title = line(l(:text_whatsapp_reminder, count: issues.size, days: days), 200)
      names = issues.map {|issue| "#{issue.tracker} ##{issue.id} #{issue.subject.truncate(60)} (#{format_date(issue.due_date)})"}
      @details = "#{line(names.join('; '), 500)} #{url(:issues_url, set_filter: 1, assigned_to_id: 'me', sort: 'due_date:asc')}"
    end

    private

    def about(issue)
      @title = line("#{issue.project}: #{issue.tracker} ##{issue.id} #{issue.subject}", 200)
    end

    # "Issue #7 has been updated by Nour: Status changed from New to Resolved; % Done changed from 0 to 100"
    def what_happened(sentence, changes, words, link)
      text = line([sentence.delete_suffix('.'), changes.join('; ').presence].compact.join(': '), 250)
      text += " \"#{line(words, 300)}\"" if words.present?
      @details = "#{text} #{link}"
    end

    # WhatsApp refuses a template variable with a line break in it.
    def line(text, most)
      text.to_s.squish.truncate(most, omission: '…')
    end

    def link(issue, more = {})
      url(:issue_url, issue, more)
    end

    def url(name, *subject, more)
      Rails.application.routes.url_helpers.public_send(name, *subject, Mailer.default_url_options.merge(more))
    end
  end
end
