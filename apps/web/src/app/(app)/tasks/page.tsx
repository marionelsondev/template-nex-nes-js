import { todayHere } from '@/components/screens/days';
import { TasksScreen } from '@/components/screens/tasks/tasks-screen';

export default function TasksPage() {
  return <TasksScreen today={todayHere()} />;
}
