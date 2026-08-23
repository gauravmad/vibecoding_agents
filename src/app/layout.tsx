import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Geist_Mono, Poppins } from "next/font/google";
import "./globals.css";

import { logApiEnvironment } from "@/lib/api-base";
import { DEFAULT_THEME, isTheme, THEME_COOKIE } from "@/lib/theme";
import { ThemeProvider } from "@/components/shared/theme-provider";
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

/**
 * Once, at module load, before any request is served.
 *
 * A deployment missing API_BASE_URL used to look identical to a deployment whose backend was
 * down: every call returned "could not reach the server". This says which it is in the first
 * line of the log, rather than after somebody has restarted a healthy API.
 */
logApiEnvironment();

export default async function RootLayout({ children }: LayoutProps<"/">) {
  /**
   * The theme comes from the request, so the class is in the HTML the server sends.
   *
   * This replaces a pre-paint `<script>`. React 19 warns that a script rendered by a
   * component never executes on the client, and the warning is right — but the script was
   * the only way to apply a theme held in localStorage before first paint. Moving the
   * preference to a cookie removes the need for one: there is no longer any script in the
   * tree to warn about, on any route.
   *
   * It costs static rendering of this layout, and therefore of the landing page. That was
   * the deliberate trade.
   */
  const stored = (await cookies()).get(THEME_COOKIE)?.value;
  const theme = isTheme(stored) ? stored : DEFAULT_THEME;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${poppins.variable} ${geistMono.variable} ${theme} h-full antialiased`}
      style={{ colorScheme: theme }}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider initialTheme={theme}>
          <AuthProviders>{children}</AuthProviders>
        </ThemeProvider>
      </body>
    </html>
  );
}
