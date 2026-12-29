import { todayHere } from '@/components/screens/days';
import { InsightsScreen } from '@/components/screens/insights/insights-screen';

export default function InsightsPage() {
  return <InsightsScreen today={todayHere()} />;
}
