import "./globals.css";
export const metadata = {
  title: "FitFlow — Fitness journal",
  description:
    "Log workouts, meals, water and weight with the same FitFlow account you use on your phone.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
