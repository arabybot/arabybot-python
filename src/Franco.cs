using System;
using System.Collections.Generic;
using System.Globalization;

namespace KeeArabicSearch
{
  /// <summary>
  /// Can a word in Franco (Arabic typed in Latin letters and digits: "masraf", "7esab") be read as an Arabic word?
  /// The Arabic word is known, because it comes from the entry, so no word list is needed.
  /// </summary>
  internal static class Franco
  {
    private struct Reading
    {
      internal string Arabic;
      internal int Cost;
    }

    private static readonly Dictionary<string, Reading[]> Any = Load(FrancoTable.Any);
    private static readonly Dictionary<string, Reading[]> Start = Load(FrancoTable.Start);
    private static readonly Dictionary<string, Reading[]> End = Load(FrancoTable.End);
    private const int Never = int.MaxValue / 2;
    private const int CostPerLetter = 38;

    private static Dictionary<string, Reading[]> Load(string table)
    {
      var map = new Dictionary<string, Reading[]>(StringComparer.Ordinal);
      foreach (string row in table.Split('|'))
      {
        string[] parts = row.Split(' ');
        var readings = new Reading[parts.Length - 1];
        for (int i = 1; i < parts.Length; ++i)
        {
          int digits = 0;
          while (digits < parts[i].Length && !(parts[i][digits] >= '0' && parts[i][digits] <= '9')) ++digits;
          readings[i - 1].Arabic = parts[i].Substring(0, digits);
          readings[i - 1].Cost = int.Parse(parts[i].Substring(digits), CultureInfo.InvariantCulture);
        }
        map[parts[0]] = readings;
      }
      return map;
    }

    internal static bool LooksLikeFranco(string word)
    {
      if (word.Length < 3) return false;
      bool letter = false;
      foreach (char c in word)
      {
        if (c >= 'a' && c <= 'z') letter = true;
        else if (!((c >= '2' && c <= '9') || c == '\'')) return false;
      }
      return letter;
    }

    /// <summary>True when the Latin word spells the Arabic word or its beginning. Both come normalized.</summary>
    internal static bool Spells(string latin, string arabic)
    {
      if (Fits(latin, arabic)) return true;
      // "bank" also finds البنك and والبنك
      foreach (string glued in new[] { "\u0627\u0644", "\u0648\u0627\u0644", "\u0628\u0627\u0644", "\u0644\u0644" })
      {
        if (arabic.Length > glued.Length + 1 && arabic.StartsWith(glued, StringComparison.Ordinal)
          && Fits(latin, arabic.Substring(glued.Length))) return true;
      }
      return false;
    }

    private static bool Fits(string latin, string arabic)
    {
      int n = latin.Length, m = arabic.Length;
      var best = new int[n + 1, m + 1];
      for (int i = 0; i <= n; ++i) for (int j = 0; j <= m; ++j) best[i, j] = Never;
      best[0, 0] = 0;

      for (int i = 0; i < n; ++i)
      {
        for (int j = 0; j <= m; ++j)
        {
          int cost = best[i, j];
          if (cost >= Never) continue;
          for (int length = Math.Min(3, n - i); length > 0; --length)
          {
            string piece = latin.Substring(i, length);
            bool last = i + length == n;
            if (last) Step(best, End, piece, i + length, j, cost, arabic);
            if (i == 0) Step(best, Start, piece, i + length, j, cost, arabic);
            Step(best, Any, piece, i + length, j, cost, arabic);
          }
          // A doubled consonant is one Arabic letter: "mo7ammed"
          if (i + 1 < n && latin[i] == latin[i + 1] && "aeiou".IndexOf(latin[i]) < 0)
            Step(best, Any, latin.Substring(i, 1), i + 2, j, cost, arabic);
        }
      }

      int least = Math.Min(3, m);
      for (int j = least; j <= m; ++j)
      {
        int cost = best[n, j] + (j < m ? 25 : 0);
        if (cost <= CostPerLetter * n) return true;
      }
      return false;
    }

    private static void Step(int[,] best, Dictionary<string, Reading[]> table, string piece, int next, int j, int cost, string arabic)
    {
      Reading[] readings;
      if (!table.TryGetValue(piece, out readings)) return;
      foreach (Reading reading in readings)
      {
        int end = j + reading.Arabic.Length;
        if (end > arabic.Length || string.CompareOrdinal(arabic, j, reading.Arabic, 0, reading.Arabic.Length) != 0) continue;
        if (cost + reading.Cost < best[next, end]) best[next, end] = cost + reading.Cost;
      }
    }
  }
}
