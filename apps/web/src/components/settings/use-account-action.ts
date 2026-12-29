import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/layout/toast-provider';
import { useConfirmedMutation } from '@/components/settings/reauthentication';
import { accountKey } from '@/lib/account-api';
import { errorText } from '@/lib/api-client';

/**
 * Something done to one's own account with a button: a short notice says how it went, and everything
 * about the account is read again, because one change may end sessions and always leaves an event.
 */
export function useAccountAction<T, V = void>(action: (variables: V) => Promise<T>, done?: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useConfirmedMutation<T, V>({
    mutationFn: action,
    // Some of the answers are secrets: they go away with the screen that shows them.
    gcTime: 0,
    onSuccess: () => {
      if (done) toast({ message: done });
      void queryClient.invalidateQueries({ queryKey: accountKey });
    },
    onError: (error) => toast({ message: errorText(error), problem: true }),
  });
}
