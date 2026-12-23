import './globals.css';

export const metadata = { title: 'Family Document Vault' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
