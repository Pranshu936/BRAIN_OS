export default function SpotlightLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" style={{ background: "transparent" }}>
      <body
        className="m-0 p-0 overflow-hidden bg-transparent"
        style={{ background: "transparent" }}
      >
        {children}
      </body>
    </html>
  );
}