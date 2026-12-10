import './globals.css';

export const metadata = {
  title: 'SkylinePOS — Retail Register #01',
  description: 'Full-stack Point of Sale & Retail Operations Suite',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased bg-[#f4f8fc] text-slate-900">
        {children}
      </body>
    </html>
  );
}
