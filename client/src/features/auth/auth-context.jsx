import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiClient, setUnauthorizedHandler, USE_MOCKS } from '../../api/client';
import { useMockStore } from '../../mocks/mock-data';

const AUTH_ME_QUERY_KEY = ['auth', 'me'];
const PUBLIC_AUTH_PATHS = new Set(['/', '/login', '/register']);

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const mockStore = useMockStore();

  useEffect(() => {
    if (USE_MOCKS) {
      return undefined;
    }

    return setUnauthorizedHandler(({ redirect }) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth',
      });
      if (redirect && !PUBLIC_AUTH_PATHS.has(location.pathname)) {
        navigate('/login', { replace: true });
      }
    });
  }, [queryClient, navigate, location.pathname]);

  const meQuery = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    enabled: !USE_MOCKS,
    retry: false,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      try {
        const res = await apiClient.get('/auth/me', { skipAuthRedirect: true });
        return res.data?.data?.user ?? null;
      } catch (err) {
        // 401 on initial session hydration simply means the visitor is logged out
        if (err?.status === 401) {
          return null;
        }
        throw err;
      }
    },
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials) => {
      const res = await apiClient.post('/auth/login', credentials, { skipAuthRedirect: true });
      return res.data?.data?.user;
    },
    onSuccess: (nextUser) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, nextUser ?? null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth',
      });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await apiClient.post('/auth/register', payload, { skipAuthRedirect: true });
      return res.data?.data?.user;
    },
    onSuccess: (nextUser) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, nextUser ?? null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth',
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post('/auth/logout', {}, { skipAuthRedirect: true });
    },
    onSettled: () => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth',
      });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async ({ currentPassword, newPassword }) => {
      const res = await apiClient.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      return res.data?.data;
    },
  });

  const clearAuthSession = useCallback(() => {
    queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== 'auth',
    });
    changePasswordMutation.reset();
  }, [queryClient, changePasswordMutation]);

  const login = useCallback(
    async (values) => {
      if (USE_MOCKS) {
        await new Promise((r) => setTimeout(r, 200));
        return mockStore.user;
      }
      return loginMutation.mutateAsync(values);
    },
    [loginMutation, mockStore.user]
  );

  const register = useCallback(
    async (values) => {
      if (USE_MOCKS) {
        await new Promise((r) => setTimeout(r, 200));
        return mockStore.user;
      }
      return registerMutation.mutateAsync(values);
    },
    [registerMutation, mockStore.user]
  );

  const logout = useCallback(async () => {
    if (USE_MOCKS) {
      navigate('/login', { replace: true });
      return;
    }
    try {
      await logoutMutation.mutateAsync();
    } catch {
      // Cache is cleared in onSettled even if the server call fails
    }
    navigate('/login', { replace: true });
  }, [logoutMutation, navigate]);

  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      if (USE_MOCKS) {
        await new Promise((r) => setTimeout(r, 150));
        return { message: 'Password changed. Please log in again.' };
      }
      return changePasswordMutation.mutateAsync({ currentPassword, newPassword });
    },
    [changePasswordMutation]
  );

  const user = useMemo(
    () =>
      USE_MOCKS
        ? { ...mockStore.user, workspace: mockStore.workspace }
        : (meQuery.data ?? null),
    [mockStore.user, mockStore.workspace, meQuery.data]
  );

  const value = useMemo(
    () => ({
      user,
      isMockMode: USE_MOCKS,
      isLoading: USE_MOCKS ? false : meQuery.isLoading || (meQuery.isError && meQuery.isFetching),
      isError: USE_MOCKS ? false : meQuery.isError && !meQuery.isFetching,
      error: USE_MOCKS ? null : meQuery.error,
      refetchUser: meQuery.refetch,
      login,
      register,
      logout,
      changePassword,
      clearAuthSession,
      resetChangePasswordState: changePasswordMutation.reset,
      isLoggingIn: loginMutation.isPending,
      isRegistering: registerMutation.isPending,
      isLoggingOut: logoutMutation.isPending,
      isChangingPassword: changePasswordMutation.isPending,
    }),
    [
      user,
      meQuery.isLoading,
      meQuery.isFetching,
      meQuery.isError,
      meQuery.error,
      meQuery.refetch,
      login,
      register,
      logout,
      changePassword,
      clearAuthSession,
      changePasswordMutation.reset,
      loginMutation.isPending,
      registerMutation.isPending,
      logoutMutation.isPending,
      changePasswordMutation.isPending,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
