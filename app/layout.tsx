import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { LanguageProvider } from "@/components/providers/LanguageProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { SeasonalProvider } from "@/components/providers/SeasonalProvider";
import { Shell } from "@/components/shell/Shell";
import { SeasonalLayer } from "@/components/seasonal/SeasonalLayer";
import { SmoothScroll } from "@/components/ui/SmoothScroll";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

// One variable family for the whole site. The width axis does the work a second typeface would:
// wide and heavy for headings, normal for reading.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  title: "Kiya, full-stack engineer and AI builder in Yogyakarta",
  description:
    "Antonius Kiya Ananda Derron is a full-stack engineer and Informatics student at UKDW, Yogyakarta. See Genesis Town, Lazy Builder and JustPush, with case studies and code.",
  // app/icon.png, a small copy of the portrait
  icons: { icon: "/icon.png", apple: "/icon.png" },
};

const themeScript = `
(function() {
  document.documentElement.classList.add('js');
  try {
    var stored = localStorage.getItem('kiya.dev:theme');
    var theme = stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
    var isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var active = isDark ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', active);
    document.documentElement.classList.add(active);
  } catch (e) {}
  try {
    // Holiday mode is a choice in Settings, so the first visit always shows the flight itself.
    if (localStorage.getItem('kiya.dev:season') === 'on') {
      document.documentElement.setAttribute('data-season', 'christmas');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const portraitSrc = fs.existsSync(
    path.join(process.cwd(), "public", "me.webp"),
  )
    ? "/me.webp"
    : null;

  // Font variables go on <html>: the theme's --font-* tokens resolve there, so on <body> they came out empty.
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head>
        <script
          id="theme-script"
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <LanguageProvider>
            <SeasonalProvider>
              <Shell portraitSrc={portraitSrc}>
                {children}
              </Shell>
              <SeasonalLayer />
              <SmoothScroll />
            </SeasonalProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

