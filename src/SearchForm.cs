using System;
using System.Collections.Generic;
using System.Drawing;
using System.Windows.Forms;
using KeePass.UI;
using KeePassLib;
using KeePassLib.Collections;
using KeePass.Plugins;

namespace KeeArabicSearch
{
  internal sealed class SearchForm : Form
  {
    private readonly IPluginHost m_host;
    private readonly TextBox m_query = new TextBox();
    private readonly ListView m_list = new ListView();
    private readonly Label m_status = new Label();
    private readonly Button m_go = new Button();
    private readonly Button m_all = new Button();
    private readonly Button m_close = new Button();
    private readonly Timer m_wait = new Timer();
    private List<Hit> m_hits = new List<Hit>();

    internal SearchForm(IPluginHost host)
    {
      m_host = host;
      SuspendLayout();
      AutoScaleDimensions = new SizeF(6F, 13F);
      AutoScaleMode = AutoScaleMode.Font;
      Text = Words.Title;
      Name = "KeeArabicSearchForm";
      ClientSize = new Size(620, 380);
      MinimumSize = new Size(460, 300);
      StartPosition = FormStartPosition.CenterParent;
      MinimizeBox = false;
      ShowInTaskbar = false;
      Icon = host.MainWindow.Icon;
      if (Words.Arabic) { RightToLeft = RightToLeft.Yes; RightToLeftLayout = true; }

      var look = new Label { Text = Words.Look, AutoSize = true, Anchor = AnchorStyles.Left, Margin = new Padding(3, 6, 6, 3) };
      m_query.Name = "Query";
      m_query.Anchor = AnchorStyles.Left | AnchorStyles.Right;
      m_query.TextChanged += delegate { m_wait.Stop(); m_wait.Start(); };
      m_query.KeyDown += OnQueryKey;

      var hint = new Label { Text = Words.Hint, AutoSize = true, Anchor = AnchorStyles.Left | AnchorStyles.Right, ForeColor = SystemColors.GrayText, Margin = new Padding(3, 0, 3, 6) };

      m_list.Name = "Results";
      m_list.Dock = DockStyle.Fill;
      m_list.View = View.Details;
      m_list.FullRowSelect = true;
      m_list.MultiSelect = false;
      m_list.HideSelection = false;
      m_list.RightToLeftLayout = Words.Arabic;
      m_list.Columns.Add(Words.EntryTitle, 185);
      m_list.Columns.Add(Words.UserName, 140);
      m_list.Columns.Add(Words.Group, 110);
      m_list.Columns.Add(Words.FoundBy, 155);
      m_list.SelectedIndexChanged += delegate { Buttons(); };
      m_list.ItemActivate += delegate { Go(); };

      m_status.AutoSize = true;
      m_status.Anchor = AnchorStyles.Left;
      SetButton(m_go, "Go", Words.Go);
      SetButton(m_all, "ShowAll", Words.ShowAll);
      SetButton(m_close, "CloseButton", Words.Close);
      m_go.Click += delegate { Go(); };
      m_all.Click += delegate { ShowAll(); };
      m_close.DialogResult = DialogResult.Cancel;

      var buttons = new FlowLayoutPanel { AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, WrapContents = false, Anchor = AnchorStyles.Right, Margin = new Padding(0) };
      buttons.Controls.AddRange(new Control[] { m_go, m_all, m_close });

      var table = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 4, Padding = new Padding(9) };
      table.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
      table.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
      table.RowStyles.Add(new RowStyle(SizeType.AutoSize));
      table.RowStyles.Add(new RowStyle(SizeType.AutoSize));
      table.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
      table.RowStyles.Add(new RowStyle(SizeType.AutoSize));
      table.Controls.Add(look, 0, 0);
      table.Controls.Add(m_query, 1, 0);
      table.Controls.Add(hint, 0, 1);
      table.SetColumnSpan(hint, 2);
      table.Controls.Add(m_list, 0, 2);
      table.SetColumnSpan(m_list, 2);
      table.Controls.Add(m_status, 0, 3);
      table.Controls.Add(buttons, 1, 3);
      Controls.Add(table);

      AcceptButton = m_go;
      CancelButton = m_close;
      m_wait.Interval = 180;
      m_wait.Tick += delegate { m_wait.Stop(); Search(); };
      ResumeLayout(true);
      Buttons();
    }

    private static void SetButton(Button button, string name, string text)
    {
      button.Name = name;
      button.Text = text;
      button.AutoSize = true;
      button.MinimumSize = new Size(75, 23);
      button.UseVisualStyleBackColor = true;
    }

    protected override void OnLoad(EventArgs e)
    {
      base.OnLoad(e);
      // KeePass closes the windows it knows when it locks the database
      GlobalWindowManager.AddWindow(this);
      m_query.Select();
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
      m_wait.Stop();
      m_wait.Dispose();
      m_hits.Clear();
      GlobalWindowManager.RemoveWindow(this);
      base.OnFormClosed(e);
    }

    private void OnQueryKey(object sender, KeyEventArgs e)
    {
      if ((e.KeyCode != Keys.Down && e.KeyCode != Keys.Up) || m_list.Items.Count == 0) return;
      int at = m_list.SelectedIndices.Count == 0 ? -1 : m_list.SelectedIndices[0];
      at = Math.Max(0, Math.Min(m_list.Items.Count - 1, at + (e.KeyCode == Keys.Down ? 1 : -1)));
      m_list.Items[at].Selected = true;
      m_list.Items[at].EnsureVisible();
      e.Handled = true;
    }

    private void Search()
    {
      m_hits = EntrySearch.Run(m_host.Database, m_query.Text);
      m_list.BeginUpdate();
      m_list.Items.Clear();
      foreach (Hit hit in m_hits)
        m_list.Items.Add(new ListViewItem(new[] { hit.Title, hit.UserName, hit.Group, Words.Way(hit.Way) }) { Tag = hit });
      if (m_list.Items.Count > 0) m_list.Items[0].Selected = true;
      m_list.EndUpdate();
      m_status.Text = m_query.Text.Trim().Length == 0 ? string.Empty : m_hits.Count == 0 ? Words.Nothing : Words.Count(m_hits.Count);
      Buttons();
    }

    private void Buttons()
    {
      m_go.Enabled = m_list.SelectedItems.Count == 1;
      m_all.Enabled = m_hits.Count > 0;
    }

    private void Go()
    {
      if (m_wait.Enabled) { m_wait.Stop(); Search(); }
      if (m_list.SelectedItems.Count != 1) return;
      PwEntry entry = ((Hit)m_list.SelectedItems[0].Tag).Entry;
      Close();
      m_host.MainWindow.UpdateUI(false, null, true, entry.ParentGroup, true, entry.ParentGroup, false);
      Select(entry);
    }

    private void ShowAll()
    {
      if (m_hits.Count == 0) return;
      PwEntry first = m_hits[0].Entry;
      var group = new PwGroup(true, true, Words.Title, PwIcon.EMailSearch) { IsVirtual = true };
      foreach (Hit hit in m_hits) group.AddEntry(hit.Entry, false, false);
      Close();
      m_host.MainWindow.UpdateUI(false, null, false, null, true, group, false);
      Select(first);
    }

    private void Select(PwEntry entry)
    {
      var list = new PwObjectList<PwEntry>();
      list.Add(entry);
      m_host.MainWindow.SelectEntries(list, true, true);
      m_host.MainWindow.EnsureVisibleEntry(entry.Uuid);
    }
  }
}
