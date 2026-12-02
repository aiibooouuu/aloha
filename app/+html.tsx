import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function RootHtml({
  children,
}: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />

        <meta
          name="theme-color"
          content="#0F0A14"
        />

        <meta
          name="description"
          content="Aloha — your private space for routines, planning, and your circle."
        />

        <title>Aloha</title>

        <ScrollViewStyleReset />
      </head>

      <body
        style={{
          margin: 0,
          padding: 0,
          backgroundColor: '#0F0A14',
        }}
      >
        {children}
      </body>
    </html>
  );
}