import { useEffect, useMemo, useState } from 'react';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import Notice from '../../components/ui/Notice.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import {
  getHealth,
  getVersion,
  listarAlocacoes,
  listarAlunos,
  listarAvaliacoes,
  listarCampos,
  listarConsultorios,
  listarPreceptores,
} from '../../services/estagio.js';
import { extractErrorMessage } from '../../utils/formatters.js';

export default function PainelPage() {
  const [dados, setDados] = useState({
    campos: [],
    consultorios: [],
    alunos: [],
    alocacoes: [],
    preceptores: [],
    avaliacoes: [],
    health: null,
    version: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function carregar() {
      setLoading(true);
      setError('');
      try {
        const [
          campos,
          consultorios,
          alunos,
          alocacoes,
          preceptores,
          avaliacoes,
          health,
          version,
        ] = await Promise.all([
          listarCampos({ signal: controller.signal }),
          listarConsultorios({ signal: controller.signal }),
          listarAlunos({ signal: controller.signal }),
          listarAlocacoes({ signal: controller.signal }),
          listarPreceptores({ signal: controller.signal }),
          listarAvaliacoes({ signal: controller.signal }),
          getHealth({ signal: controller.signal }).catch(() => null),
          getVersion({ signal: controller.signal }).catch(() => null),
        ]);
        setDados({
          campos,
          consultorios,
          alunos,
          alocacoes,
          preceptores,
          avaliacoes,
          health,
          version,
        });
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(extractErrorMessage(err));
        }
      } finally {
        setLoading(false);
      }
    }
    carregar();
    return () => controller.abort();
  }, []);

  const scoreMedio = useMemo(() => {
    const medias = dados.avaliacoes
      .map((av) => {
        const crits = av.criterios ?? [];
        const totalPeso = crits.reduce((acc, c) => acc + (c.peso ?? 1), 0);
        if (totalPeso === 0) return null;
        return (
          crits.reduce((acc, c) => acc + c.nota * (c.peso ?? 1), 0) / totalPeso
        );
      })
      .filter((v) => v !== null);
    if (medias.length === 0) return '—';
    return `${(medias.reduce((a, b) => a + b, 0) / medias.length).toFixed(1)}/10`;
  }, [dados.avaliacoes]);

  const capacidadeTotal = useMemo(
    () => dados.consultorios.reduce((acc, c) => acc + c.capacidadeMax, 0),
    [dados.consultorios],
  );

  const cobertura = useMemo(() => {
    if (dados.alunos.length === 0) return '—';
    return `${Math.round((dados.alocacoes.length / dados.alunos.length) * 100)}%`;
  }, [dados.alocacoes.length, dados.alunos.length]);

  const camposPorClassificacao = useMemo(() => {
    const counts = new Map();
    dados.campos.forEach((c) => {
      const key = c.classificacao || 'Sem classificação';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return [...counts.entries()].map(([label, count]) => ({ label, count }));
  }, [dados.campos]);

  const resumoCampos = useMemo(
    () =>
      dados.campos.map((campo) => {
        const consCampo = dados.consultorios.filter(
          (c) => c.campoId === campo.id,
        );
        const consIds = new Set(consCampo.map((c) => c.id));
        const alocados = dados.alocacoes.filter((a) =>
          consIds.has(a.idConsultorio),
        ).length;
        const precs = dados.preceptores.filter(
          (p) => p.campoId === campo.id,
        ).length;
        return {
          id: campo.id,
          nome: campo.nome,
          classificacao: campo.classificacao,
          consultorios: consCampo.length,
          preceptores: precs,
          alocados,
        };
      }),
    [dados],
  );

  return (
    <div className="stack">
      {error && <Notice tone="error">{error}</Notice>}

      <div className="stats-grid">
        <StatCard
          label="Campos cadastrados"
          value={loading ? '...' : String(dados.campos.length)}
          description={`${dados.consultorios.length} consultório(s) · ${dados.preceptores.length} preceptor(es)`}
        />
        <StatCard
          label="Alocações ativas"
          value={loading ? '...' : String(dados.alocacoes.length)}
          description={`${dados.alunos.length} aluno(s) · capacidade física máx. ${capacidadeTotal}`}
        />
        <StatCard
          label="Score médio das avaliações"
          value={loading ? '...' : scoreMedio}
          description={`${dados.avaliacoes.length} avaliação(ões) registrada(s)`}
        />
        <StatCard
          label="Alunos alocados"
          value={loading ? '...' : cobertura}
          description={
            dados.version
              ? `API ${dados.version.versao} · /health: ${dados.health?.status ?? '—'}`
              : 'Alocações ÷ alunos cadastrados'
          }
        />
      </div>

      <div className="content-grid">
        <Card
          title="Ocupação e Preceptoria por Campo"
          description="Consolidado a partir de /campos, /consultorios, /alocacoes e /preceptores."
        >
          <DataTable
            caption="Consolidado por campo"
            columns={[
              { key: 'nome', label: 'Campo' },
              { key: 'classificacao', label: 'Classificação' },
              { key: 'consultorios', label: 'Consultórios' },
              { key: 'preceptores', label: 'Preceptores' },
              { key: 'alocados', label: 'Alunos alocados' },
            ]}
            rows={resumoCampos}
            emptyTitle="Nenhum campo cadastrado"
            emptyDescription="Cadastre campos para visualizar o consolidado."
          />
        </Card>

        <Card title="Campos por Classificação">
          <dl className="status-list">
            {camposPorClassificacao.map(({ label, count }) => (
              <div key={label}>
                <dt>
                  <span className="status-dot status-dot--success" />
                  {label}
                </dt>
                <dd>{count}</dd>
              </div>
            ))}
            <div className="status-list__total">
              <dt>Total</dt>
              <dd>{dados.campos.length}</dd>
            </div>
          </dl>
          <p className="muted">
            Indicadores de custo mensal e status contratual dependem do módulo
            de Contratos (planejado para pós-congelamento).
          </p>
        </Card>
      </div>

      <Notice>
        O sistema calcula e apresenta dados para{' '}
        <strong>apoiar a decisão humana</strong>. Todos os números acima vêm em
        tempo real das rotas da API.
      </Notice>
    </div>
  );
}
