import { existsSync } from 'node:fs';
import path from 'node:path';
import { brand } from '@app/shared/web';
import { lightPalette, palette } from '@app/ui-tokens';
import type { Metadata, Viewport } from 'next';
import { Inter, Space_Mono } from 'next/font/google';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { Providers } from '@/components/providers';
import { sidebarScript } from '@/lib/sidebar';
import { themeScript } from '@/lib/theme';
import { cn } from '@/lib/utils';
import './globals.css';

// FT Polar is served from this origin. Without the files, the browser uses the local installation or
// the reserve family without searching for third party resources.
const polarWeights = { Regular: 400, Medium: 600, Bold: 700 };
const polarFaces = Object.entries(polarWeights)
  .filter(([name]) =>
    existsSync(path.join(process.cwd(), 'public/fonts/ft-polar', `FTPolar-${name}.woff2`)),
  )
  .map(
    ([name, weight]) => `@font-face {
    font-family: 'FT Polar';
    src: url('/fonts/ft-polar/FTPolar-${name}.woff2') format('woff2');
    font-weight: ${weight};
    font-display: swap;
    ascent-override: 90%;
  }`,
  )
  .join('\n');

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
  preload: false,
});

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.description,
  icons: { icon: { url: '/brand/favicon.svg', type: 'image/svg+xml', sizes: 'any' } },
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

/** The page goes under the bars of the device, and the keyboard shrinks it where that is possible. */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: lightPalette.surfaceCanvas },
    { media: '(prefers-color-scheme: dark)', color: palette.surfaceCanvas },
  ],
};

/** Reading the headers also keeps every page out of the build: one made there has no nonce. */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  // The two weights of the first screen, asked together with the styles.
  if (polarFaces)
    for (const name of ['Regular', 'Medium'])
      preload(`/fonts/ft-polar/FTPolar-${name}.woff2`, {
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      });
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={cn('font-sans', inter.variable, spaceMono.variable)}
    >
      <head>
        {/* The browser hides the nonce from the page, so React would see a difference. */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: `${themeScript}\n${sidebarScript}` }}
        />
      </head>
      <body>
        {polarFaces ? (
          <style href="ft-polar" precedence="fonts">
            {polarFaces}
          </style>
        ) : null}
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
