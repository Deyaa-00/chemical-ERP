import "./globals.css";

export const metadata = {
  title: "نظام إدارة الخلطات الكيميائية والسلامة",
  description: "Chemical Formula & Safety ERP",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
