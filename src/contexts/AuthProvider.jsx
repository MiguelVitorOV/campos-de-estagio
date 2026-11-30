import { useEffect, useState } from 'react';
import { AuthContext } from './AuthContext.js';
import {
  loadStoredSession,
  onUnauthorized,
  saveStoredSession,
} from '../services/api.js';
import { login as loginRequest } from '../services/estagio.js';

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(() => loadStoredSession());

  useEffect(() => {
    return onUnauthorized(() => {
      setSession(null);
    });
  }, []);

  async function login(email, senha) {
    const data = await loginRequest(email, senha);
    const nextSession = {
      token: data.token,
      user: {
        id: data.id,
        nome: data.nome,
        email: data.email,
        papel: data.papel,
      },
    };
    saveStoredSession(nextSession);
    setSession(nextSession);
    return nextSession;
  }

  function logout() {
    saveStoredSession(null);
    setSession(null);
  }

  const user = session?.user ?? null;

  return (
    <AuthContext.Provider
      value={{
        session,
        token: session?.token ?? null,
        user,
        isAuthenticated: Boolean(session?.token),
        isAdmin: user?.papel === 'ADMIN',
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
