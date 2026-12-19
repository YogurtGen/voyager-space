// The geometry tracker is independent of the optional preview and Invert
// processes so an unresponsive window can never block focus updates.
using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

internal static class WindowTracker {
    struct Rect { public int left, top, right, bottom; }
    struct Point { public int x, y; }
    delegate bool Callback(IntPtr hwnd, IntPtr state);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback callback, IntPtr state);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr hwnd, IntPtr dc, uint flags);
    [DllImport("user32.dll")] static extern bool GetWindowDisplayAffinity(IntPtr hwnd, out uint affinity);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd, out Rect rect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr hwnd, ref Point origin);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)]
    static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int length);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out int value, int size);

    static bool Bounds(IntPtr hwnd, out Rect r) {
        int cloaked;
        return GetClientRect(hwnd, out r) && r.right > 0 && r.bottom > 0 &&
            IsWindowVisible(hwnd) && !IsIconic(hwnd) &&
            (DwmGetWindowAttribute(hwnd, 14, out cloaked, 4) != 0 || cloaked == 0);
    }

    static byte[] Preview(IntPtr window, uint owner, uint thread, bool live, ref Bitmap bitmap) {
        Rect r;
        uint pid, affinity;
        if ((live && GetForegroundWindow() != window) ||
            GetWindowThreadProcessId(window, out pid) != thread || pid != owner ||
            !Bounds(window, out r) || (long)r.right * r.bottom > 36000000 ||
            (GetWindowDisplayAffinity(window, out affinity) && affinity != 0)) return null;
        if (bitmap == null || bitmap.Width != r.right || bitmap.Height != r.bottom) {
            if (bitmap != null) bitmap.Dispose();
            bitmap = new Bitmap(r.right, r.bottom, PixelFormat.Format24bppRgb);
        }
        using (var g = Graphics.FromImage(bitmap)) {
            g.Clear(Color.Black);
            var dc = g.GetHdc();
            try {
                // PW_CLIENTONLY | PW_RENDERFULLCONTENT. Never copy desktop pixels.
                if (!PrintWindow(window, dc, 3)) return null;
            } finally { g.ReleaseHdc(dc); }
        }
        if ((live && GetForegroundWindow() != window) ||
            GetWindowThreadProcessId(window, out pid) != thread || pid != owner) return null;
        double scale = Math.Min(1, Math.Min(1280.0 / r.right, 750.0 / r.bottom) * (live ? 0.5 : 1));
        using (var small = new Bitmap(bitmap, Math.Max(1, (int)(r.right * scale)), Math.Max(1, (int)(r.bottom * scale)))) {
            // Some GPU surfaces return success with an empty black image.
            for (int y = 0; y < small.Height; y += 8)
                for (int x = 0; x < small.Width; x += 8)
                    if (small.GetPixel(x, y).GetBrightness() > 0.025f) {
                        using (var data = new MemoryStream()) {
                            small.Save(data, ImageFormat.Jpeg);
                            return data.ToArray();
                        }
                    }
            return new byte[0];
        }
    }

    static void Main(string[] args) {
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        if (args.Length == 0) {
            EnumWindows(delegate(IntPtr hwnd, IntPtr state) {
                Rect r;
                if (!Bounds(hwnd, out r)) return true;
                uint pid;
                var tid = GetWindowThreadProcessId(hwnd, out pid);
                var title = new StringBuilder(256);
                if (tid != 0 && GetWindowText(hwnd, title, title.Capacity) > 0) {
                    var name = Convert.ToBase64String(Encoding.UTF8.GetBytes(title.ToString()));
                    Console.WriteLine("{0}:{1}:{2} {3} {4} {5}", hwnd.ToInt64(), pid, tid, r.right, r.bottom, name);
                }
                return true;
            }, IntPtr.Zero);
            return;
        }
        var key = args[0].Split(':');
        var window = new IntPtr(long.Parse(key[0]));
        var owner = uint.Parse(key[1]);
        var thread = uint.Parse(key[2]);
        Bitmap bitmap = null;
        if (args[1] == "preview") {
            var bytes = Preview(window, owner, thread, false, ref bitmap);
            if (bytes != null) Console.OpenStandardOutput().Write(bytes, 0, bytes.Length);
            if (bitmap != null) bitmap.Dispose();
            return;
        }
        var parent = System.Diagnostics.Process.GetProcessById(int.Parse(args[1]));
        if (args.Length == 3 && args[2] == "invert") {
            try {
                while (!parent.HasExited && GetForegroundWindow() == window) {
                    var bytes = Preview(window, owner, thread, true, ref bitmap);
                    if (bytes == null || GetForegroundWindow() != window) break;
                    Console.WriteLine(Convert.ToBase64String(bytes));
                    Thread.Sleep(bytes.Length == 0 ? 450 : 75);
                }
            } catch (IOException) {
                // Overlay closed while the image was being encoded.
            } finally { if (bitmap != null) bitmap.Dispose(); }
            return;
        }
        string previous = null;
        while (!parent.HasExited) {
            uint pid;
            if (GetWindowThreadProcessId(window, out pid) != thread || pid != owner) return;
            var state = "hidden";
            Point p = new Point();
            Rect r;
            if (GetForegroundWindow() == window && Bounds(window, out r) && ClientToScreen(window, ref p))
                state = String.Format("{0} {1} {2} {3}", p.x, p.y, r.right, r.bottom);
            if (state != previous) {
                Console.WriteLine(state);
                previous = state;
            }
            Thread.Sleep(50);
        }
    }
}
