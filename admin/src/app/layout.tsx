import type { Metadata } from "next";
import { Suspense } from "react";
import OwnerVercelToolbar from "@/components/owner-vercel-toolbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Truck Stop Admin",
  description: "Truck Stop AI Business OS — owner control panel"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<Suspense fallback={null}><OwnerVercelToolbar /></Suspense></body></html>;
}