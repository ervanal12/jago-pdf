// Jago PDF - Windows Explorer PDF Thumbnail Provider (halaman 1 + logo kecil Jago PDF di kanan bawah).
// Lapis 1 (cepat): Windows.Data.Pdf bawaan Windows 10/11 (dengan normalisasi header, password kosong, dan fallback RenderToStreamAsync).
// Lapis 2 (cadangan otomatis): Jago PDF.exe --thumb-render (PDF.js) bila Windows.Data.Pdf gagal pada PDF tertentu.
// Kompatibel C# 5 / .NET Framework 4.x (tanpa dependency eksternal).
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Threading;

[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace JagoPdfThumb
{
    public enum WTS_ALPHATYPE
    {
        WTSAT_UNKNOWN = 0,
        WTSAT_RGB = 1,
        WTSAT_ARGB = 2
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("B824B49D-22AC-4161-AC8A-9916E8FA3F7F")]
    public interface IInitializeWithStream
    {
        [PreserveSig]
        int Initialize(IStream pstream, uint grfMode);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("B7D14566-0509-4CCE-A71F-0A554233BD9B")]
    public interface IInitializeWithFile
    {
        [PreserveSig]
        int Initialize([MarshalAs(UnmanagedType.LPWStr)] string pszFilePath, uint grfMode);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("E357FCCD-A995-4576-B01F-234630154E96")]
    public interface IThumbnailProvider
    {
        [PreserveSig]
        int GetThumbnail(uint cx, out IntPtr phbmp, out WTS_ALPHATYPE pdwAlpha);
    }

    // ---------- WinRT COM Interop (Windows.Data.Pdf bawaan Windows 10/11) ----------
    [StructLayout(LayoutKind.Sequential)]
    internal struct WinRtSize
    {
        public float Width;
        public float Height;
    }

    [StructLayout(LayoutKind.Sequential)]
    internal struct WinRtRect
    {
        public float X;
        public float Y;
        public float Width;
        public float Height;
    }

    [StructLayout(LayoutKind.Sequential)]
    internal struct BITMAPINFOHEADER
    {
        public uint biSize;
        public int biWidth;
        public int biHeight;
        public ushort biPlanes;
        public ushort biBitCount;
        public uint biCompression;
        public uint biSizeImage;
        public int biXPelsPerMeter;
        public int biYPelsPerMeter;
        public uint biClrUsed;
        public uint biClrImportant;
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("30D5A829-7FA4-4026-83BB-D75BAE4EA99E")]
    internal interface IClosable
    {
        int GetIids(out uint iidCount, out IntPtr iids);
        int GetRuntimeClassName(out IntPtr className);
        int GetTrustLevel(out int trustLevel);
        [PreserveSig] int Close();
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("00000036-0000-0000-C000-000000000046")]
    internal interface IAsyncInfo
    {
        int GetIids(out uint iidCount, out IntPtr iids);
        int GetRuntimeClassName(out IntPtr className);
        int GetTrustLevel(out int trustLevel);
        [PreserveSig] int get_Id(out uint id);
        [PreserveSig] int get_Status(out int status);
        [PreserveSig] int get_ErrorCode(out int errorCode);
        [PreserveSig] int Cancel();
        [PreserveSig] int Close();
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("433A0B5F-C007-4788-90F2-08143D922599")]
    internal interface IPdfDocumentStatics
    {
        int GetIids(out uint iidCount, out IntPtr iids);
        int GetRuntimeClassName(out IntPtr className);
        int GetTrustLevel(out int trustLevel);
        [PreserveSig] int LoadFromFileAsync(IntPtr file, out IntPtr asyncOp);
        [PreserveSig] int LoadFromFileWithPasswordAsync(IntPtr file, IntPtr password, out IntPtr asyncOp);
        [PreserveSig] int LoadFromStreamAsync(IntPtr randomAccessStream, out IntPtr asyncOp);
        [PreserveSig] int LoadFromStreamWithPasswordAsync(IntPtr randomAccessStream, IntPtr password, out IntPtr asyncOp);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("AC7EBEDD-80FA-4089-846E-81B77FF5A86C")]
    internal interface IPdfDocument
    {
        int GetIids(out uint iidCount, out IntPtr iids);
        int GetRuntimeClassName(out IntPtr className);
        int GetTrustLevel(out int trustLevel);
        [PreserveSig] int GetPage(uint pageIndex, out IntPtr pdfPage);
        [PreserveSig] int get_PageCount(out uint value);
        [PreserveSig] int get_IsPasswordProtected(out bool value);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("9DB4B0C8-5320-4CFC-AD76-493FDAD0E594")]
    internal interface IPdfPage
    {
        int GetIids(out uint iidCount, out IntPtr iids);
        int GetRuntimeClassName(out IntPtr className);
        int GetTrustLevel(out int trustLevel);
        [PreserveSig] int RenderToStreamAsync(IntPtr outputStream, out IntPtr asyncAction);
        [PreserveSig] int RenderWithOptionsToStreamAsync(IntPtr outputStream, IntPtr options, out IntPtr asyncAction);
        [PreserveSig] int PreparePageAsync(out IntPtr asyncAction);
        [PreserveSig] int get_Index(out uint value);
        [PreserveSig] int get_Size(out WinRtSize value);
        [PreserveSig] int get_Dimensions(out IntPtr value);
        [PreserveSig] int get_Rotation(out int value);
        [PreserveSig] int get_PreferredZoom(out float value);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("3C98056F-B7CF-4C29-9A04-52D90267F425")]
    internal interface IPdfPageRenderOptions
    {
        int GetIids(out uint iidCount, out IntPtr iids);
        int GetRuntimeClassName(out IntPtr className);
        int GetTrustLevel(out int trustLevel);
        [PreserveSig] int get_SourceRect(out WinRtRect value);
        [PreserveSig] int put_SourceRect(WinRtRect value);
        [PreserveSig] int get_DestinationWidth(out uint value);
        [PreserveSig] int put_DestinationWidth(uint value);
        [PreserveSig] int get_DestinationHeight(out uint value);
        [PreserveSig] int put_DestinationHeight(uint value);
        [PreserveSig] int get_BackgroundColor(out uint value);
        [PreserveSig] int put_BackgroundColor(uint value);
        [PreserveSig] int get_IsIgnoringHighContrast(out bool value);
        [PreserveSig] int put_IsIgnoringHighContrast(bool value);
        [PreserveSig] int get_BitmapEncoderId(out Guid value);
        [PreserveSig] int put_BitmapEncoderId(Guid value);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("8FCE5227-04DA-11d1-A004-00805F8ABE06")]
    internal interface IEmptyVolumeCache
    {
        [PreserveSig] int Initialize(IntPtr hkRegKey, [MarshalAs(UnmanagedType.LPWStr)] string pcwszVolume, out IntPtr ppwszDisplayName, out IntPtr ppwszDescription, ref uint pdwFlags);
        [PreserveSig] int GetSpaceUsed(out ulong pdwlSpaceUsed, IntPtr picb);
        [PreserveSig] int Purge(ulong dwlSpaceToFree, IntPtr picb);
        [PreserveSig] int ShowProperties(IntPtr hwnd);
        [PreserveSig] int Deactivate(out uint pdwFlags);
    }

    internal delegate IStream StreamFactory();

    internal static class Native
    {
        public static readonly Guid IID_IRandomAccessStream = new Guid("905A0FE1-BC53-11DF-8C49-001E4FC686DA");
        public static readonly Guid IID_IStream = new Guid("0000000C-0000-0000-C000-000000000046");
        public static readonly Guid IID_IPdfDocumentStatics = new Guid("433A0B5F-C007-4788-90F2-08143D922599");
        public static readonly Guid IID_IAsyncInfo = new Guid("00000036-0000-0000-C000-000000000046");
        public static readonly Guid IID_IClosable = new Guid("30D5A829-7FA4-4026-83BB-D75BAE4EA99E");

        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        public delegate int GetResultsPtrDelegate(IntPtr self, out IntPtr result);

        [DllImport("combase.dll", PreserveSig = true)]
        public static extern int RoInitialize(int initType);

        [DllImport("combase.dll", PreserveSig = true)]
        public static extern void RoUninitialize();

        [DllImport("combase.dll", PreserveSig = true)]
        public static extern int WindowsCreateString([MarshalAs(UnmanagedType.LPWStr)] string sourceString, uint length, out IntPtr hstring);

        [DllImport("combase.dll", PreserveSig = true)]
        public static extern int WindowsDeleteString(IntPtr hstring);

        [DllImport("combase.dll", PreserveSig = true)]
        public static extern int RoGetActivationFactory(IntPtr activatableClassId, ref Guid iid, out IntPtr factory);

        [DllImport("combase.dll", PreserveSig = true)]
        public static extern int RoActivateInstance(IntPtr activatableClassId, out IntPtr instance);

        [DllImport("shcore.dll", PreserveSig = true)]
        public static extern int CreateRandomAccessStreamOverStream(IStream stream, int options, ref Guid riid, out IntPtr ppv);

        [DllImport("shcore.dll", PreserveSig = true)]
        public static extern int CreateStreamOverRandomAccessStream(IntPtr randomAccessStream, ref Guid riid, out IStream ppv);

        [DllImport("shlwapi.dll", PreserveSig = true)]
        public static extern IntPtr SHCreateMemStream(byte[] pInit, uint cbInit);

        [DllImport("shlwapi.dll", CharSet = CharSet.Unicode, PreserveSig = true)]
        public static extern int SHCreateStreamOnFileEx(string pszFile, uint grfMode, uint dwAttributes, bool fCreate, IntPtr pstmTemplate, out IStream ppstm);

        [DllImport("advapi32.dll", CharSet = CharSet.Unicode)]
        public static extern int RegOpenKeyEx(UIntPtr hKey, string subKey, uint options, int samDesired, out IntPtr phkResult);

        [DllImport("advapi32.dll")]
        public static extern int RegCloseKey(IntPtr hKey);

        [DllImport("shell32.dll")]
        public static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);

        [DllImport("ole32.dll", PreserveSig = true)]
        public static extern int CreateStreamOnHGlobal(IntPtr hGlobal, bool fDeleteOnRelease, out IStream ppstm);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern IntPtr GlobalAlloc(uint uFlags, UIntPtr dwBytes);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern IntPtr GlobalLock(IntPtr hMem);

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        public static extern bool GlobalUnlock(IntPtr hMem);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern IntPtr GlobalFree(IntPtr hMem);

        [DllImport("gdi32.dll", SetLastError = true)]
        public static extern IntPtr CreateDIBSection(IntPtr hdc, ref BITMAPINFOHEADER pbmi, uint iUsage, out IntPtr ppvBits, IntPtr hSection, uint dwOffset);

        public static IntPtr HString(string s)
        {
            if (s == null) s = string.Empty;
            IntPtr h;
            int hr = WindowsCreateString(s, (uint)s.Length, out h);
            if (hr < 0) Marshal.ThrowExceptionForHR(hr);
            return h;
        }

        public static void TryClose(IntPtr objPtr)
        {
            if (objPtr == IntPtr.Zero) return;
            IntPtr closablePtr = IntPtr.Zero;
            Guid iid = IID_IClosable;
            try
            {
                if (Marshal.QueryInterface(objPtr, ref iid, out closablePtr) == 0 && closablePtr != IntPtr.Zero)
                {
                    IClosable c = (IClosable)Marshal.GetObjectForIUnknown(closablePtr);
                    c.Close();
                }
            }
            catch { }
            finally
            {
                if (closablePtr != IntPtr.Zero) Marshal.Release(closablePtr);
            }
        }

        public static void TryCloseAsync(IntPtr asyncPtr)
        {
            if (asyncPtr == IntPtr.Zero) return;
            IntPtr infoPtr = IntPtr.Zero;
            Guid iid = IID_IAsyncInfo;
            try
            {
                if (Marshal.QueryInterface(asyncPtr, ref iid, out infoPtr) == 0 && infoPtr != IntPtr.Zero)
                {
                    IAsyncInfo info = (IAsyncInfo)Marshal.GetObjectForIUnknown(infoPtr);
                    info.Close();
                }
            }
            catch { }
            finally
            {
                if (infoPtr != IntPtr.Zero) Marshal.Release(infoPtr);
            }
        }

        public static void WaitAsync(IntPtr asyncPtr, int timeoutMs)
        {
            IntPtr infoPtr = IntPtr.Zero;
            Guid iid = IID_IAsyncInfo;
            int hr = Marshal.QueryInterface(asyncPtr, ref iid, out infoPtr);
            if (hr < 0) Marshal.ThrowExceptionForHR(hr);
            try
            {
                IAsyncInfo info = (IAsyncInfo)Marshal.GetObjectForIUnknown(infoPtr);
                int waited = 0;
                int status = 0;
                while (waited < timeoutMs)
                {
                    info.get_Status(out status);
                    if (status != 0) break;
                    Thread.Sleep(5);
                    waited += 5;
                }
                if (status != 1)
                {
                    if (status == 0)
                    {
                        try { info.Cancel(); } catch { }
                    }
                    int errHr = 0;
                    info.get_ErrorCode(out errHr);
                    throw new InvalidOperationException("WinRT async gagal (status=" + status + ", hr=0x" + errHr.ToString("X8") + ")");
                }
            }
            finally
            {
                if (infoPtr != IntPtr.Zero) Marshal.Release(infoPtr);
            }
        }

        public static IntPtr AsyncGetResultsPtr(IntPtr asyncOpPtr)
        {
            // Slot vtable 8 pada IAsyncOperation<T> adalah GetResults(out IntPtr)
            IntPtr vtable = Marshal.ReadIntPtr(asyncOpPtr);
            IntPtr fnPtr = Marshal.ReadIntPtr(vtable, 8 * IntPtr.Size);
            GetResultsPtrDelegate fn = (GetResultsPtrDelegate)Marshal.GetDelegateForFunctionPointer(fnPtr, typeof(GetResultsPtrDelegate));
            IntPtr res;
            int hr = fn(asyncOpPtr, out res);
            if (hr < 0) Marshal.ThrowExceptionForHR(hr);
            return res;
        }
    }

    [ComVisible(true)]
    [Guid("8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09")]
    [ClassInterface(ClassInterfaceType.None)]
    public class PdfThumbnailProvider : IInitializeWithStream, IInitializeWithFile, IThumbnailProvider
    {
        private static readonly SemaphoreSlim _winRtSem = new SemaphoreSlim(3, 3);
        private static readonly SemaphoreSlim _fallbackSem = new SemaphoreSlim(3, 3);
        private static readonly object _logLock = new object();
        private static readonly object _badgeLock = new object();
        private static byte[] _badgeBytes;
        private const int LARGE_PDF_THRESHOLD = 48 * 1024 * 1024;

        private byte[] _pdfBytes;
        private string _filePath;
        private bool _ownsTempFile;

        private void CleanupOwnedTempFile()
        {
            if (_ownsTempFile && !string.IsNullOrEmpty(_filePath))
            {
                try { if (File.Exists(_filePath)) File.Delete(_filePath); } catch { }
            }
            _ownsTempFile = false;
        }

        public int Initialize(IStream pstream, uint grfMode)
        {
            if (pstream == null) return unchecked((int)0x80070057);
            try
            {
                CleanupOwnedTempFile();
                _pdfBytes = null;
                _filePath = null;
                string spilledPath;
                byte[] data = ReadStreamWithSpill(pstream, LARGE_PDF_THRESHOLD, out spilledPath);
                if (!string.IsNullOrEmpty(spilledPath))
                {
                    _filePath = spilledPath;
                    _ownsTempFile = true;
                }
                else
                {
                    _pdfBytes = data;
                }
                return 0;
            }
            catch (Exception ex)
            {
                CleanupOwnedTempFile();
                LogError("Initialize(IStream)", ex);
                return unchecked((int)0x80004005);
            }
        }

        public int Initialize(string pszFilePath, uint grfMode)
        {
            if (string.IsNullOrEmpty(pszFilePath) || !File.Exists(pszFilePath)) return unchecked((int)0x80070002);
            try
            {
                CleanupOwnedTempFile();
                _filePath = pszFilePath;
                FileInfo fi = new FileInfo(pszFilePath);
                if (fi.Length > LARGE_PDF_THRESHOLD)
                {
                    _pdfBytes = null;
                }
                else
                {
                    _pdfBytes = File.ReadAllBytes(pszFilePath);
                }
                return 0;
            }
            catch (Exception ex)
            {
                LogError("Initialize(File)", ex);
                return unchecked((int)0x80004005);
            }
        }

        public int GetThumbnail(uint cx, out IntPtr phbmp, out WTS_ALPHATYPE pdwAlpha)
        {
            phbmp = IntPtr.Zero;
            pdwAlpha = WTS_ALPHATYPE.WTSAT_RGB;
            bool hasBytes = (_pdfBytes != null && _pdfBytes.Length >= 8);
            bool hasFile = (!string.IsNullOrEmpty(_filePath) && File.Exists(_filePath));
            if (!hasBytes && !hasFile)
            {
                CleanupOwnedTempFile();
                return unchecked((int)0x80004005);
            }
            try
            {
                int maxDim = (int)Math.Max(32, Math.Min(1024, cx));
                using (Image badge = LoadEmbeddedBadge())
                using (Bitmap bmp = RenderPdfWithFallback(_pdfBytes, _filePath, maxDim, badge))
                {
                    if (bmp == null) return unchecked((int)0x80004005);
                    phbmp = BitmapToDibSection(bmp);
                    if (phbmp == IntPtr.Zero) return unchecked((int)0x80004005);
                    pdwAlpha = WTS_ALPHATYPE.WTSAT_RGB;
                    return 0;
                }
            }
            catch (Exception ex)
            {
                LogError("GetThumbnail", ex);
                return unchecked((int)0x80004005);
            }
            finally
            {
                CleanupOwnedTempFile();
            }
        }

        // Ambil perkiraan ukuran cache thumbnail Windows Explorer lewat IEmptyVolumeCache resmi (read-only).
        public static long GetExplorerThumbnailCacheBytes()
        {
            try
            {
                long result = -1;
                RunInSta(delegate()
                {
                    result = QueryOrPurgeThumbCache(false);
                });
                return result;
            }
            catch (Exception ex)
            {
                LogError("GetExplorerThumbnailCacheBytes", ex);
                return -1;
            }
        }

        // Bersihkan cache thumbnail Windows Explorer secara resmi tanpa menghentikan explorer.exe.
        public static bool PurgeExplorerThumbnailCache()
        {
            bool ok = false;
            try
            {
                RunInSta(delegate()
                {
                    ok = QueryOrPurgeThumbCache(true) >= 0;
                });
            }
            catch (Exception ex)
            {
                LogError("PurgeExplorerThumbnailCache", ex);
            }

            try
            {
                string cacheDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft", "Windows", "Explorer");
                if (Directory.Exists(cacheDir))
                {
                    string[] files = Directory.GetFiles(cacheDir, "thumbcache_*.db");
                    for (int i = 0; i < files.Length; i++)
                    {
                        try { File.Delete(files[i]); } catch { }
                    }
                }
            }
            catch { }

            try
            {
                Native.SHChangeNotify(0x08000000, 0x0000, IntPtr.Zero, IntPtr.Zero);
            }
            catch { }
            return ok;
        }

        private static void RunInSta(ThreadStart action)
        {
            if (Thread.CurrentThread.GetApartmentState() == ApartmentState.STA)
            {
                action();
                return;
            }
            Exception err = null;
            Thread th = new Thread(delegate()
            {
                try { action(); }
                catch (Exception ex) { err = ex; }
            });
            th.IsBackground = true;
            th.SetApartmentState(ApartmentState.STA);
            th.Start();
            if (!th.Join(20000)) throw new TimeoutException("Operasi cache thumbnail melebihi batas waktu.");
            if (err != null) throw new InvalidOperationException(err.Message, err);
        }

        private static long QueryOrPurgeThumbCache(bool purge)
        {
            IntPtr hk = IntPtr.Zero;
            object obj = null;
            IntPtr disp = IntPtr.Zero;
            IntPtr desc = IntPtr.Zero;
            try
            {
                // HKEY_LOCAL_MACHINE = 0x80000002, KEY_READ = 0x20019
                Native.RegOpenKeyEx(new UIntPtr(0x80000002u), @"SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\VolumeCaches\Thumbnail Cache", 0, 0x20019, out hk);
                Type t = Type.GetTypeFromCLSID(new Guid("889900c3-59f3-4c2f-ae21-a409ea01e605"));
                if (t == null) return -1;
                obj = Activator.CreateInstance(t);
                IEmptyVolumeCache evc = (IEmptyVolumeCache)obj;
                uint flags = 0;
                string root = Path.GetPathRoot(Environment.SystemDirectory);
                if (string.IsNullOrEmpty(root)) root = @"C:\";
                int hrInit = evc.Initialize(hk, root, out disp, out desc, ref flags);
                if (hrInit < 0) return -1;
                ulong space = 0;
                int hrSpace = evc.GetSpaceUsed(out space, IntPtr.Zero);
                if (purge && hrSpace >= 0)
                {
                    evc.Purge(space, IntPtr.Zero);
                }
                uint dflags = 0;
                evc.Deactivate(out dflags);
                if (hrSpace < 0) return -1;
                return (long)Math.Min((ulong)long.MaxValue, space);
            }
            finally
            {
                if (disp != IntPtr.Zero) Marshal.FreeCoTaskMem(disp);
                if (desc != IntPtr.Zero) Marshal.FreeCoTaskMem(desc);
                if (obj != null) { try { Marshal.ReleaseComObject(obj); } catch { } }
                if (hk != IntPtr.Zero) Native.RegCloseKey(hk);
            }
        }

        // Fungsi pembantu untuk pengujian langsung dari PowerShell / Node
        public static void RenderFileToPng(string pdfPath, string outPngPath, int maxDim, string badgePath)
        {
            FileInfo fi = new FileInfo(pdfPath);
            byte[] data = fi.Length > LARGE_PDF_THRESHOLD ? null : File.ReadAllBytes(pdfPath);
            Image badge = null;
            try
            {
                if (!string.IsNullOrEmpty(badgePath) && File.Exists(badgePath)) badge = Image.FromFile(badgePath);
                else badge = LoadEmbeddedBadge();
                using (Bitmap bmp = RenderPdfWithFallback(data, pdfPath, maxDim, badge))
                {
                    if (bmp == null) throw new InvalidOperationException("Gagal merender halaman 1 PDF.");
                    bmp.Save(outPngPath, ImageFormat.Png);
                }
            }
            finally
            {
                if (badge != null) badge.Dispose();
            }
        }

        // Bersihkan byte sampah/BOM sebelum %PDF- dan opsional turunkan header %PDF-2.x ke %PDF-1.7 di memori (untuk WinRT).
        public static byte[] NormalizePdfBytes(byte[] raw, bool downgradePdf2)
        {
            if (raw == null || raw.Length < 8) return raw;
            int start = 0;
            int limit = Math.Min(raw.Length - 5, 4096);
            for (int i = 0; i <= limit; i++)
            {
                if (raw[i] == 0x25 && raw[i + 1] == 0x50 && raw[i + 2] == 0x44 && raw[i + 3] == 0x46 && raw[i + 4] == 0x2D)
                {
                    start = i;
                    break;
                }
            }

            bool needDowngrade = downgradePdf2 && (start + 7 < raw.Length) && raw[start + 5] == (byte)'2' && raw[start + 6] == (byte)'.';
            if (start == 0 && !needDowngrade) return raw;

            int len = raw.Length - start;
            byte[] copy = new byte[len];
            Buffer.BlockCopy(raw, start, copy, 0, len);
            if (needDowngrade)
            {
                copy[5] = (byte)'1';
                copy[6] = (byte)'.';
                copy[7] = (byte)'7';
            }
            return copy;
        }

        private static string PrepareNormalizedFileIfNeeded(string filePath, out bool createdTemp)
        {
            createdTemp = false;
            byte[] head = new byte[4096];
            int got;
            using (FileStream fs = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
            {
                got = fs.Read(head, 0, head.Length);
            }
            if (got < 8) return filePath;
            int start = 0;
            int limit = Math.Min(got - 5, 4096);
            for (int i = 0; i <= limit; i++)
            {
                if (head[i] == 0x25 && head[i + 1] == 0x50 && head[i + 2] == 0x44 && head[i + 3] == 0x46 && head[i + 4] == 0x2D)
                {
                    start = i;
                    break;
                }
            }
            bool needDowngrade = (start + 7 < got) && head[start + 5] == (byte)'2' && head[start + 6] == (byte)'.';
            if (start == 0 && !needDowngrade) return filePath;

            string workDir = Path.Combine(Path.GetTempPath(), "jago-pdf-thumb");
            Directory.CreateDirectory(workDir);
            string tmpPath = Path.Combine(workDir, Guid.NewGuid().ToString("N") + ".norm.pdf");
            using (FileStream src = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
            using (FileStream dst = new FileStream(tmpPath, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                if (start > 0) src.Seek(start, SeekOrigin.Begin);
                byte[] buf = new byte[65536];
                bool first = true;
                int n;
                while ((n = src.Read(buf, 0, buf.Length)) > 0)
                {
                    if (first && needDowngrade && n >= 8)
                    {
                        buf[5] = (byte)'1';
                        buf[6] = (byte)'.';
                        buf[7] = (byte)'7';
                    }
                    first = false;
                    dst.Write(buf, 0, n);
                }
            }
            createdTemp = true;
            return tmpPath;
        }

        private static Bitmap RenderPdfWithFallback(byte[] pdfBytes, string filePath, int maxDim, Image badge)
        {
            Exception firstErr = null;

            // Lapis 1: Windows.Data.Pdf bawaan Windows (sangat cepat, ~10-40 ms)
            string normTmp = null;
            try
            {
                StreamFactory factory = null;
                if (pdfBytes != null && pdfBytes.Length >= 8)
                {
                    byte[] normalized = NormalizePdfBytes(pdfBytes, true);
                    factory = delegate() { return BytesToIStream(normalized); };
                }
                else if (!string.IsNullOrEmpty(filePath) && File.Exists(filePath))
                {
                    bool createdTmp;
                    string srcPath = PrepareNormalizedFileIfNeeded(filePath, out createdTmp);
                    if (createdTmp) normTmp = srcPath;
                    factory = delegate() { return FileToIStream(srcPath); };
                }

                if (factory != null)
                {
                    Bitmap bmp = RenderPdfStreamWinRt(factory, maxDim, badge);
                    if (bmp != null) return bmp;
                }
            }
            catch (Exception ex)
            {
                firstErr = ex;
            }
            finally
            {
                if (!string.IsNullOrEmpty(normTmp))
                {
                    try { if (File.Exists(normTmp)) File.Delete(normTmp); } catch { }
                }
            }

            // Lapis 2: Cadangan otomatis memakai Jago PDF.exe --thumb-render (mesin PDF.js)
            try
            {
                Bitmap fb = RenderPdfViaAppFallback(pdfBytes, filePath, maxDim, badge);
                if (fb != null) return fb;
            }
            catch (Exception ex2)
            {
                LogError("Fallback(PDF.js)", ex2);
                if (firstErr != null) LogError("Primary(WinRT)", firstErr);
                return null;
            }

            if (firstErr != null) LogError("Primary(WinRT)", firstErr);
            return null;
        }

        private static string FindJagoPdfExe()
        {
            try
            {
                string envExe = Environment.GetEnvironmentVariable("JAGO_PDF_EXE");
                if (!string.IsNullOrEmpty(envExe) && File.Exists(envExe)) return envExe;

                Assembly asm = Assembly.GetExecutingAssembly();
                string dllPath = asm.Location;
                if (string.IsNullOrEmpty(dllPath) && !string.IsNullOrEmpty(asm.CodeBase))
                {
                    try { dllPath = new Uri(asm.CodeBase).LocalPath; } catch { }
                }
                if (string.IsNullOrEmpty(dllPath)) return null;
                string dllDir = Path.GetDirectoryName(dllPath);
                if (string.IsNullOrEmpty(dllDir)) return null;

                string[] candidates = new string[]
                {
                    Path.GetFullPath(Path.Combine(dllDir, "..", "..", "Jago PDF.exe")),
                    Path.GetFullPath(Path.Combine(dllDir, "..", "Jago PDF.exe")),
                    Path.Combine(dllDir, "Jago PDF.exe")
                };
                for (int i = 0; i < candidates.Length; i++)
                {
                    if (File.Exists(candidates[i])) return candidates[i];
                }
            }
            catch { }
            return null;
        }

        private static Bitmap RenderPdfViaAppFallback(byte[] pdfBytes, string filePath, int maxDim, Image badge)
        {
            string exe = FindJagoPdfExe();
            if (string.IsNullOrEmpty(exe))
            {
                LogError("Fallback(PDF.js)", new FileNotFoundException("Jago PDF.exe tidak ditemukan dari lokasi DLL."));
                return null;
            }

            if (!_fallbackSem.Wait(45000))
            {
                LogError("Fallback(PDF.js)", new TimeoutException("Antrean fallback PDF.js penuh (>45 detik)."));
                return null;
            }
            string tmpPdf = null;
            string tmpPng = null;
            try
            {
                string workDir = Path.Combine(Path.GetTempPath(), "jago-pdf-thumb");
                Directory.CreateDirectory(workDir);
                string token = Guid.NewGuid().ToString("N");
                tmpPng = Path.Combine(workDir, token + ".png");

                string inPdf = filePath;
                if (string.IsNullOrEmpty(inPdf) || !File.Exists(inPdf))
                {
                    tmpPdf = Path.Combine(workDir, token + ".pdf");
                    File.WriteAllBytes(tmpPdf, pdfBytes);
                    inPdf = tmpPdf;
                }

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = exe;
                psi.Arguments = "--thumb-render \"" + inPdf + "\" \"" + tmpPng + "\" " + maxDim;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.WindowStyle = ProcessWindowStyle.Hidden;
                if (psi.EnvironmentVariables.ContainsKey("ELECTRON_RUN_AS_NODE"))
                {
                    psi.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
                }

                using (Process proc = Process.Start(psi))
                {
                    if (proc == null) return null;
                    if (!proc.WaitForExit(30000))
                    {
                        try { proc.Kill(); } catch { }
                        LogError("Fallback(PDF.js)", new TimeoutException("Proses --thumb-render melebihi 30 detik."));
                        return null;
                    }
                    if (proc.ExitCode != 0 || !File.Exists(tmpPng))
                    {
                        LogError("Fallback(PDF.js)", new InvalidOperationException("Proses --thumb-render gagal (exit=" + proc.ExitCode + ")."));
                        return null;
                    }
                }

                byte[] pngBytes = File.ReadAllBytes(tmpPng);
                if (pngBytes == null || pngBytes.Length < 64) return null;

                using (MemoryStream ms = new MemoryStream(pngBytes))
                using (Image rendered = Image.FromStream(ms))
                {
                    int w = rendered.Width;
                    int h = rendered.Height;
                    if (w <= 0 || h <= 0) return null;
                    double scale = Math.Min((double)maxDim / w, (double)maxDim / h);
                    int dstW = Math.Max(1, (int)Math.Round(w * Math.Min(1.0, scale)));
                    int dstH = Math.Max(1, (int)Math.Round(h * Math.Min(1.0, scale)));
                    return ComposeThumbnail(rendered, dstW, dstH, badge);
                }
            }
            finally
            {
                _fallbackSem.Release();
                try { if (!string.IsNullOrEmpty(tmpPng) && File.Exists(tmpPng)) File.Delete(tmpPng); } catch { }
                try { if (!string.IsNullOrEmpty(tmpPdf) && File.Exists(tmpPdf)) File.Delete(tmpPdf); } catch { }
            }
        }

        private static Bitmap ComposeThumbnail(Image rendered, int dstW, int dstH, Image badge)
        {
            Bitmap result = new Bitmap(dstW, dstH, PixelFormat.Format32bppArgb);
            using (Graphics g = Graphics.FromImage(result))
            {
                g.SmoothingMode = SmoothingMode.HighQuality;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.Clear(Color.White);
                g.DrawImage(rendered, 0, 0, dstW, dstH);

                // Bingkai tipis halaman agar rapi di mode gelap maupun terang Windows Explorer
                if (dstW >= 2 && dstH >= 2)
                {
                    using (Pen border = new Pen(Color.FromArgb(60, 0, 0, 0), 1f))
                    {
                        g.DrawRectangle(border, 0, 0, dstW - 1, dstH - 1);
                    }
                }

                // Logo kecil Jago PDF di sudut kanan bawah (tetap proporsional walau rasio sangat tipis/lebar)
                int minSide = Math.Min(dstW, dstH);
                if (badge != null && minSide >= 14)
                {
                    int bSize = Math.Max(18, Math.Min(60, (int)Math.Round(minSide * 0.27)));
                    if (bSize > minSide - 4) bSize = Math.Max(10, minSide - 4);
                    int pad = Math.Max(2, Math.Min(Math.Max(4, bSize / 8), (minSide - bSize) / 2));
                    int bx = dstW - bSize - pad;
                    int by = dstH - bSize - pad;
                    g.DrawImage(badge, bx, by, bSize, bSize);
                }
            }
            return result;
        }

        private static IntPtr BitmapToDibSection(Bitmap bmp)
        {
            int w = bmp.Width;
            int h = bmp.Height;
            BITMAPINFOHEADER bmi = new BITMAPINFOHEADER();
            bmi.biSize = 40;
            bmi.biWidth = w;
            bmi.biHeight = -h; // top-down DIB
            bmi.biPlanes = 1;
            bmi.biBitCount = 32;
            bmi.biCompression = 0; // BI_RGB

            IntPtr bitsPtr = IntPtr.Zero;
            IntPtr hBmp = Native.CreateDIBSection(IntPtr.Zero, ref bmi, 0, out bitsPtr, IntPtr.Zero, 0);
            if (hBmp == IntPtr.Zero || bitsPtr == IntPtr.Zero)
            {
                return bmp.GetHbitmap(Color.White);
            }

            BitmapData bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            try
            {
                int rowBytes = w * 4;
                byte[] row = new byte[rowBytes];
                for (int y = 0; y < h; y++)
                {
                    IntPtr src = IntPtr.Add(bd.Scan0, y * bd.Stride);
                    IntPtr dst = IntPtr.Add(bitsPtr, y * rowBytes);
                    Marshal.Copy(src, row, 0, rowBytes);
                    Marshal.Copy(row, 0, dst, rowBytes);
                }
            }
            finally
            {
                bmp.UnlockBits(bd);
            }
            return hBmp;
        }

        private static Image LoadEmbeddedBadge()
        {
            try
            {
                byte[] bytes = _badgeBytes;
                if (bytes == null)
                {
                    lock (_badgeLock)
                    {
                        if (_badgeBytes == null)
                        {
                            Assembly asm = Assembly.GetExecutingAssembly();
                            using (Stream s = asm.GetManifestResourceStream("JagoPdfThumb.icon.png"))
                            {
                                if (s != null)
                                {
                                    using (MemoryStream ms = new MemoryStream())
                                    {
                                        s.CopyTo(ms);
                                        _badgeBytes = ms.ToArray();
                                    }
                                }
                            }
                        }
                        bytes = _badgeBytes;
                    }
                }
                if (bytes == null || bytes.Length == 0) return null;
                using (MemoryStream ms = new MemoryStream(bytes))
                using (Image img = Image.FromStream(ms))
                {
                    return new Bitmap(img);
                }
            }
            catch { }
            return null;
        }

        private static byte[] ReadAllIStream(IStream stream)
        {
            try { stream.Seek(0, 0, IntPtr.Zero); } catch { }
            using (MemoryStream ms = new MemoryStream())
            {
                byte[] buf = new byte[65536];
                IntPtr readPtr = Marshal.AllocCoTaskMem(4);
                try
                {
                    while (true)
                    {
                        Marshal.WriteInt32(readPtr, 0);
                        stream.Read(buf, buf.Length, readPtr);
                        int got = Marshal.ReadInt32(readPtr);
                        if (got <= 0) break;
                        ms.Write(buf, 0, got);
                    }
                }
                finally
                {
                    Marshal.FreeCoTaskMem(readPtr);
                }
                return ms.ToArray();
            }
        }

        private static byte[] ReadStreamWithSpill(IStream stream, int spillThreshold, out string spilledFilePath)
        {
            spilledFilePath = null;
            try { stream.Seek(0, 0, IntPtr.Zero); } catch { }
            MemoryStream ms = new MemoryStream();
            FileStream fs = null;
            IntPtr readPtr = Marshal.AllocCoTaskMem(4);
            try
            {
                byte[] buf = new byte[65536];
                while (true)
                {
                    Marshal.WriteInt32(readPtr, 0);
                    stream.Read(buf, buf.Length, readPtr);
                    int got = Marshal.ReadInt32(readPtr);
                    if (got <= 0) break;

                    if (fs == null)
                    {
                        if (ms.Length + got > spillThreshold)
                        {
                            string workDir = Path.Combine(Path.GetTempPath(), "jago-pdf-thumb");
                            Directory.CreateDirectory(workDir);
                            spilledFilePath = Path.Combine(workDir, Guid.NewGuid().ToString("N") + ".pdf");
                            fs = new FileStream(spilledFilePath, FileMode.Create, FileAccess.Write, FileShare.None);
                            ms.WriteTo(fs);
                            ms.Dispose();
                            ms = null;
                            fs.Write(buf, 0, got);
                        }
                        else
                        {
                            ms.Write(buf, 0, got);
                        }
                    }
                    else
                    {
                        fs.Write(buf, 0, got);
                    }
                }

                if (fs != null)
                {
                    fs.Flush();
                    return null;
                }
                return ms.ToArray();
            }
            catch
            {
                if (fs != null) { fs.Dispose(); fs = null; }
                if (!string.IsNullOrEmpty(spilledFilePath))
                {
                    try { if (File.Exists(spilledFilePath)) File.Delete(spilledFilePath); } catch { }
                    spilledFilePath = null;
                }
                throw;
            }
            finally
            {
                if (fs != null) fs.Dispose();
                if (ms != null) ms.Dispose();
                Marshal.FreeCoTaskMem(readPtr);
            }
        }

        private static IStream FileToIStream(string path)
        {
            IStream stm;
            // STGM_READ | STGM_SHARE_DENY_NONE = 0x00000000 | 0x00000040 (atau STGM_SHARE_DENY_WRITE = 0x20)
            int hr = Native.SHCreateStreamOnFileEx(path, 0x00000020, 0, false, IntPtr.Zero, out stm);
            if (hr < 0)
            {
                hr = Native.SHCreateStreamOnFileEx(path, 0x00000040, 0, false, IntPtr.Zero, out stm);
            }
            if (hr < 0) Marshal.ThrowExceptionForHR(hr);
            return stm;
        }

        private static IStream BytesToIStream(byte[] data)
        {
            IntPtr pStm = Native.SHCreateMemStream(data, (uint)data.Length);
            if (pStm != IntPtr.Zero)
            {
                try
                {
                    return (IStream)Marshal.GetObjectForIUnknown(pStm);
                }
                finally
                {
                    Marshal.Release(pStm);
                }
            }

            // Cadangan memakai GMEM_MOVEABLE (0x0002) sesuai syarat resmi CreateStreamOnHGlobal
            IntPtr hMem = Native.GlobalAlloc(0x0002, new UIntPtr((uint)data.Length));
            if (hMem == IntPtr.Zero) throw new OutOfMemoryException("GlobalAlloc gagal");
            IntPtr locked = Native.GlobalLock(hMem);
            if (locked == IntPtr.Zero)
            {
                Native.GlobalFree(hMem);
                throw new OutOfMemoryException("GlobalLock gagal");
            }
            try
            {
                Marshal.Copy(data, 0, locked, data.Length);
            }
            finally
            {
                Native.GlobalUnlock(hMem);
            }

            IStream stm;
            int hr = Native.CreateStreamOnHGlobal(hMem, true, out stm);
            if (hr < 0)
            {
                Native.GlobalFree(hMem);
                Marshal.ThrowExceptionForHR(hr);
            }
            return stm;
        }

        private static Bitmap RenderPdfStreamWinRt(StreamFactory factory, int maxDim, Image badge)
        {
            if (!_winRtSem.Wait(20000)) throw new TimeoutException("Antrean render WinRT sibuk.");
            try
            {
                if (Thread.CurrentThread.GetApartmentState() == ApartmentState.MTA)
                    return RenderPdfStreamMta(factory, maxDim, badge);

                Bitmap bmp = null;
                Exception err = null;
                Thread th = new Thread(delegate()
                {
                    try { bmp = RenderPdfStreamMta(factory, maxDim, badge); }
                    catch (Exception ex) { err = ex; }
                });
                th.IsBackground = true;
                th.SetApartmentState(ApartmentState.MTA);
                th.Start();
                if (!th.Join(25000)) throw new TimeoutException("Render thumbnail PDF melebihi batas waktu.");
                if (err != null) throw new InvalidOperationException(err.Message, err);
                return bmp;
            }
            finally
            {
                _winRtSem.Release();
            }
        }

        private static IntPtr LoadPdfDocWithOptionalEmptyPassword(IPdfDocumentStatics statics, StreamFactory factory, out IStream outInCom, out IntPtr outInRas)
        {
            outInCom = null;
            outInRas = IntPtr.Zero;

            // Percobaan 1: LoadFromStreamAsync standar
            IStream stm1 = null;
            IntPtr ras1 = IntPtr.Zero;
            IntPtr op1 = IntPtr.Zero;
            try
            {
                stm1 = factory();
                Guid rasIid = Native.IID_IRandomAccessStream;
                int hr = Native.CreateRandomAccessStreamOverStream(stm1, 0, ref rasIid, out ras1);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);

                hr = statics.LoadFromStreamAsync(ras1, out op1);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                Native.WaitAsync(op1, 15000);
                IntPtr docPtr = Native.AsyncGetResultsPtr(op1);
                if (docPtr != IntPtr.Zero)
                {
                    outInCom = stm1; stm1 = null;
                    outInRas = ras1; ras1 = IntPtr.Zero;
                    return docPtr;
                }
            }
            catch
            {
                // Lanjut percobaan 2 (PDF ber-enkripsi izin tanpa kata sandi buka)
            }
            finally
            {
                Native.TryCloseAsync(op1);
                if (op1 != IntPtr.Zero) Marshal.Release(op1);
                if (ras1 != IntPtr.Zero) { Native.TryClose(ras1); Marshal.Release(ras1); }
                if (stm1 != null) Marshal.ReleaseComObject(stm1);
            }

            // Percobaan 2: LoadFromStreamWithPasswordAsync dengan kata sandi kosong ""
            IStream stm2 = null;
            IntPtr ras2 = IntPtr.Zero;
            IntPtr op2 = IntPtr.Zero;
            IntPtr hEmpty = IntPtr.Zero;
            try
            {
                stm2 = factory();
                Guid rasIid = Native.IID_IRandomAccessStream;
                int hr = Native.CreateRandomAccessStreamOverStream(stm2, 0, ref rasIid, out ras2);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);

                hEmpty = Native.HString(string.Empty);
                hr = statics.LoadFromStreamWithPasswordAsync(ras2, hEmpty, out op2);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                Native.WaitAsync(op2, 15000);
                IntPtr docPtr = Native.AsyncGetResultsPtr(op2);
                if (docPtr != IntPtr.Zero)
                {
                    outInCom = stm2; stm2 = null;
                    outInRas = ras2; ras2 = IntPtr.Zero;
                    return docPtr;
                }
                return IntPtr.Zero;
            }
            finally
            {
                if (hEmpty != IntPtr.Zero) Native.WindowsDeleteString(hEmpty);
                Native.TryCloseAsync(op2);
                if (op2 != IntPtr.Zero) Marshal.Release(op2);
                if (ras2 != IntPtr.Zero) { Native.TryClose(ras2); Marshal.Release(ras2); }
                if (stm2 != null) Marshal.ReleaseComObject(stm2);
            }
        }

        private static byte[] RenderPageToImageBytes(IPdfPage page, uint dstW, uint dstH, bool withOptions)
        {
            IntPtr outRas = IntPtr.Zero;
            IntPtr optPtr = IntPtr.Zero;
            IntPtr renderOp = IntPtr.Zero;
            IStream outComStream = null;
            try
            {
                IntPtr hRasClass = Native.HString("Windows.Storage.Streams.InMemoryRandomAccessStream");
                int hr;
                try
                {
                    hr = Native.RoActivateInstance(hRasClass, out outRas);
                    if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                }
                finally { Native.WindowsDeleteString(hRasClass); }

                if (withOptions)
                {
                    IntPtr hOptClass = Native.HString("Windows.Data.Pdf.PdfPageRenderOptions");
                    try
                    {
                        hr = Native.RoActivateInstance(hOptClass, out optPtr);
                        if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                    }
                    finally { Native.WindowsDeleteString(hOptClass); }

                    IPdfPageRenderOptions opts = (IPdfPageRenderOptions)Marshal.GetObjectForIUnknown(optPtr);
                    opts.put_DestinationWidth(dstW);
                    opts.put_DestinationHeight(dstH);
                    opts.put_BackgroundColor(0xFFFFFFFF); // putih penuh

                    hr = page.RenderWithOptionsToStreamAsync(outRas, optPtr, out renderOp);
                }
                else
                {
                    hr = page.RenderToStreamAsync(outRas, out renderOp);
                }

                if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                Native.WaitAsync(renderOp, 15000);

                Guid istreamIid = Native.IID_IStream;
                hr = Native.CreateStreamOverRandomAccessStream(outRas, ref istreamIid, out outComStream);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);

                return ReadAllIStream(outComStream);
            }
            finally
            {
                if (outComStream != null) Marshal.ReleaseComObject(outComStream);
                Native.TryCloseAsync(renderOp);
                if (renderOp != IntPtr.Zero) Marshal.Release(renderOp);
                if (optPtr != IntPtr.Zero) Marshal.Release(optPtr);
                if (outRas != IntPtr.Zero) { Native.TryClose(outRas); Marshal.Release(outRas); }
            }
        }

        private static Bitmap RenderPdfStreamMta(StreamFactory factory, int maxDim, Image badge)
        {
            int roHr = Native.RoInitialize(1);
            bool needRoUninit = (roHr == 0 || roHr == 1);

            IStream inComStream = null;
            IntPtr inRas = IntPtr.Zero;
            IntPtr factoryPtr = IntPtr.Zero;
            IntPtr docPtr = IntPtr.Zero;
            IntPtr pagePtr = IntPtr.Zero;

            try
            {
                IntPtr hDocClass = Native.HString("Windows.Data.Pdf.PdfDocument");
                int hr;
                try
                {
                    Guid staticsIid = Native.IID_IPdfDocumentStatics;
                    hr = Native.RoGetActivationFactory(hDocClass, ref staticsIid, out factoryPtr);
                    if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                }
                finally { Native.WindowsDeleteString(hDocClass); }

                IPdfDocumentStatics statics = (IPdfDocumentStatics)Marshal.GetObjectForIUnknown(factoryPtr);
                docPtr = LoadPdfDocWithOptionalEmptyPassword(statics, factory, out inComStream, out inRas);
                if (docPtr == IntPtr.Zero) return null;

                IPdfDocument doc = (IPdfDocument)Marshal.GetObjectForIUnknown(docPtr);
                uint pageCount = 0;
                doc.get_PageCount(out pageCount);
                if (pageCount == 0) return null;

                hr = doc.GetPage(0, out pagePtr);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                IPdfPage page = (IPdfPage)Marshal.GetObjectForIUnknown(pagePtr);

                WinRtSize sz;
                page.get_Size(out sz);
                if (float.IsNaN(sz.Width) || float.IsNaN(sz.Height) || float.IsInfinity(sz.Width) || float.IsInfinity(sz.Height) || sz.Width <= 0 || sz.Height <= 0)
                    return null;

                double scale = Math.Min((double)maxDim / sz.Width, (double)maxDim / sz.Height);
                uint dstW = (uint)Math.Max(1, Math.Round(sz.Width * scale));
                uint dstH = (uint)Math.Max(1, Math.Round(sz.Height * scale));

                byte[] imgBytes = null;
                try
                {
                    imgBytes = RenderPageToImageBytes(page, dstW, dstH, true);
                }
                catch
                {
                    // Beberapa halaman normal gagal saat memakai PdfPageRenderOptions -> coba render standar bila ukuran wajar (<= 2000 pt)
                    if (Math.Max(sz.Width, sz.Height) <= 2000f)
                        imgBytes = RenderPageToImageBytes(page, dstW, dstH, false);
                    else
                        throw;
                }

                if (imgBytes == null || imgBytes.Length < 32) return null;
                using (MemoryStream ms = new MemoryStream(imgBytes))
                using (Image rendered = Image.FromStream(ms))
                {
                    return ComposeThumbnail(rendered, (int)dstW, (int)dstH, badge);
                }
            }
            finally
            {
                if (pagePtr != IntPtr.Zero) { Native.TryClose(pagePtr); Marshal.Release(pagePtr); }
                if (docPtr != IntPtr.Zero) Marshal.Release(docPtr);
                if (factoryPtr != IntPtr.Zero) Marshal.Release(factoryPtr);
                if (inRas != IntPtr.Zero) { Native.TryClose(inRas); Marshal.Release(inRas); }
                if (inComStream != null) Marshal.ReleaseComObject(inComStream);
                if (needRoUninit) Native.RoUninitialize();
            }
        }

        private static void LogError(string stage, Exception ex)
        {
            try
            {
                string logPath = Path.Combine(Path.GetTempPath(), "jago-pdf-thumb.log");
                lock (_logLock)
                {
                    if (File.Exists(logPath))
                    {
                        FileInfo fi = new FileInfo(logPath);
                        if (fi.Length > 32768) File.WriteAllText(logPath, string.Empty);
                    }
                    string line = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " [" + stage + "] " + (ex != null ? ex.Message : "unknown") + Environment.NewLine;
                    File.AppendAllText(logPath, line);
                }
            }
            catch { }
        }
    }
}
