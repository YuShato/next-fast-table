import React from "react";
import { Providers } from "./providers";
import RootLayout from "../../package/src/RootLayout";
import { Toaster } from "sonner";

import { Metadata } from "next";
import ChunkErrorBoundary from "./components/ChunkErrorBoundary";

export const metadata: Metadata = {
  title: "Служилые люди 16-18 века",
  description: "База служилых людей 16-18 века. Служилые люди. РГАДА, ф.210. Разрядный приказ. Поместный приказ.",
  keywords: ["Служилые люди 16-18 века", "Служилые люди", "РГАДА", "ф.210", "Разрядный приказ", "Поместный приказ", "Дворянство", " ф. 1209", "Александр Шатохин"],
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/favicon.ico",
  }
};



export default function Layout({ children }) {
  try {
    return (
      <html lang="ru" suppressHydrationWarning className="scroll-smooth">

        <body className="relative">
          <ChunkErrorBoundary>
            <Providers>

              <RootLayout>
                {children}
              </RootLayout>
              <Toaster position="top-right" richColors closeButton />
            </Providers>
          </ChunkErrorBoundary>
        </body>
      </html >
    );
  } catch (error) {
    console.error(error);
    return <div>Ошибка</div>;
  }

}
