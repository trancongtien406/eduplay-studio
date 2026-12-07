import { Providers } from '@/lib/i18n';
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EduPlay Studio',
  description: 'Nền tảng web để giáo viên tạo và tổ chức trò chơi học tập.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <a className="skip" href="#content">
          Bỏ qua tới nội dung
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
