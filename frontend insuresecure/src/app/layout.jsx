import "./globals.css";

export const metadata = {
  title: "InsureSave — Earn now. Protect later.",
  description:
    "Embedded gadget-insurance cashback wallet platform. Earn cashback from everyday transactions and protect your gadgets when ready.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
