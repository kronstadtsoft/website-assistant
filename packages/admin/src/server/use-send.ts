import {
  type UseMutationOptions,
  type UseMutationResult,
  useMutation,
} from '@tanstack/react-query';
import { useRef } from 'react';

/** Something that a page sends, and what it needs to know about it. */
export type Sending<Result, Sent = void> = Pick<
  UseMutationResult<Result, Error, Sent>,
  'mutate' | 'isPending' | 'error' | 'data' | 'submittedAt' | 'variables'
>;

/**
 * Sends something to the server, one at a time. All changes go through this one, and not through `useMutation`: there,
 * whoever presses twice before the page is drawn again sends twice, and the second answer takes the place of the first.
 *
 * Give `mutate` what the person saw when they decided. The options are those of the newest drawing of the page, and by
 * then a colleague may have changed what is on it.
 */
export function useSend<Result, Sent = void>(
  options: Omit<UseMutationOptions<Result, Error, Sent>, 'onSettled'>,
): Sending<Result, Sent> {
  const isOnItsWay = useRef(false);
  const { mutate, isPending, error, data, submittedAt, variables } = useMutation({
    ...options,
    onSettled: () => {
      isOnItsWay.current = false;
    },
  });
  return {
    isPending,
    error,
    data,
    submittedAt,
    variables,
    mutate(...sent) {
      if (!isOnItsWay.current) {
        isOnItsWay.current = true;
        mutate(...sent);
      }
    },
  };
}
