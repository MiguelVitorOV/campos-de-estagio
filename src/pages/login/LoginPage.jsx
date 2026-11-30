import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import logo from '../../assets/images/logo-faminas-white.png';
import Button from '../../components/ui/Button.jsx';
import { Field } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { routes } from '../../constants/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import { extractErrorMessage } from '../../utils/formatters.js';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to={routes.painel} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), senha);
      navigate(routes.painel);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-brand">
        <img src={logo} alt="FAMINAS" />
        <div className="stack">
          <span className="eyebrow">Coordenação de Medicina</span>
          <h1>Gestão de Campos de Estágio</h1>
          <p>
            Cadastro de campos e consultórios, alunos e alocações, faixas de
            ocupação e importação em lote, além de preceptores e avaliações.
          </p>
          <div className="inline-actions">
            <span className="badge">Contrato comum</span>
            <span className="badge">Extras X1 &amp; X2</span>
          </div>
        </div>
        <small>Desenvolvimento de APIs · Integração API + Frontend</small>
      </section>
      <section className="login-panel" aria-labelledby="login-title">
        <form className="login-form stack" onSubmit={handleSubmit}>
          <div>
            <h2 id="login-title">Entrar na Plataforma</h2>
            <p className="muted">
              Autentique-se com seu usuário cadastrado na API.
            </p>
          </div>
          {error && <Notice tone="error">{error}</Notice>}
          <Field
            label="E-mail institucional"
            type="email"
            placeholder="admin@estagio.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Field
            label="Senha"
            type="password"
            placeholder="••••••••"
            value={senha}
            onChange={(event) => setSenha(event.target.value)}
            required
          />
          <Button type="submit" disabled={loading}>
            {loading ? 'Entrando...' : 'Entrar'}
          </Button>
          <p className="login-note">
            Perfis padrão de teste: <code>admin@estagio.com</code> (ADMIN) ou{' '}
            <code>consulta@estagio.com</code> (CONSULTA). Na API, o ADMIN pode
            tudo e a CONSULTA só lê.
          </p>
        </form>
      </section>
    </main>
  );
}
