import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SPK Magang SI | UIN Raden Fatah Palembang",
  description: "Sistem Pendukung Keputusan Rekomendasi Tempat Magang berdasarkan Peminatan.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
