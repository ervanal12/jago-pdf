// Jago PDF - Windows Explorer PDF Thumbnail Provider (halaman 1 + logo kecil Jago PDF di kanan bawah).
// Menggunakan Windows.Data.Pdf bawaan Windows 10/11 (tanpa dependency eksternal, kompatibel C# 5 / .NET 4.x).
using System;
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

    internal static class Native
    {
        public static readonly Guid IID_IRandomAccessStream = new Guid("905A0FE1-BC53-11DF-8C49-001E4FC686DA");
        public static readonly Guid IID_IStream = new Guid("0000000C-0000-0000-C000-000000000046");
        public static readonly Guid IID_IPdfDocumentStatics = new Guid("433A0B5F-C007-4788-90F2-08143D922599");
        public static readonly Guid IID_IAsyncInfo = new Guid("00000036-0000-0000-C000-000000000046");

        [UnmanagedFunctionPointer(CallingConvention.StdCall)]
        public delegate int GetResultsPtrDelegate(IntPtr self, out IntPtr result);

        [DllImport("combase.dll", PreserveSig = true)]
        public static extern int RoInitialize(int initType);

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

        [DllImport("ole32.dll", PreserveSig = true)]
        public static extern int CreateStreamOnHGlobal(IntPtr hGlobal, bool fDeleteOnRelease, out IStream ppstm);

        public static IntPtr HString(string s)
        {
            IntPtr h;
            int hr = WindowsCreateString(s, (uint)s.Length, out h);
            if (hr < 0) Marshal.ThrowExceptionForHR(hr);
            return h;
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
        private byte[] _pdfBytes;

        public int Initialize(IStream pstream, uint grfMode)
        {
            if (pstream == null) return unchecked((int)0x80070057);
            try
            {
                _pdfBytes = ReadAllIStream(pstream);
                return 0;
            }
            catch
            {
                return unchecked((int)0x80004005);
            }
        }

        public int Initialize(string pszFilePath, uint grfMode)
        {
            if (string.IsNullOrEmpty(pszFilePath) || !File.Exists(pszFilePath)) return unchecked((int)0x80070002);
            try
            {
                _pdfBytes = File.ReadAllBytes(pszFilePath);
                return 0;
            }
            catch
            {
                return unchecked((int)0x80004005);
            }
        }

        public int GetThumbnail(uint cx, out IntPtr phbmp, out WTS_ALPHATYPE pdwAlpha)
        {
            phbmp = IntPtr.Zero;
            pdwAlpha = WTS_ALPHATYPE.WTSAT_ARGB;
            if (_pdfBytes == null || _pdfBytes.Length < 8) return unchecked((int)0x80004005);
            try
            {
                int maxDim = (int)Math.Max(32, Math.Min(1024, cx));
                using (Image badge = LoadEmbeddedBadge())
                using (Bitmap bmp = RenderPdfBytes(_pdfBytes, maxDim, badge))
                {
                    if (bmp == null) return unchecked((int)0x80004005);
                    phbmp = bmp.GetHbitmap(Color.FromArgb(0));
                    pdwAlpha = WTS_ALPHATYPE.WTSAT_ARGB;
                    return 0;
                }
            }
            catch
            {
                return unchecked((int)0x80004005);
            }
        }

        // Fungsi pembantu untuk pengujian langsung dari PowerShell / Node
        public static void RenderFileToPng(string pdfPath, string outPngPath, int maxDim, string badgePath)
        {
            byte[] data = File.ReadAllBytes(pdfPath);
            Image badge = null;
            try
            {
                if (!string.IsNullOrEmpty(badgePath) && File.Exists(badgePath)) badge = Image.FromFile(badgePath);
                else badge = LoadEmbeddedBadge();
                using (Bitmap bmp = RenderPdfBytes(data, maxDim, badge))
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

        private static readonly object _badgeLock = new object();
        private static byte[] _badgeBytes;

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
            stream.Seek(0, 0, IntPtr.Zero);
            using (MemoryStream ms = new MemoryStream())
            {
                byte[] buf = new byte[65536];
                IntPtr readPtr = Marshal.AllocCoTaskMem(4);
                try
                {
                    while (true)
                    {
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

        private static IStream BytesToIStream(byte[] data)
        {
            IntPtr hMem = Marshal.AllocHGlobal(data.Length);
            Marshal.Copy(data, 0, hMem, data.Length);
            IStream stm;
            int hr = Native.CreateStreamOnHGlobal(hMem, true, out stm);
            if (hr < 0)
            {
                Marshal.FreeHGlobal(hMem);
                Marshal.ThrowExceptionForHR(hr);
            }
            return stm;
        }

        private static Bitmap RenderPdfBytes(byte[] pdfBytes, int maxDim, Image badge)
        {
            if (Thread.CurrentThread.GetApartmentState() == ApartmentState.MTA)
                return RenderPdfBytesMta(pdfBytes, maxDim, badge);
            Bitmap bmp = null;
            Exception err = null;
            Thread th = new Thread(delegate()
            {
                try { bmp = RenderPdfBytesMta(pdfBytes, maxDim, badge); }
                catch (Exception ex) { err = ex; }
            });
            th.IsBackground = true;
            th.SetApartmentState(ApartmentState.MTA);
            th.Start();
            if (!th.Join(12000)) throw new TimeoutException("Render thumbnail PDF melebihi batas waktu.");
            if (err != null) throw new InvalidOperationException(err.Message, err);
            return bmp;
        }

        private static Bitmap RenderPdfBytesMta(byte[] pdfBytes, int maxDim, Image badge)
        {
            Native.RoInitialize(1);

            IStream inComStream = null;
            IntPtr inRas = IntPtr.Zero;
            IntPtr factoryPtr = IntPtr.Zero;
            IntPtr loadOp = IntPtr.Zero;
            IntPtr docPtr = IntPtr.Zero;
            IntPtr pagePtr = IntPtr.Zero;
            IntPtr outRas = IntPtr.Zero;
            IntPtr optPtr = IntPtr.Zero;
            IntPtr renderOp = IntPtr.Zero;
            IStream outComStream = null;

            try
            {
                inComStream = BytesToIStream(pdfBytes);
                Guid rasIid = Native.IID_IRandomAccessStream;
                int hr = Native.CreateRandomAccessStreamOverStream(inComStream, 0, ref rasIid, out inRas);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);

                IntPtr hDocClass = Native.HString("Windows.Data.Pdf.PdfDocument");
                try
                {
                    Guid staticsIid = Native.IID_IPdfDocumentStatics;
                    hr = Native.RoGetActivationFactory(hDocClass, ref staticsIid, out factoryPtr);
                    if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                }
                finally { Native.WindowsDeleteString(hDocClass); }

                IPdfDocumentStatics statics = (IPdfDocumentStatics)Marshal.GetObjectForIUnknown(factoryPtr);
                hr = statics.LoadFromStreamAsync(inRas, out loadOp);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);

                Native.WaitAsync(loadOp, 8000);
                docPtr = Native.AsyncGetResultsPtr(loadOp);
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
                if (sz.Width <= 0 || sz.Height <= 0) return null;

                double scale = Math.Min((double)maxDim / sz.Width, (double)maxDim / sz.Height);
                uint dstW = (uint)Math.Max(1, Math.Round(sz.Width * scale));
                uint dstH = (uint)Math.Max(1, Math.Round(sz.Height * scale));

                IntPtr hRasClass = Native.HString("Windows.Storage.Streams.InMemoryRandomAccessStream");
                try
                {
                    hr = Native.RoActivateInstance(hRasClass, out outRas);
                    if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                }
                finally { Native.WindowsDeleteString(hRasClass); }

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
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);
                Native.WaitAsync(renderOp, 8000);

                Guid istreamIid = Native.IID_IStream;
                hr = Native.CreateStreamOverRandomAccessStream(outRas, ref istreamIid, out outComStream);
                if (hr < 0) Marshal.ThrowExceptionForHR(hr);

                byte[] imgBytes = ReadAllIStream(outComStream);
                using (MemoryStream ms = new MemoryStream(imgBytes))
                using (Image rendered = Image.FromStream(ms))
                {
                    Bitmap result = new Bitmap((int)dstW, (int)dstH, PixelFormat.Format32bppArgb);
                    using (Graphics g = Graphics.FromImage(result))
                    {
                        g.SmoothingMode = SmoothingMode.HighQuality;
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.Clear(Color.White);
                        g.DrawImage(rendered, 0, 0, dstW, dstH);

                        // Bingkai tipis halaman agar rapi di mode gelap maupun terang Windows Explorer
                        using (Pen border = new Pen(Color.FromArgb(60, 0, 0, 0), 1f))
                        {
                            g.DrawRectangle(border, 0, 0, dstW - 1, dstH - 1);
                        }

                        // Logo kecil Jago PDF di sudut kanan bawah (ikon sudah bersudut membulat)
                        if (badge != null)
                        {
                            int bSize = Math.Max(18, Math.Min(60, (int)Math.Round(Math.Min(dstW, dstH) * 0.27)));
                            int pad = Math.Max(4, bSize / 8);
                            int bx = (int)dstW - bSize - pad;
                            int by = (int)dstH - bSize - pad;
                            g.DrawImage(badge, bx, by, bSize, bSize);
                        }
                    }
                    return result;
                }
            }
            finally
            {
                if (outComStream != null) Marshal.ReleaseComObject(outComStream);
                if (renderOp != IntPtr.Zero) Marshal.Release(renderOp);
                if (optPtr != IntPtr.Zero) Marshal.Release(optPtr);
                if (outRas != IntPtr.Zero) Marshal.Release(outRas);
                if (pagePtr != IntPtr.Zero) Marshal.Release(pagePtr);
                if (docPtr != IntPtr.Zero) Marshal.Release(docPtr);
                if (loadOp != IntPtr.Zero) Marshal.Release(loadOp);
                if (factoryPtr != IntPtr.Zero) Marshal.Release(factoryPtr);
                if (inRas != IntPtr.Zero) Marshal.Release(inRas);
                if (inComStream != null) Marshal.ReleaseComObject(inComStream);
            }
        }
    }
}
