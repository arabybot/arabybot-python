using System;
using System.Collections.Generic;
using KeePassLib;
using KeePassLib.Security;

namespace KeeArabicSearch
{
  internal sealed class Hit
  {
    internal PwEntry Entry;
    internal string Title;
    internal string UserName;
    internal string Group;
    internal FoundBy Way;
  }

  /// <summary>Reads the open database. It looks at everything but the password and the fields the owner protected.</summary>
  internal static class EntrySearch
  {
    internal static List<Hit> Run(PwDatabase database, string query)
    {
      var hits = new List<Hit>();
      var matcher = new Matcher(query);
      if (matcher.IsEmpty || database == null || !database.IsOpen) return hits;

      PwGroup bin = database.RecycleBinEnabled ? database.RootGroup.FindGroup(database.RecycleBinUuid, true) : null;
      foreach (PwEntry entry in database.RootGroup.GetEntries(true))
      {
        if (!entry.GetSearchingEnabled() || (bin != null && entry.IsContainedIn(bin))) continue;
        string group = entry.ParentGroup == null ? string.Empty : entry.ParentGroup.GetFullPath(" / ", false);
        FoundBy way = matcher.Match(Fields(entry, group));
        if (way == FoundBy.Nothing) continue;
        hits.Add(new Hit
        {
          Entry = entry,
          Title = entry.Strings.ReadSafe(PwDefs.TitleField),
          UserName = entry.Strings.ReadSafe(PwDefs.UserNameField),
          Group = group,
          Way = way
        });
      }

      hits.Sort(delegate(Hit a, Hit b)
      {
        int order = a.Way.CompareTo(b.Way);
        return order != 0 ? order : string.Compare(a.Title, b.Title, StringComparison.CurrentCultureIgnoreCase);
      });
      return hits;
    }

    private static IEnumerable<string> Fields(PwEntry entry, string group)
    {
      foreach (KeyValuePair<string, ProtectedString> field in entry.Strings)
      {
        if (field.Key == PwDefs.PasswordField) continue;
        if (field.Value.IsProtected && !PwDefs.IsStandardField(field.Key)) continue;
        yield return field.Value.ReadString();
      }
      foreach (string tag in entry.Tags) yield return tag;
      yield return group;
    }
  }
}
