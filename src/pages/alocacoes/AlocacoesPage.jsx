import { useCallback, useEffect, useMemo, useState } from 'react';
import FilterBar from '../../components/shared/FilterBar.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { Field, SelectField } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { occupancyClasses } from '../../constants/preview.js';
import { useAuth } from '../../hooks/useAuth.js';
import {
  consultarOcupacaoConsultorio,
  criarAlocacao,
  criarAluno,
  excluirAlocacao,
  excluirAluno,
  listarAlocacoes,
  listarAlunos,
  listarCampos,
  listarConsultorios,
} from '../../services/estagio.js';
import { ApiError } from '../../services/http.js';
import { extractErrorMessage } from '../../utils/formatters.js';

export default function AlocacoesPage() {
  const { isAdmin } = useAuth();
  const [alunos, setAlunos] = useState([]);
  const [alocacoes, setAlocacoes] = useState([]);
  const [consultorios, setConsultorios] = useState([]);
  const [campos, setCampos] = useState([]);
  const [ocupacoes, setOcupacoes] = useState({});
  const [consultorioFiltro, setConsultorioFiltro] = useState('');
  const [alunoBusca, setAlunoBusca] = useState('');
  const [applied, setApplied] = useState({ consultorioId: '', alunoBusca: '' });
  const [reloadTick, setReloadTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alocacaoFeedback, setAlocacaoFeedback] = useState(null);

  const [alunoFormOpen, setAlunoFormOpen] = useState(false);
  const [novoAluno, setNovoAluno] = useState({ nome: '', matricula: '' });
  const [alocFormOpen, setAlocFormOpen] = useState(false);
  const [novaAlocacao, setNovaAlocacao] = useState({
    alunoId: '',
    consultorioId: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const recarregar = useCallback(() => {
    setLoading(true);
    setError('');
    setReloadTick((k) => k + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const [listaAlunos, listaAlocacoes, listaConsultorios, listaCampos] =
          await Promise.all([
            listarAlunos({ signal: controller.signal }),
            listarAlocacoes({
              consultorioId: applied.consultorioId,
              signal: controller.signal,
            }),
            listarConsultorios({ signal: controller.signal }),
            listarCampos({ signal: controller.signal }),
          ]);
        setAlunos(listaAlunos);
        setAlocacoes(listaAlocacoes);
        setConsultorios(listaConsultorios);
        setCampos(listaCampos);

        const idsConsultorios = [
          ...new Set(listaAlocacoes.map((a) => a.idConsultorio)),
        ];
        const resultados = await Promise.all(
          idsConsultorios.map((id) =>
            consultarOcupacaoConsultorio(id, {
              signal: controller.signal,
            }).catch(() => null),
          ),
        );
        const mapa = {};
        idsConsultorios.forEach((id, idx) => {
          if (resultados[idx]) mapa[id] = resultados[idx];
        });
        setOcupacoes(mapa);
        setError('');
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(extractErrorMessage(err));
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [applied.consultorioId, reloadTick]);

  const campoMap = useMemo(
    () => new Map(campos.map((c) => [c.id, c.nome])),
    [campos],
  );
  const consultorioMap = useMemo(
    () => new Map(consultorios.map((c) => [c.id, c])),
    [consultorios],
  );

  const allocationRows = useMemo(() => {
    const termo = applied.alunoBusca.trim().toLowerCase();
    return alocacoes
      .filter((item) => {
        if (!termo) return true;
        const nome = item.aluno?.nome?.toLowerCase() ?? '';
        const mat = item.aluno?.matricula?.toLowerCase() ?? '';
        return nome.includes(termo) || mat.includes(termo);
      })
      .map((item) => {
        const cons = consultorioMap.get(item.idConsultorio) ?? item.consultorio;
        const campoNome =
          campoMap.get(cons?.campoId ?? cons?.idCampo) ?? 'Campo';
        const ocup = ocupacoes[item.idConsultorio];
        return {
          id: item.idAlocacao,
          aluno: `${item.aluno?.nome ?? ''} (${item.aluno?.matricula ?? ''})`,
          consultorio: `Consultório ${cons?.numero ?? item.idConsultorio}`,
          campo: campoNome,
          classificacao: ocup?.classificacao ?? '—',
          ocupacaoInfo: ocup
            ? `${ocup.alunosNoConsultorio} aluno(s)`
            : undefined,
        };
      });
  }, [alocacoes, applied.alunoBusca, consultorioMap, campoMap, ocupacoes]);

  async function handleCriarAluno(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setAlocacaoFeedback(null);
    try {
      await criarAluno({
        nome: novoAluno.nome.trim(),
        matricula: novoAluno.matricula.trim(),
      });
      setNovoAluno({ nome: '', matricula: '' });
      setAlunoFormOpen(false);
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExcluirAluno(id) {
    setError('');
    setAlocacaoFeedback(null);
    try {
      await excluirAluno(id);
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function handleCriarAlocacao(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setAlocacaoFeedback(null);
    try {
      const res = await criarAlocacao({
        alunoId: Number(novaAlocacao.alunoId),
        consultorioId: Number(novaAlocacao.consultorioId),
      });
      setAlocacaoFeedback({
        tone: res.classificacao === 'IDEAL' ? 'success' : 'warning',
        title: `Alocação #${res.id} registrada: ${res.classificacao}`,
        alertas: res.alertas ?? [],
      });
      setAlocFormOpen(false);
      recarregar();
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.data?.erro === 'OCUPACAO_INACEITAVEL'
      ) {
        setAlocacaoFeedback({
          tone: 'error',
          title: `Bloqueado (HTTP 400 — ${err.data.erro})`,
          mensagem: err.data.mensagem,
          evidencia: err.data.evidencia,
        });
      } else {
        setError(extractErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExcluirAlocacao(id) {
    setError('');
    setAlocacaoFeedback(null);
    try {
      await excluirAlocacao(id);
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  const studentColumns = [
    { key: 'nome', label: 'Nome' },
    { key: 'matricula', label: 'Matrícula' },
    ...(isAdmin
      ? [
          {
            key: 'acoes',
            label: 'Ações',
            render: (row) => (
              <Button
                variant="secondary"
                onClick={() => handleExcluirAluno(row.id)}
              >
                Excluir
              </Button>
            ),
          },
        ]
      : []),
  ];

  const allocationColumns = [
    { key: 'aluno', label: 'Aluno' },
    { key: 'consultorio', label: 'Consultório' },
    { key: 'campo', label: 'Campo' },
    {
      key: 'classificacao',
      label: 'Classificação da ocupação',
      render: (row) => {
        const tone = row.classificacao.toLowerCase();
        return (
          <span className={`status-pill status-pill--${tone}`}>
            {row.classificacao}
            {row.ocupacaoInfo ? ` (${row.ocupacaoInfo})` : ''}
          </span>
        );
      },
    },
    ...(isAdmin
      ? [
          {
            key: 'acoes',
            label: 'Ações',
            render: (row) => (
              <Button
                variant="secondary"
                onClick={() => handleExcluirAlocacao(row.id)}
              >
                Remover
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="stack">
      {error && <Notice tone="error">{error}</Notice>}

      {alocacaoFeedback && (
        <Notice tone={alocacaoFeedback.tone}>
          <strong>{alocacaoFeedback.title}</strong>
          {alocacaoFeedback.mensagem && <div>{alocacaoFeedback.mensagem}</div>}
          {alocacaoFeedback.evidencia && (
            <div>
              Evidência: alunos={alocacaoFeedback.evidencia.alunosNoConsultorio}
              , ideal={alocacaoFeedback.evidencia.ideal}, máximo aceitável=
              {alocacaoFeedback.evidencia.maximoAceitavel}
            </div>
          )}
          {alocacaoFeedback.alertas?.map((alerta) => (
            <div key={alerta.codigo}>
              {alerta.codigo}: {alerta.mensagem} (alunos:{' '}
              {alerta.evidencia.alunosNoConsultorio}, ideal:{' '}
              {alerta.evidencia.ideal}, máximo:{' '}
              {alocacaoFeedback.evidencia?.maximoAceitavel ??
                alerta.evidencia.maximoAceitavel}
              )
            </div>
          ))}
        </Notice>
      )}

      <div className="two-columns">
        <Card
          title="Alunos"
          description={
            loading ? 'Carregando...' : `${alunos.length} registro(s)`
          }
          action={
            isAdmin && (
              <Button onClick={() => setAlunoFormOpen((prev) => !prev)}>
                {alunoFormOpen ? 'Fechar' : 'Novo Aluno'}
              </Button>
            )
          }
        >
          {alunoFormOpen && isAdmin && (
            <form
              className="form-grid"
              style={{ marginBottom: 16 }}
              onSubmit={handleCriarAluno}
            >
              <Field
                label="Nome"
                value={novoAluno.nome}
                onChange={(e) =>
                  setNovoAluno({ ...novoAluno, nome: e.target.value })
                }
                required
              />
              <Field
                label="Matrícula"
                value={novoAluno.matricula}
                onChange={(e) =>
                  setNovoAluno({ ...novoAluno, matricula: e.target.value })
                }
                required
              />
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Salvando...' : 'Salvar Aluno'}
              </Button>
            </form>
          )}
          <DataTable
            caption="Alunos"
            columns={studentColumns}
            rows={alunos}
            emptyTitle="Nenhum aluno cadastrado"
            emptyDescription="Cadastre alunos para realizar alocações."
          />
        </Card>

        <Card title="Classificação da ocupação">
          <dl className="status-list">
            {occupancyClasses.map(({ code, tone, description }) => (
              <div key={code}>
                <dt>
                  <span className={`status-dot status-dot--${tone}`} />
                  {code}
                </dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <FilterBar>
        <SelectField
          label="Consultório"
          value={consultorioFiltro}
          onChange={(e) => setConsultorioFiltro(e.target.value)}
          options={[
            { value: '', label: 'Todos' },
            ...consultorios.map((c) => ({
              value: String(c.id),
              label: `${campoMap.get(c.campoId) ?? 'Campo'} · Cons. ${c.numero}`,
            })),
          ]}
        />
        <Field
          label="Aluno"
          placeholder="Nome ou matrícula…"
          value={alunoBusca}
          onChange={(e) => setAlunoBusca(e.target.value)}
        />
        <Button
          onClick={() =>
            setApplied({
              consultorioId: consultorioFiltro,
              alunoBusca,
            })
          }
        >
          Aplicar
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setConsultorioFiltro('');
            setAlunoBusca('');
            setApplied({ consultorioId: '', alunoBusca: '' });
          }}
        >
          Limpar
        </Button>
      </FilterBar>

      {alocFormOpen && isAdmin && (
        <Card
          title="Nova Alocação"
          action={
            <Button variant="secondary" onClick={() => setAlocFormOpen(false)}>
              Cancelar
            </Button>
          }
        >
          <form className="form-grid" onSubmit={handleCriarAlocacao}>
            <SelectField
              label="Aluno"
              value={novaAlocacao.alunoId}
              onChange={(e) =>
                setNovaAlocacao({ ...novaAlocacao, alunoId: e.target.value })
              }
              options={alunos.map((a) => ({
                value: String(a.id),
                label: `${a.nome} (${a.matricula})`,
              }))}
              required
            />
            <SelectField
              label="Consultório"
              value={novaAlocacao.consultorioId}
              onChange={(e) =>
                setNovaAlocacao({
                  ...novaAlocacao,
                  consultorioId: e.target.value,
                })
              }
              options={consultorios.map((c) => ({
                value: String(c.id),
                label: `${campoMap.get(c.campoId) ?? 'Campo'} · Cons. ${c.numero} (${c.tipoAtendimento})`,
              }))}
              required
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Alocando...' : 'Confirmar Alocação'}
            </Button>
          </form>
        </Card>
      )}

      <Card
        title="Alocações"
        description={
          loading ? 'Carregando...' : `${allocationRows.length} registro(s)`
        }
        action={
          isAdmin && (
            <Button
              onClick={() => {
                setNovaAlocacao({
                  alunoId: alunos[0]?.id ? String(alunos[0].id) : '',
                  consultorioId: consultorios[0]?.id
                    ? String(consultorios[0].id)
                    : '',
                });
                setAlocFormOpen(true);
              }}
            >
              Nova Alocação
            </Button>
          )
        }
      >
        <DataTable
          caption="Alocações de alunos em consultórios"
          columns={allocationColumns}
          rows={allocationRows}
          emptyTitle="Nenhuma alocação registrada"
          emptyDescription="As alocações e a ocupação de cada consultório aparecerão aqui."
        />
      </Card>

      <Notice>
        Todo alerta de ocupação mostra a sua evidência: quantos alunos há no
        consultório, o valor ideal e o máximo aceitável. Quando a alocação é
        bloqueada, a resposta de erro traz a mesma evidência.
      </Notice>
    </div>
  );
}
