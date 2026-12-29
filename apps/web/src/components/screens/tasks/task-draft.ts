import { me } from '@/mock/people';
import type { MockTask } from '@/mock/tasks';

export type TaskDraft = Omit<MockTask, 'id' | 'done'>;

export const emptyTask: TaskDraft = {
  title: '',
  note: '',
  dueIn: null,
  time: null,
  priority: 'none',
  type: null,
  ownerId: me.id,
  projectId: null,
};
