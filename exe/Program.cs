using System; using System.Diagnostics; using System.Drawing; using System.IO; using System.Reflection; using System.Runtime.CompilerServices; using System.Threading; using System.Windows.Forms;
using Microsoft.Web.WebView2.Core; using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("অটো ভি-লুকআপ")] [assembly: AssemblyProduct("অটো ভি-লুকআপ")] [assembly: AssemblyVersion("1.0.0.0")] [assembly: AssemblyFileVersion("1.0.0.0")]
[assembly: AssemblyCompany("Monir Hossain")] [assembly: AssemblyCopyright("© 2026 Monir Hossain")]
[assembly: AssemblyDescription("দুই বা একাধিক তালিকা মিলিয়ে কমন ও আনকমন তথ্য বের করার অফলাইন টুল")]
static class Program {
  public static string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AutoVLookup");
  public const string Name = "অটো ভি-লুকআপ";
  public static byte[] Res(string n) { using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(n)) { if (s == null) return null; var m = new MemoryStream(); s.CopyTo(m); return m.ToArray(); } }
  static void Put(string res, string path) { // skip when identical: a second open window may be using the file
    var b = Res(res); if (File.Exists(path)) { try { var o = File.ReadAllBytes(path); if (o.Length == b.Length && Convert.ToBase64String(o) == Convert.ToBase64String(b)) return; } catch (IOException) { return; } }
    File.WriteAllBytes(path, b); }
  [STAThread] static void Main() {
    AppDomain.CurrentDomain.AssemblyResolve += (s, e) => { var b = Res(new AssemblyName(e.Name).Name + ".dll"); return b == null ? null : Assembly.Load(b); };
    Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
    try {
      var arch = IntPtr.Size == 8 ? "64" : "32"; Directory.CreateDirectory(Path.Combine(Dir, arch));
      Put("loader" + arch + ".dll", Path.Combine(Dir, arch, "WebView2Loader.dll")); Put("app.html", Path.Combine(Dir, "app.html"));
      Start();
    } catch (Exception e) { MessageBox.Show("টুলটি চালু করা যায়নি।\n\n" + e.Message, Name, MessageBoxButtons.OK, MessageBoxIcon.Error); }
  }
  [MethodImpl(MethodImplOptions.NoInlining)] static void Start() { Application.Run(new Win()); }
}
class Win : Form {
  WebView2 web = new WebView2();
  public Win() {
    Text = Program.Name; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); AutoScaleMode = AutoScaleMode.Dpi;
    var a = Screen.PrimaryScreen.WorkingArea; Size = new Size(Math.Min(1300, a.Width), Math.Min(900, a.Height)); StartPosition = FormStartPosition.CenterScreen; WindowState = FormWindowState.Maximized;
    web.Dock = DockStyle.Fill; Controls.Add(web); Load += Open;
  }
  async void Open(object s, EventArgs e) {
    const string Host = "autovlookup.app", Page = "https://autovlookup.app/app.html";
    try {
      CoreWebView2Environment.SetLoaderDllFolderPath(Path.Combine(Program.Dir, IntPtr.Size == 8 ? "64" : "32"));
      var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Dir, "data"));
      await web.EnsureCoreWebView2Async(env);
      var c = web.CoreWebView2; c.Settings.AreDevToolsEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsGeneralAutofillEnabled = false; c.Settings.IsPasswordAutosaveEnabled = false; c.Settings.AreDefaultContextMenusEnabled = true;
      // serve the page from a fixed in-app origin so saved choices persist and the origin is well-defined
      c.SetVirtualHostNameToFolderMapping(Host, Program.Dir, CoreWebView2HostResourceAccessKind.DenyCors);
      c.NavigationStarting += (x, n) => { if (!n.Uri.StartsWith("https://" + Host + "/", StringComparison.OrdinalIgnoreCase)) n.Cancel = true; };
      c.NewWindowRequested += (x, n) => { n.Handled = true; };
      c.DownloadStarting += Download;
      c.Navigate(Page);
    } catch (Exception) { // no WebView2 runtime on this PC: use the normal browser
      Process.Start(new ProcessStartInfo(Path.Combine(Program.Dir, "app.html")) { UseShellExecute = true }); Close();
    }
  }
  void Download(object s, CoreWebView2DownloadStartingEventArgs e) {
    var wait = e.GetDeferral(); e.Handled = true;
    BeginInvoke((Action)(() => {
      using (wait) using (var d = new SaveFileDialog()) {
        d.Title = "এক্সেল ফাইল সেভ করুন"; d.Filter = "Excel (*.xlsx)|*.xlsx"; d.DefaultExt = "xlsx"; d.FileName = Path.GetFileName(e.ResultFilePath);
        d.InitialDirectory = Path.GetDirectoryName(e.ResultFilePath);
        if (d.ShowDialog(this) != DialogResult.OK) { e.Cancel = true; return; }
        var path = d.FileName; e.ResultFilePath = path; var op = e.DownloadOperation;
        op.StateChanged += (x, y) => {
          if (op.State == CoreWebView2DownloadState.Completed) BeginInvoke((Action)(() => {
            if (MessageBox.Show(this, "ফাইলটি সেভ হয়েছে। এখন খুলবেন?\n\n" + path, Program.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
              try { Process.Start(new ProcessStartInfo(path) { UseShellExecute = true }); } catch (Exception z) { MessageBox.Show(this, "ফাইলটি খোলা যায়নি।\n\n" + z.Message, Program.Name); }
          }));
          else if (op.State == CoreWebView2DownloadState.Interrupted) BeginInvoke((Action)(() => MessageBox.Show(this, "ফাইলটি সেভ করা যায়নি। একই নামের ফাইল এক্সেলে খোলা থাকলে বন্ধ করে আবার চেষ্টা করুন।", Program.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning)));
        };
      }
    }));
  }
}
