import { useQueryClient } from '@tanstack/react-query';
import { jwtDecode } from 'jwt-decode';
import { type ReactNode } from 'react';

import {
  refreshAccessTokenQueryKey,
  useRefreshAccessToken
} from '../../hooks/use-refresh.tsx';
import { AuthContext } from './auth-context.tsx';

type AuthProviderProps = {
  children: ReactNode;
};

const fourMinutesInMS = 240 * 1000;

const isTokenAuthenticated = (accessToken?: string | null) => {
  if (!accessToken) return false;

  const { exp } = jwtDecode(accessToken);
  return !!exp && Date.now() <= exp * 1000;
};

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const queryClient = useQueryClient();

  const setLoginToken = (token: string) =>
    queryClient.setQueryData([refreshAccessTokenQueryKey], token);

  const logout = () =>
    queryClient.setQueryData([refreshAccessTokenQueryKey], null);

  const { data: accessToken } = useRefreshAccessToken({
    retry: 0,
    refetchOnWindowFocus: (query) =>
      !isTokenAuthenticated(accessToken) &&
      query.state.data !== null &&
      !query.state.error
        ? 'always'
        : false,
    refetchOnReconnect: (query) =>
      !isTokenAuthenticated(accessToken) &&
      query.state.data !== null &&
      !query.state.error
        ? 'always'
        : false,
    refetchInterval: (query) => {
      const shouldRefresh =
        isTokenAuthenticated(query.state.data) ||
        (query.state.data !== null && !query.state.error);

      return shouldRefresh ? fourMinutesInMS : false;
    }
  });

  const isAuthenticated = () => isTokenAuthenticated(accessToken);

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        isAuthenticated,
        setLoginToken,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
