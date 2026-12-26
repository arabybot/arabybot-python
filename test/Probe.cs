// Opens KeePass's own windows with the Arabic file loaded, takes pictures and lists every cut text and every repeated shortcut letter.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using KeePass.Forms;
using KeePass.Plugins;
using KeePass.UI;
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
    private int m_step, m_waited;

    public override bool Initialize(IPluginHost host)
    {
      m_host = host; m_timer.Interval = 1500;
      m_timer.Tick += delegate { try { Next(); } catch (Exception e) { Say("BAD " + e); } };
      m_timer.Start(); return true;
    }
    private void Say(string line) { m_log.AppendLine(line); File.WriteAllText(Path.Combine(m_folder, "probe.txt"), m_log.ToString(), new UTF8Encoding(false)); }
    private void Photo(Form form, string name)
    {
      using (var picture = new Bitmap(form.Width, form.Height)) { form.DrawToBitmap(picture, new Rectangle(0, 0, form.Width, form.Height)); picture.Save(Path.Combine(m_folder, name + ".png")); }
    }
    private static IEnumerable<Control> Below(Control c) { foreach (Control x in c.Controls) { yield return x; foreach (Control y in Below(x)) yield return y; } }
    private void Look(Form form, string name)
    {
      foreach (TabControl tabs in Below(form).OfType<TabControl>().ToList())
        for (int i = 0; i < tabs.TabCount; i++) { tabs.SelectedIndex = i; Application.DoEvents(); Photo(form, name + "-" + i); }
      Photo(form, name);
      foreach (Control c in Below(form))
      {
        if (!(c is ButtonBase || c is Label) || c.Text.Length == 0 || c.AutoSize && c.Parent != null && c.Right <= c.Parent.ClientSize.Width && c.Left >= 0) continue;
        int extra = c is CheckBox || c is RadioButton ? 18 : c is Button ? 6 : 0;
        Size need = TextRenderer.MeasureText(c.Text.Replace("&", ""), c.Font, new Size(Math.Max(1, c.Width - extra), 0), c.Height > 24 && c is Label ? TextFormatFlags.WordBreak : TextFormatFlags.Default);
        if (need.Width > c.Width - extra + 4 || need.Height > c.Height + 6) Say("wide " + name + "." + c.Name + " needs " + need.Width + " has " + (c.Width - extra) + " : " + c.Text);
      }
    }
    private void Menus(ToolStripItemCollection items, string path)
    {
      var seen = new Dictionary<string, string>();
      foreach (ToolStripMenuItem item in items.OfType<ToolStripMenuItem>())
      {
        Match m = Regex.Match(item.Text.Replace("&&", ""), "&(.)");
        if (m.Success && item.Available) { string k = m.Groups[1].Value; if (seen.ContainsKey(k)) Say("twice " + path + " " + k + " : " + seen[k] + " / " + item.Text); else seen[k] = item.Text; }
        Menus(item.DropDownItems, path + "/" + item.Name);
      }
    }
    private void Show(Form form, string name) { form.Show(m_host.MainWindow); Application.DoEvents(); Look(form, name); form.Hide(); }

    private void Next()
    {
      int step = m_step++;
      PwDatabase db = m_host.Database;
      if (step == 0)
      {
        if (!db.IsOpen) { m_step = 0; if (++m_waited > 30) { Say("BAD the database did not open"); End(); } return; }
        Say("language " + KeePass.Program.Translation.Properties.NameNative + " " + KeePass.Program.Translation.Properties.ApplicationVersion + " text " + KeePass.Resources.KPRes.EnforceOptions);
        Menus(m_host.MainWindow.MainMenu.Items, ""); return;
      }
      PwEntry entry = db.RootGroup.GetEntries(true).GetAt(0);
      if (step == 1) { m_host.MainWindow.BringToFront(); Photo(m_host.MainWindow, "main"); }
      else if (step == 2) { var f = new SearchForm(); f.InitEx(db, db.RootGroup); Show(f, "search"); }
      else if (step == 3) { var f = new PwEntryForm(); f.InitEx(entry, PwEditMode.EditExistingEntry, db, m_host.MainWindow.ClientIcons, false, false); Show(f, "entry"); }
      else if (step == 4) { var f = new PwGeneratorForm(); f.InitEx(null, true, false); Show(f, "generator"); }
      else if (step == 5) { var f = new ColumnsForm(); Show(f, "columns"); }
      else if (step == 6) { var f = new XmlReplaceForm(); f.InitEx(db); Show(f, "xmlreplace"); }
      else if (step == 7) { var f = new OptionsForm(); f.InitEx(m_host.MainWindow.ClientIcons); Show(f, "options"); }
      else if (step == 8) { var f = new OptionsEnfForm(); Show(f, "enforce"); }
      else End();
    }
    private void End() { m_timer.Stop(); Say("end"); Environment.Exit(0); }
  }
}
