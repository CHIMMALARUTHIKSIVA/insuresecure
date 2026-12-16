import PwaRegistrar from "@/components/PwaRegistrar";
import "./globals.css";

export const metadata = {
  title: "InsureSave — Earn now. Protect later.",
  description:
    "Embedded gadget-insurance cashback wallet platform. Earn cashback from everyday transactions and protect your gadgets when ready.",
  manifest: "/manifest.webmanifest",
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
  themeColor: "#0f766e",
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
