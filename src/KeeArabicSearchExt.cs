using System.Windows.Forms;
using KeePass.Plugins;

namespace KeeArabicSearch
{
  public sealed class KeeArabicSearchExt : Plugin
  {
    private IPluginHost m_host;

    public override bool Initialize(IPluginHost host)
    {
      if (host == null) return false;
      m_host = host;
      return true;
    }

    public override void Terminate()
    {
      m_host = null;
    }

    public override string UpdateUrl
    {
      get { return "https://arabybot.com/assets/keepass/versions.txt"; }
    }

    public override ToolStripMenuItem GetMenuItem(PluginMenuType t)
    {
      if (t != PluginMenuType.Main || m_host == null) return null;
      var item = new ToolStripMenuItem(Words.Menu) { Name = "KeeArabicSearch", ShortcutKeys = Keys.Control | Keys.Shift | Keys.A };
      item.Click += delegate { Open(); };
      ToolStripMenuItem tools = m_host.MainWindow.ToolsMenu;
      tools.DropDownOpening += delegate { item.Enabled = m_host != null && m_host.Database != null && m_host.Database.IsOpen; };
      tools.DropDownClosed += delegate { item.Enabled = true; };
      return item;
    }

    private void Open()
    {
      if (m_host == null || m_host.Database == null || !m_host.Database.IsOpen) return;
      using (var form = new SearchForm(m_host)) form.ShowDialog(m_host.MainWindow);
    }
  }
}
