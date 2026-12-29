import "./globals.css";
export const metadata = { title: "JEE Practice" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="mx-auto max-w-4xl p-6">{children}</body>
    </html>
  );
}
