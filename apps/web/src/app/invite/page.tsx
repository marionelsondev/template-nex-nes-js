import type { Metadata } from 'next';
import { InvitationScreen } from '@/components/auth/invitation-screen';

export const metadata: Metadata = { title: 'Convite' };

export default function InvitePage() {
  return <InvitationScreen />;
}
