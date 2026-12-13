import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/auth/auth-provider";
import { DashboardShell } from "@/components/layout/dashboard-shell";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TERNAK AKUN · AAR Group Content Automation",
  description: "Internal multi-account TikTok content automation platform for AAR Group.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={inter.className}>
        <AuthProvider>
          <DashboardShell>{children}</DashboardShell>
        </AuthProvider>
      </body>
    </html>
  );
}
