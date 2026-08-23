import type { Metadata } from "next";
import { Geist_Mono, Poppins } from "next/font/google";
import "./globals.css";

import { ThemeProvider } from "@/components/shared/theme-provider";
import { ThemeScript } from "@/components/shared/theme-script";
import { AuthProviders } from "@/components/auth/auth-providers";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Your AI CTO — ship real products without writing code",
    template: "%s · Your AI CTO",
  },
  description:
    "The build manual for non-technical founders. Pick a tier, brief your AI CTO, and ship production-grade software — auth, payments, database, deploys — in days, not months.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${poppins.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/*
          Rendered on the server, and first, so the stored theme is on <html> before the
          browser paints anything. This is what a client component cannot do — React 19
          warns that a <script> rendered on the client never executes, and it is right.
        */}
        <ThemeScript />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <AuthProviders>{children}</AuthProviders>
        </ThemeProvider>
      </body>
    </html>
  );
}
