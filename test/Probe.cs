// A second plugin, for the tests only: it opens the search window inside KeePass, types, looks and writes what it saw.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows.Forms;
using KeePass.Plugins;
using KeePassLib;

[assembly: System.Reflection.AssemblyTitle("Probe")]
[assembly: System.Reflection.AssemblyProduct("KeePass Plugin")]
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]

namespace Probe
{
  public sealed class ProbeExt : Plugin
  {
    private readonly string m_folder = Environment.GetEnvironmentVariable("PROBE_OUT");
    private readonly StringBuilder m_log = new StringBuilder();
    private readonly Timer m_timer = new Timer();
    private IPluginHost m_host;
    private int m_step;

    private static readonly string[,] Searches =
    {
      { "\u0627\u0644\u0627\u0647\u0644\u0649", "\u0627\u0644\u0628\u0646\u0643 \u0627\u0644\u0623\u0647\u0644\u064a" },
      { "hgfk;", "\u0627\u0644\u0628\u0646\u0643 \u0627\u0644\u0623\u0647\u0644\u064a" },
      { "kahraba", "\u0641\u0627\u062a\u0648\u0631\u0629 \u0627\u0644\u0643\u0647\u0631\u0628\u0627\u0621" },
      { "madrasa", "\u0645\u062f\u0631\u0633\u0629 \u0627\u0644\u0623\u0648\u0644\u0627\u062f" },
      { "masraf-mona", "" },
      { "\u0628\u0646\u0648\u0643", "\u0627\u0644\u0628\u0646\u0643 \u0627\u0644\u0623\u0647\u0644\u064a" }
    };

    public override bool Initialize(IPluginHost host)
    {
      m_host = host;
      m_timer.Interval = 1200;
      m_timer.Tick += delegate { try { Next(); } catch (Exception e) { Say(e.ToString()); End(); } };
      m_timer.Start();
      return true;
    }

    private void Say(string line) { m_log.AppendLine(line); File.WriteAllText(Path.Combine(m_folder, "probe.txt"), m_log.ToString(), new UTF8Encoding(false)); }
    private Form Window { get { return Application.OpenForms.Cast<Form>().FirstOrDefault(f => f.Name == "KeeArabicSearchForm"); } }
    private Control Part(string name) { return Window.Controls.Find(name, true)[0]; }

    private void Photo(Form form, string name)
    {
      using (var picture = new Bitmap(form.Width, form.Height))
      {
        form.DrawToBitmap(picture, new Rectangle(0, 0, form.Width, form.Height));
        picture.Save(Path.Combine(m_folder, name + ".png"));
      }
    }

    private static IEnumerable<ToolStripMenuItem> All(ToolStripItemCollection items)
    {
      foreach (ToolStripMenuItem item in items.OfType<ToolStripMenuItem>())
      {
        yield return item;
        foreach (ToolStripMenuItem below in All(item.DropDownItems)) yield return below;
      }
    }

    private void Next()
    {
      int step = m_step++;
      if (step == 0)
      {
        if (!m_host.Database.IsOpen) { m_step = 0; if (++m_waited > 30) { Say("BAD the database did not open"); End(); } return; }
        foreach (ToolStripMenuItem item in All(m_host.MainWindow.MainMenu.Items))
          if (item.ShortcutKeys != Keys.None) Say("shortcut " + item.ShortcutKeys + " = " + item.Text);
        return;
      }
      if (step == 1)
      {
        ToolStripMenuItem menu = All(m_host.MainWindow.MainMenu.Items).First(i => i.Name == "KeeArabicSearch");
        m_host.MainWindow.BeginInvoke(new MethodInvoker(menu.PerformClick));
        return;
      }
      int at = (step - 2) / 2;
      if (at < Searches.GetLength(0))
      {
        if (step % 2 == 0) { Part("Query").Text = Searches[at, 0]; return; }
        var list = (ListView)Part("Results");
        string first = list.Items.Count == 0 ? "" : list.Items[0].Text;
        Say((first == Searches[at, 1] ? "ok  " : "BAD ") + Searches[at, 0] + " -> " + first + " (" + list.Items.Count + ", " + (list.Items.Count == 0 ? "" : list.Items[0].SubItems[3].Text) + ")");
        Photo(Window, "search-" + at);
        return;
      }
      int rest = step - 2 - Searches.GetLength(0) * 2;
      if (rest == 0) { Window.BeginInvoke(new MethodInvoker(((Button)Part("Go")).PerformClick)); return; }
      if (rest == 1)
      {
        PwEntry entry = m_host.MainWindow.GetSelectedEntry(true);
        string title = entry == null ? "" : entry.Strings.ReadSafe(PwDefs.TitleField);
        Say((title == Searches[5, 1] && Window == null ? "ok  " : "BAD ") + "go to entry -> " + title);
        Photo(m_host.MainWindow, "main");
        return;
      }
      Say("changed " + m_host.Database.Modified);
      End();
    }

    private int m_waited;

    private void End()
    {
      m_timer.Stop();
      Say("end");
      Environment.Exit(0);
    }
  }
}
