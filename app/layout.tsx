import "@fontsource-variable/inter";
import "../styles/tokens.css";
import "katex/dist/katex.min.css";
import "./globals.css";
export const metadata = { title: "JEE Practice" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="mx-auto max-w-4xl p-4 sm:p-6">{children}</body>
    </html>
  );
}
