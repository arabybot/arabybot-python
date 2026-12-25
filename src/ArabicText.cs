using System.Collections.Generic;
using System.Text;

namespace KeeArabicSearch
{
  /// <summary>One spelling for an Arabic text, for comparing and never for showing.</summary>
  internal static class ArabicText
  {
    private static readonly Dictionary<char, char> Letters = MakeLetters();

    private static Dictionary<char, char> MakeLetters()
    {
      var map = new Dictionary<char, char>();
      foreach (char c in "\u0622\u0623\u0625\u0671") map[c] = '\u0627';
      foreach (char c in "\u0649\u06cc\u06d0\u0626") map[c] = '\u064a';
      map['\u0624'] = '\u0648';
      map['\u06a9'] = '\u0643';
      foreach (char c in "\u0629\u06be\u06c1\u06d5") map[c] = '\u0647';
      map['\u066b'] = '.';
      map['\u066c'] = ',';
      for (int digit = 0; digit < 10; ++digit)
      {
        map[(char)(0x660 + digit)] = (char)('0' + digit);
        map[(char)(0x6F0 + digit)] = (char)('0' + digit);
      }
      return map;
    }

    /// <summary>Vowel signs, tatweel and invisible marks of direction.</summary>
    private static bool IsMark(char c)
    {
      return (c >= 0x610 && c <= 0x61A) || c == 0x61C || c == 0x640 || (c >= 0x64B && c <= 0x65F) || c == 0x670
        || (c >= 0x6D6 && c <= 0x6DC) || (c >= 0x6DF && c <= 0x6E4) || c == 0x6E7 || c == 0x6E8 || (c >= 0x6EA && c <= 0x6ED)
        || (c >= 0x8CA && c <= 0x8E1) || (c >= 0x8E3 && c <= 0x8FF) || c == 0xAD || (c >= 0x200B && c <= 0x200F)
        || (c >= 0x202A && c <= 0x202E) || (c >= 0x2060 && c <= 0x2069) || c == 0xFEFF;
    }

    internal static bool IsArabicLetter(char c)
    {
      return (c >= 0x621 && c <= 0x64A) || (c >= 0x66E && c <= 0x6D3) || c == 0x6D5;
    }

    internal static bool HasArabic(string text)
    {
      foreach (char c in text) if (IsArabicLetter(c)) return true;
      return false;
    }

    internal static string Normalize(string text)
    {
      if (string.IsNullOrEmpty(text)) return string.Empty;

      var shapes = new StringBuilder(text.Length);
      foreach (char c in text)
      {
        // The joined shapes that come out of old programs and PDF files
        if ((c >= 0xFB50 && c <= 0xFDFF) || (c >= 0xFE70 && c <= 0xFEFC)) shapes.Append(Unshape(c));
        else shapes.Append(c);
      }

      var result = new StringBuilder(shapes.Length);
      bool space = false;
      for (int i = 0; i < shapes.Length; ++i)
      {
        char c = shapes[i];
        if (IsMark(c)) continue;
        if (char.IsWhiteSpace(c)) { space = result.Length > 0; continue; }
        if (space) { result.Append(' '); space = false; }
        char to;
        result.Append(Letters.TryGetValue(c, out to) ? to : char.ToLowerInvariant(c));
      }
      return result.ToString();
    }

    private static string Unshape(char c)
    {
      try { return c.ToString().Normalize(NormalizationForm.FormKC).TrimStart(' '); }
      catch (System.ArgumentException) { return c.ToString(); }
    }
  }
}
