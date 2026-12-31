import { useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppContext } from 'src/context/main';
import type { ChatAccess } from 'src/requests';
import { useOpenChat } from './useOpenChat';

/** What the blockchain says about this account's right to the chat, asked anew whenever a screen shows it. */
export const useChatAccess = () => {
  const { clientDetails, network } = useContext(AppContext);
  const queryClient = useQueryClient();
  const { checkAccess, ...rest } = useOpenChat();
  const queryKey = ['chat-access', network, clientDetails?.client_address];
  const query = useQuery({
    queryKey,
    queryFn: () => checkAccess(),
    enabled: Boolean(clientDetails?.client_address),
    retry: 1,
    // someone who has just paid or delegated comes back to see the result
    refetchOnMount: 'always',
  });
  const setAccess = (access: ChatAccess) => queryClient.setQueryData(queryKey, access);

  return { ...query, setAccess, checkAccess, ...rest };
};
