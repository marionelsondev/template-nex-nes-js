import { todayHere } from '@/components/screens/days';
import { HomeScreen } from '@/components/screens/home/home-screen';

export default function HomePage() {
  return <HomeScreen today={todayHere()} />;
}
