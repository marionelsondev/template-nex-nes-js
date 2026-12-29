import { todayHere } from '@/components/screens/days';
import { InboxScreen } from '@/components/screens/inbox/inbox-screen';

export default function InboxPage() {
  return <InboxScreen today={todayHere()} />;
}
