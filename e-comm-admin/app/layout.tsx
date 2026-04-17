import type { Metadata } from "next";
import { Playfair_Display, Poppins } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import AdminShell from "@/components/AdminShell";
import DialogHost from "@/components/Dialog";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Drape Admin",
  description: "Drape admin panel — manage products, orders, and customers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${playfair.variable} ${poppins.variable}`}>
      <body className="antialiased">
        <AuthProvider>
          <AdminShell>{children}</AdminShell>
          <DialogHost />
          <Toaster position="top-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
