import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Notice from '../../components/ui/Notice.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import { routes } from '../../constants/routes.js';
import {
  buscarCampo,
  buscarPreceptor,
  listarAvaliacoes,
  listarEspecialidades,
  listarPreceptores,
} from '../../services/estagio.js';
import { extractErrorMessage } from '../../utils/formatters.js';

export default function PreceptorPage() {
  const { id } = useParams();
  const [preceptor, setPreceptor] = useState(null);
  const [campoNome, setCampoNome] = useState('—');
  const [especialidadeNome, setEspecialidadeNome] = useState('—');
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function carregar() {
      setLoading(true);
      setError('');
      try {
        let atual;
        if (id) {
          atual = await buscarPreceptor(id, { signal: controller.signal });
        } else {
          const lista = await listarPreceptores({ signal: controller.signal });
          atual = lista[0] ?? null;
        }
        if (!atual) {
          setPreceptor(null);
          return;
        }
        setPreceptor(atual);

        const [campo, esps, listaAvaliacoes] = await Promise.all([
          buscarCampo(atual.campoId, { signal: controller.signal }),
          listarEspecialidades({ signal: controller.signal }),
          listarAvaliacoes({
            preceptorId: atual.id,
            signal: controller.signal,
          }),
        ]);
        setCampoNome(campo?.nome ?? `ID ${atual.campoId}`);
        const esp = esps.find((e) => e.id === atual.especialidadeId);
        setEspecialidadeNome(esp?.nome ?? `ID ${atual.especialidadeId}`);
        setAvaliacoes(listaAvaliacoes);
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
  }, [id]);

  const notas = avaliacoes
    .map((av) => {
      const crits = av.criterios ?? [];
      const totalPeso = crits.reduce((acc, c) => acc + (c.peso ?? 1), 0);
      if (totalPeso === 0) return null;
      const soma = crits.reduce((acc, c) => acc + c.nota * (c.peso ?? 1), 0);
      return soma / totalPeso;
    })
    .filter((v) => v !== null);

  const media =
    notas.length > 0
      ? (notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1)
      : '—';

  const avalRows = avaliacoes.map((av) => ({
    id: av.id,
    data: av.data,
    alunoId: `Aluno #${av.alunoId}`,
    criterios: (av.criterios ?? [])
      .map((c) => `${c.nome}: ${c.nota}`)
      .join(' · '),
  }));

  return (
    <div className="stack">
      <Link to={routes.preceptores}>← Voltar para Preceptores</Link>
      {error && <Notice tone="error">{error}</Notice>}

      {loading ? (
        <Card title="Carregando ficha do preceptor...">
          <EmptyState title="Buscando dados na API..." />
        </Card>
      ) : !preceptor ? (
        <Card title="Preceptor não encontrado">
          <EmptyState
            title="Nenhum preceptor disponível"
            description="Cadastre um preceptor em Preceptores para visualizar a ficha."
          />
        </Card>
      ) : (
        <>
          <div className="detail-heading card">
            <div className="stack">
              <span className="eyebrow">Preceptor #{preceptor.id}</span>
              <h2>{preceptor.nome}</h2>
              <p className="muted">
                CRM: {preceptor.crm} · Especialidade: {especialidadeNome} ·
                Campo:{' '}
                <Link to={routes.campoDetalhe(preceptor.campoId)}>
                  {campoNome}
                </Link>
              </p>
            </div>
            <StatCard
              label="Média preceptoria"
              value={media === '—' ? '—' : `${media} / 10`}
              description={`${avaliacoes.length} avaliação(ões)`}
            />
          </div>

          <Card
            title="Avaliações Recebidas"
            description="Avaliações registradas por alunos para este preceptor."
          >
            <DataTable
              caption="Avaliações do preceptor"
              columns={[
                { key: 'data', label: 'Data' },
                { key: 'alunoId', label: 'Aluno' },
                { key: 'criterios', label: 'Notas por critério' },
              ]}
              rows={avalRows}
              emptyTitle="Nenhuma avaliação recebida"
            />
          </Card>
        </>
      )}
    </div>
  );
}
