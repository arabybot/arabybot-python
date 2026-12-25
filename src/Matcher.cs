using System;
using System.Collections.Generic;

namespace KeeArabicSearch
{
  /// <summary>How an entry was found. The smaller, the surer.</summary>
  internal enum FoundBy { Text = 0, Keyboard = 1, Franco = 2, Nothing = 3 }

  /// <summary>One search. Every word that was typed has to be somewhere in the entry.</summary>
  internal sealed class Matcher
  {
    private sealed class Word
    {
      internal string Text;
      internal string OtherKeyboard;
      internal string Franco;
    }

    private readonly List<Word> m_words = new List<Word>();

    internal Matcher(string query)
    {
      foreach (string raw in (query ?? string.Empty).Split(new[] { ' ', '\t', '\r', '\n', '\u00a0' }, StringSplitOptions.RemoveEmptyEntries))
      {
        string text = ArabicText.Normalize(raw);
        if (text.Length == 0) continue;
        var word = new Word { Text = text };
        if (raw.Length >= 3)
        {
          string other = ArabicText.HasArabic(raw) ? Keyboard.ToLatin(raw) : Keyboard.ToArabic(raw);
          if (other != null) word.OtherKeyboard = ArabicText.Normalize(other);
          if (Franco.LooksLikeFranco(text)) word.Franco = text;
        }
        m_words.Add(word);
      }
    }

    internal bool IsEmpty { get { return m_words.Count == 0; } }

    internal FoundBy Match(IEnumerable<string> fields)
    {
      var texts = new List<string>();
      foreach (string field in fields)
      {
        string text = ArabicText.Normalize(field);
        if (text.Length > 0) texts.Add(text);
      }

      FoundBy all = FoundBy.Text;
      foreach (Word word in m_words)
      {
        FoundBy one = Find(word, texts);
        if (one == FoundBy.Nothing) return one;
        if (one > all) all = one;
      }
      return all;
    }

    private static FoundBy Find(Word word, List<string> texts)
    {
      if (Contains(texts, word.Text)) return FoundBy.Text;
      if (word.OtherKeyboard != null && Contains(texts, word.OtherKeyboard)) return FoundBy.Keyboard;
      if (word.Franco != null)
      {
        foreach (string text in texts)
          foreach (string arabic in ArabicWords(text))
            if (Franco.Spells(word.Franco, arabic)) return FoundBy.Franco;
      }
      return FoundBy.Nothing;
    }

    private static bool Contains(List<string> texts, string part)
    {
      foreach (string text in texts) if (text.IndexOf(part, StringComparison.Ordinal) >= 0) return true;
      return false;
    }

    private static IEnumerable<string> ArabicWords(string text)
    {
      int from = -1;
      for (int i = 0; i <= text.Length; ++i)
      {
        bool letter = i < text.Length && ArabicText.IsArabicLetter(text[i]);
        if (letter && from < 0) from = i;
        if (!letter && from >= 0)
        {
          if (i - from >= 2) yield return text.Substring(from, i - from);
          from = -1;
        }
      }
    }
  }
}
