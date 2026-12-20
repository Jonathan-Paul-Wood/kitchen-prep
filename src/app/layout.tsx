import "../style.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Kitchen Prep", icons: { icon: "/hat.svg" } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
