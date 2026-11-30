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
  consultarOcupacaoConsultorio,
  listarAvaliacoes,
  listarCampos,
  listarConsultorios,
  listarEspecialidades,
  listarMunicipios,
  listarPreceptores,
} from '../../services/estagio.js';
import {
  extractErrorMessage,
  formatTipoAtendimento,
} from '../../utils/formatters.js';

export default function CampoPage() {
  const { id } = useParams();
  const [campo, setCampo] = useState(null);
  const [municipioNome, setMunicipioNome] = useState('—');
  const [consultorios, setConsultorios] = useState([]);
  const [preceptores, setPreceptores] = useState([]);
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function carregar() {
      setLoading(true);
      setError('');
      try {
        let campoAtual;
        if (id) {
          campoAtual = await buscarCampo(id, { signal: controller.signal });
        } else {
          const lista = await listarCampos({ signal: controller.signal });
          campoAtual = lista[0] ?? null;
        }

        if (!campoAtual) {
          setCampo(null);
          return;
        }
        setCampo(campoAtual);

        const [
          municipios,
          especialidades,
          listaConsultorios,
          listaPreceptores,
          listaAvaliacoes,
        ] = await Promise.all([
          listarMunicipios({ signal: controller.signal }),
          listarEspecialidades({ signal: controller.signal }),
          listarConsultorios({
            campoId: campoAtual.id,
            signal: controller.signal,
          }),
          listarPreceptores({
            campoId: campoAtual.id,
            signal: controller.signal,
          }),
          listarAvaliacoes({
            campoId: campoAtual.id,
            signal: controller.signal,
          }),
        ]);

        const mun = municipios.find((m) => m.id === campoAtual.municipioId);
        setMunicipioNome(mun?.nome ?? `ID ${campoAtual.municipioId}`);

        const espMap = new Map(especialidades.map((e) => [e.id, e.nome]));
        const ocupacoes = await Promise.all(
          listaConsultorios.map((c) =>
            consultarOcupacaoConsultorio(c.id, {
              signal: controller.signal,
            }).catch(() => null),
          ),
        );

        setConsultorios(
          listaConsultorios.map((c, index) => ({
            ...c,
            especialidade:
              espMap.get(c.especialidadeId) ?? `ID ${c.especialidadeId}`,
            tipoLabel: formatTipoAtendimento(c.tipoAtendimento),
            alocados: ocupacoes[index]?.alunosNoConsultorio ?? '—',
            classificacao: ocupacoes[index]?.classificacao ?? '—',
          })),
        );

        setPreceptores(
          listaPreceptores.map((p) => ({
            ...p,
            especialidade:
              espMap.get(p.especialidadeId) ?? `ID ${p.especialidadeId}`,
          })),
        );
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

  const notasMedias = avaliacoes
    .map((av) => {
      const criterios = av.criterios ?? [];
      const totalPeso = criterios.reduce((acc, c) => acc + (c.peso ?? 1), 0);
      if (totalPeso === 0) return null;
      const soma = criterios.reduce(
        (acc, c) => acc + c.nota * (c.peso ?? 1),
        0,
      );
      return soma / totalPeso;
    })
    .filter((v) => v !== null);

  const mediaCampo =
    notasMedias.length > 0
      ? (notasMedias.reduce((a, b) => a + b, 0) / notasMedias.length).toFixed(1)
      : '—';

  return (
    <div className="stack">
      <Link to={routes.campos}>← Voltar para Campos</Link>
      {error && <Notice tone="error">{error}</Notice>}

      {loading ? (
        <Card title="Carregando ficha do campo...">
          <EmptyState title="Buscando dados na API..." />
        </Card>
      ) : !campo ? (
        <Card title="Campo não encontrado">
          <EmptyState
            title="Nenhum campo disponível"
            description="Cadastre um campo em Campos de Estágio para visualizar a ficha."
          />
        </Card>
      ) : (
        <>
          <div className="detail-heading card">
            <div className="stack">
              <span className="eyebrow">
                {campo.classificacao} · ID #{campo.id}
              </span>
              <h2>{campo.nome}</h2>
              <p className="muted">
                Município: {municipioNome} · Endereço: {campo.endereco} ·
                Consultórios: {consultorios.length} · Preceptores:{' '}
                {preceptores.length}
              </p>
            </div>
            <StatCard
              label="Média das avaliações"
              value={mediaCampo === '—' ? '—' : `${mediaCampo} / 10`}
              description={`${avaliacoes.length} avaliação(ões) registrada(s)`}
            />
          </div>

          <div className="content-grid">
            <Card
              title="Consultórios e Ocupação"
              description="Capacidade física e classificação atual pela faixa."
            >
              <DataTable
                caption="Consultórios do campo"
                columns={[
                  { key: 'numero', label: 'Nº' },
                  { key: 'especialidade', label: 'Especialidade' },
                  { key: 'tipoLabel', label: 'Atendimento' },
                  { key: 'alocados', label: 'Alocados' },
                  { key: 'classificacao', label: 'Classificação' },
                ]}
                rows={consultorios}
                emptyTitle="Nenhum consultório neste campo"
              />
            </Card>
            <Card
              title="Preceptores Vinculados"
              description="Profissionais associados a este campo."
            >
              <DataTable
                caption="Preceptores do campo"
                columns={[
                  { key: 'crm', label: 'CRM' },
                  {
                    key: 'nome',
                    label: 'Preceptor',
                    render: (row) => (
                      <Link to={routes.preceptorDetalhe(row.id)}>
                        {row.nome}
                      </Link>
                    ),
                  },
                  { key: 'especialidade', label: 'Especialidade' },
                ]}
                rows={preceptores}
                emptyTitle="Nenhum preceptor vinculado"
              />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
