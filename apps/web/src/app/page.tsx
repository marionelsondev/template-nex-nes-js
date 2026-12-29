import { redirect } from 'next/navigation';
import { appHome } from '@/lib/access';

export default function RootPage() {
  redirect(appHome);
}
