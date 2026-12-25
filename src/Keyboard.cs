using System.Collections.Generic;
using System.Text;

namespace KeeArabicSearch
{
  /// <summary>What a word would have been with the other keyboard language: hgfk; is البنك.</summary>
  internal static class Keyboard
  {
    private const string Latin = "`qwertyuiop[]asdfghjkl;'zxcvnm,./";
    private const string Arabic = "\u0630\u0636\u0635\u062b\u0642\u0641\u063a\u0639\u0647\u062e\u062d\u062c\u062f\u0634\u0633\u064a\u0628\u0644\u0627\u062a\u0646\u0645\u0643\u0637\u0626\u0621\u0624\u0631\u0649\u0629\u0648\u0632\u0638";
    private const string LamAlef = "\u0644\u0627";

    internal static string ToArabic(string typed)
    {
      var result = new StringBuilder(typed.Length + 4);
      bool letter = false;
      foreach (char c in typed)
      {
        char low = char.ToLowerInvariant(c);
        int at = Latin.IndexOf(low);
        if (low == 'b') { result.Append(LamAlef); letter = true; }
        else if (at >= 0) { result.Append(Arabic[at]); letter = true; }
        else result.Append(c);
      }
      return letter ? result.ToString() : null;
    }

    internal static string ToLatin(string typed)
    {
      string text = typed.Replace(LamAlef, "b");
      var result = new StringBuilder(text.Length);
      bool letter = false;
      foreach (char c in text)
      {
        int at = Arabic.IndexOf(c);
        if (at >= 0) { result.Append(Latin[at]); letter = true; }
        else result.Append(c);
      }
      return letter ? result.ToString() : null;
    }
  }
}
