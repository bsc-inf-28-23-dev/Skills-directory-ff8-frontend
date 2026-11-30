
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import api from '../services/api';

interface ProtectedRouteProps {
  children: ReactNode;
}

export default function ProtectedRoute({
  children,
}: ProtectedRouteProps) {
  const [isAuthenticated, setIsAuthenticated] = useState<
    boolean | null
  >(null);

  useEffect(() => {
    let isMounted = true;

    async function verifySession() {
      const token = sessionStorage.getItem('accessToken');

      if (!token) {
        await Promise.resolve();

        if (isMounted) {
          setIsAuthenticated(false);
        }

        return;
      }

      try {
        await api.get('/users/me');

        if (isMounted) {
          setIsAuthenticated(true);
        }
      } catch {
        sessionStorage.removeItem('accessToken');
        sessionStorage.removeItem('user');

        if (isMounted) {
          setIsAuthenticated(false);
        }
      }
    }

    void verifySession();

    return () => {
      isMounted = false;
    };
  }, []);

  if (isAuthenticated === null) {
    return <p>Verifying your session...</p>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
