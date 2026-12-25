using System;
using System.IO;
using System.Text;

namespace KeeArabicSearch
{
  internal static class EngineTest
  {
    private static int s_bad, s_all;
    private static StreamWriter s_out;

    private static void Is(string query, string field, FoundBy want)
    {
      ++s_all;
      FoundBy got = new Matcher(query).Match(new[] { field });
      if (got == want) return;
      ++s_bad;
      s_out.WriteLine("BAD  " + query + "  in  " + field + "  wanted " + want + ", got " + got);
    }

    private static int Main(string[] args)
    {
      using (s_out = new StreamWriter(args[0], false, new UTF8Encoding(false)))
      {
        foreach (string row in File.ReadAllLines(args[1], Encoding.UTF8))
        {
          if (row.Length == 0 || row[0] == '#') continue;
          string[] part = row.Split('\t');
          Is(part[1], part[2], (FoundBy)Enum.Parse(typeof(FoundBy), part[0]));
        }
        s_out.WriteLine(s_all + " searches, " + s_bad + " wrong");
      }
      return s_bad == 0 ? 0 : 1;
    }
  }
}
