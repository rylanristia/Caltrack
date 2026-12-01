import './globals.css';
import { Nav, Toast } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { UserProvider } from '@/components/UserContext';
import ProfileGate from '@/components/ProfileGate';

export const metadata = {
  title: 'CalTrack — Body Transformation',
  description: 'Exercise plan & calorie tracker',
};

export default async function RootLayout({ children }) {
  const user = await currentUser();
  return (
    // suppressHydrationWarning: browser extensions (Grammarly, ColorZilla, dark-mode,
    // translators…) add attributes to <html>/<body> before React hydrates. This only
    // ignores attribute differences on these two tags, not inside the app.
    <html lang="id" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <UserProvider user={user}>
          <Nav user={user} />
          <main><ProfileGate>{children}</ProfileGate></main>
          <Toast />
        </UserProvider>
      </body>
    </html>
  );
}
