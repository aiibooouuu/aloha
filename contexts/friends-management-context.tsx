import React, { createContext, useContext } from 'react';
import {
  useFriendsManagement,
  type FriendsManagement,
} from '@/components/city/hooks/useFriendsManagement';

type FriendsManagementContextValue = FriendsManagement;

const FriendsManagementContext = createContext<FriendsManagementContextValue | null>(null);

export function FriendsManagementProvider({ children }: React.PropsWithChildren) {
  const management = useFriendsManagement();

  return (
    <FriendsManagementContext.Provider value={management}>
      {children}
    </FriendsManagementContext.Provider>
  );
}

export function useFriendsManagementContext(): FriendsManagementContextValue {
  const value = useContext(FriendsManagementContext);

  if (!value) {
    throw new Error(
      'useFriendsManagementContext must be used inside FriendsManagementProvider',
    );
  }

  return value;
}
