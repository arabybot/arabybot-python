using KeePass;

namespace KeeArabicSearch
{
  /// <summary>The words on screen, in the language KeePass itself is set to.</summary>
  internal static class Words
  {
    internal static bool Arabic
    {
      get { return Program.Translation != null && Program.Translation.Properties.Iso6391Code == "ar"; }
    }

    private static string Pick(string en, string ar) { return Arabic ? ar : en; }

    internal static string Menu { get { return Pick("Kee Arabic Search...", "\u0627\u0644\u0628\u062d\u062b \u0627\u0644\u0639\u0631\u0628\u064a..."); } }
    internal static string Title { get { return Pick("Arabic search", "\u0627\u0644\u0628\u062d\u062b \u0627\u0644\u0639\u0631\u0628\u064a"); } }
    internal static string Look { get { return Pick("&Find:", "\u0628\u062d\u062b \u0639\u0646:"); } }
    internal static string Hint { get { return Pick("Type in Arabic, in Franco (7esab, masraf), or on the wrong keyboard language. Passwords are never searched.", "\u0627\u0643\u062a\u0628 \u0628\u0627\u0644\u0639\u0631\u0628\u064a \u0623\u0648 \u0628\u0627\u0644\u0641\u0631\u0627\u0646\u0643\u0648\u060c \u062d\u062a\u0649 \u0644\u0648 \u0643\u0627\u0646\u062a \u0644\u063a\u0629 \u0627\u0644\u0643\u064a\u0628\u0648\u0631\u062f \u0645\u062e\u062a\u0644\u0641\u0629. \u0643\u0644\u0645\u0627\u062a \u0627\u0644\u0645\u0631\u0648\u0631 \u0644\u0627 \u062a\u062f\u062e\u0644 \u0641\u064a \u0627\u0644\u0628\u062d\u062b."); } }
    internal static string EntryTitle { get { return Pick("Title", "\u0627\u0644\u0639\u0646\u0648\u0627\u0646"); } }
    internal static string UserName { get { return Pick("User name", "\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062a\u062e\u062f\u0645"); } }
    internal static string Group { get { return Pick("Group", "\u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629"); } }
    internal static string FoundBy { get { return Pick("Found by", "\u0637\u0631\u064a\u0642\u0629 \u0627\u0644\u0639\u062b\u0648\u0631"); } }
    internal static string Go { get { return Pick("&Go to entry", "\u0627\u0646\u062a\u0642\u0644 \u0625\u0644\u0649 \u0627\u0644\u0633\u062c\u0644"); } }
    internal static string ShowAll { get { return Pick("&Show all in main window", "\u0627\u0639\u0631\u0636 \u0627\u0644\u0643\u0644 \u0641\u064a \u0627\u0644\u0646\u0627\u0641\u0630\u0629 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629"); } }
    internal static string Close { get { return Pick("Close", "\u0625\u063a\u0644\u0627\u0642"); } }
    internal static string Nothing { get { return Pick("No entry found.", "\u0644\u0627 \u062a\u0648\u062c\u062f \u0646\u062a\u0627\u0626\u062c."); } }

    internal static string Count(int count)
    {
      return Pick("Entries found: ", "\u0639\u062f\u062f \u0627\u0644\u0646\u062a\u0627\u0626\u062c: ") + count.ToString();
    }

    internal static string Way(FoundBy way)
    {
      if (way == KeeArabicSearch.FoundBy.Keyboard) return Pick("Other keyboard language", "\u0644\u063a\u0629 \u0643\u064a\u0628\u0648\u0631\u062f \u0623\u062e\u0631\u0649");
      if (way == KeeArabicSearch.FoundBy.Franco) return Pick("Franco", "\u0641\u0631\u0627\u0646\u0643\u0648");
      return Pick("Text", "\u0627\u0644\u0646\u0635");
    }
  }
}
