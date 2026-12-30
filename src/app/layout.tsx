import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import "./globals.css";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { isAdmin } from "@/lib/is-admin";
import AdminBar from "@/components/AdminBar";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Brontolobike — Campionato Sociale",
  description: "Campionato Sociale Brontolobike Cycling Club",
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
    <html lang="it" className={`${bricolage.variable} ${dmSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-bg font-sans text-text selection:bg-primary selection:text-on-primary">
        {/* Accento discreto ispirato alla maglia Brontolobike 2027 */}
        <div aria-hidden="true" className="w-full h-[3px] shrink-0 grid grid-cols-3">
          <span style={{ backgroundColor: "var(--jersey-green)" }} />
          <span style={{ backgroundColor: "var(--jersey-lime)" }} />
          <span style={{ backgroundColor: "var(--jersey-orange)" }} />
        </div>
        {children}
        {admin && <AdminBar />}
      </body>
    </html>
  );
}
