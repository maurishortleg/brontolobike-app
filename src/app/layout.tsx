import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { isAdmin } from "@/lib/is-admin";
import AdminBar from "@/components/AdminBar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BrontoloBike — Campionato Sociale",
  description: "Campionato Sociale Ciclistico BrontoloBike",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const admin = isAdmin(user);

  return (
    <html lang="it" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bb-bg font-sans text-[#141512] selection:bg-[#4E5D3E] selection:text-[#FAF9F6]">
        {children}
        {admin && <AdminBar />}
      </body>
    </html>
  );
}
