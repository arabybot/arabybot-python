// Lists every English string of KeePass, as its own translation tool sees them.
using System; using System.IO; using System.Text; using System.Reflection; using System.Collections; using System.Linq; using System.Windows.Forms; using System.Threading;
static class Dump {
  const BindingFlags All = BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance|BindingFlags.Static;
  static string Q(object o){ if(o==null) return "null"; var s=o.ToString(); var b=new StringBuilder("\""); foreach(char c in s){ if(c=='"'||c=='\\') b.Append('\\').Append(c); else if(c<32) b.AppendFormat("\\u{0:x4}",(int)c); else b.Append(c);} return b.Append('"').ToString(); }
  static object P(object o,string n){ var t=o.GetType(); var p=t.GetProperty(n,All); if(p!=null) return p.GetValue(o,null); var f=t.GetField(n,All); return f==null?null:f.GetValue(o); }
  static string Sig(MethodBase m){ var mi=m as MethodInfo; return (m.IsStatic?"static ":"")+(mi!=null?mi.ReturnType.Name+" ":"")+m.Name+"("+string.Join(", ",m.GetParameters().Select(x=>x.ParameterType.Name+" "+x.Name))+")"; }
  static void Api(TextWriter w, Type t){ w.WriteLine("### "+t.FullName+(t.IsPublic?"":" (internal)")+" : "+t.BaseType);
    foreach(var c in t.GetConstructors()) w.WriteLine("  "+Sig(c));
    foreach(var p in t.GetProperties(BindingFlags.Public|BindingFlags.Instance|BindingFlags.Static|BindingFlags.DeclaredOnly)) w.WriteLine("  P "+p.PropertyType.Name+" "+p.Name+(p.CanWrite?" set":""));
    foreach(var m in t.GetMethods(BindingFlags.Public|BindingFlags.Instance|BindingFlags.Static|BindingFlags.DeclaredOnly).Where(x=>!x.IsSpecialName)) w.WriteLine("  "+Sig(m)); }
  [STAThread] static int Main(string[] a){
    try {
      string dir=AppDomain.CurrentDomain.BaseDirectory; var kp=Assembly.LoadFrom(Path.Combine(dir,"KeePass.exe")); var tu=Assembly.LoadFrom(Path.Combine(dir,"TrlUtil.exe"));
      using(var w=new StreamWriter(Path.Combine(a[0],"api.txt"),false,new UTF8Encoding(false))){
        foreach(var t in tu.GetTypes()) Api(w,t);
        foreach(var t in kp.GetTypes().Where(x=>x.IsPublic&&(x.Namespace=="KeePass.Plugins"||x.Namespace=="KeePassLib.Translation"||x.Name=="ColumnProvider"||x.Name=="ColumnProviderPool"||x.Name=="MainForm"||x.Name=="PwUuid"||x.Name=="PwEntry"||x.Name=="PwGroup"||x.Name=="PwDatabase"||x.Name=="SprEngine"||x.Name=="SprContext"||x.Name=="SprCompileFlags"||x.Name=="UIUtil"||x.Name=="GlobalWindowManager"||x.Name=="IOConnection"||x.Name=="SearchParameters"||x.Name=="Program"||x.Name=="ProtectedStringDictionary"||x.Name=="PwDefs"||x.Name=="BannerFactory"||x.Name=="AceCustomConfig"))) Api(w,t);
      }
      Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
      var prog=kp.GetType("KeePass.Program"); var en=prog.GetProperty("EnableTranslation",All); if(en!=null) en.SetValue(null,false,null);
      foreach(var m in prog.GetMethods(All).Where(x=>x.Name.StartsWith("Common"))) Console.WriteLine(Sig(m));
      Console.WriteLine("init "+prog.GetMethod("CommonInitialize",All).Invoke(null,null));
      var f=(Form)Activator.CreateInstance(tu.GetType("TrlUtil.MainForm"),true); f.Show(); for(int i=0;i<20;i++){Application.DoEvents(); Thread.Sleep(100);}
      using(var w=new StreamWriter(Path.Combine(a[0],"strings.json"),false,new UTF8Encoding(false))){
        w.Write("{\"lists\":["); bool first=true;
        foreach(var fi in f.GetType().GetFields(All)){ var v=fi.GetValue(f); Console.WriteLine(fi.FieldType.Name+" "+fi.Name); var lv=v as ListView; if(lv==null) continue;
          foreach(ListViewItem it in lv.Items){ if(!first) w.Write(","); first=false; w.Write("\n["+Q(fi.Name)+","+Q(it.Group==null?null:it.Group.Header)+","+Q(it.Group==null?null:it.Group.Tag)); foreach(ListViewItem.ListViewSubItem s in it.SubItems) w.Write(","+Q(s.Text)); w.Write("]"); } }
        w.Write("],\n\"forms\":["); first=true; var trl=f.GetType().GetFields(All).Select(x=>x.GetValue(f)).First(x=>x!=null&&x.GetType().Name=="KPTranslation");
        foreach(object fm in (IEnumerable)P(trl,"Forms")){ var win=P(fm,"Window"); var cs=((IEnumerable)P(fm,"Controls")).Cast<object>(); 
          if(!first) w.Write(","); first=false; w.Write("\n{\"form\":"+Q(P(fm,"FullName"))+",\"window\":"+Q(P(win,"TextEnglish"))+",\"hash\":"+Q(P(win,"BaseHash"))+",\"controls\":["+string.Join(",",cs.Select(c=>"["+Q(P(c,"Name"))+","+Q(P(c,"TextEnglish"))+","+Q(P(c,"BaseHash"))+"]"))+"]}"); }
        w.Write("]}\n");
      }
      using(var b=new System.Drawing.Bitmap(f.Width,f.Height)){ f.DrawToBitmap(b,new System.Drawing.Rectangle(0,0,f.Width,f.Height)); b.Save(Path.Combine(a[0],"util.png")); }
      return 0;
    } catch(Exception e){ Console.WriteLine(e.ToString()); return 1; }
  }
}
