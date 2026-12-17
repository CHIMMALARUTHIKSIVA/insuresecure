import PwaRegistrar from "@/components/PwaRegistrar";
import "./globals.css";

export const metadata = {
  title: "InsureSave — Earn now. Protect later.",
  description:
    "Embedded gadget-insurance cashback wallet platform. Earn ₹20 Insurance Coupons per ₹100 Paytm payment and protect your gadgets.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "InsureSave",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#00baf2",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
