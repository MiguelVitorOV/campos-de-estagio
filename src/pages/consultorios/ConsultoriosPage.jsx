import { useCallback, useEffect, useMemo, useState } from 'react';
import FilterBar from '../../components/shared/FilterBar.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { Field, SelectField } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import {
  atualizarConsultorio,
  consultarOcupacaoConsultorio,
  criarConsultorio,
  excluirConsultorio,
  listarCampos,
  listarConsultorios,
  listarEspecialidades,
} from '../../services/estagio.js';
import {
  extractErrorMessage,
  formatTipoAtendimento,
  TIPO_ATENDIMENTO_OPTIONS,
} from '../../utils/formatters.js';

const emptyForm = {
  numero: '',
  campoId: '',
  especialidadeId: '',
  capacidadeMin: '1',
  capacidadeMax: '3',
  tipoAtendimento: 'AMBULATORIAL',
};

export default function ConsultoriosPage() {
  const { isAdmin } = useAuth();
  const [consultorios, setConsultorios] = useState([]);
  const [campos, setCampos] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [campoFiltro, setCampoFiltro] = useState('');
  const [espFiltro, setEspFiltro] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [applied, setApplied] = useState({
    campoId: '',
    especialidadeId: '',
    tipoAtendimento: '',
  });
  const [reloadTick, setReloadTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [ocupacaoAtual, setOcupacaoAtual] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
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
        const [listaConsultorios, listaCampos, listaEsps] = await Promise.all([
          listarConsultorios({
            campoId: applied.campoId,
            signal: controller.signal,
          }),
          listarCampos({ signal: controller.signal }),
          listarEspecialidades({ signal: controller.signal }),
        ]);
        setConsultorios(listaConsultorios);
        setCampos(listaCampos);
        setEspecialidades(listaEsps);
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
  }, [applied.campoId, reloadTick]);

  const campoMap = useMemo(
    () => new Map(campos.map((c) => [c.id, c.nome])),
    [campos],
  );
  const espMap = useMemo(
    () => new Map(especialidades.map((e) => [e.id, e.nome])),
    [especialidades],
  );

  const rows = useMemo(() => {
    return consultorios
      .filter((c) => {
        if (
          applied.especialidadeId &&
          String(c.especialidadeId) !== applied.especialidadeId
        ) {
          return false;
        }
        if (
          applied.tipoAtendimento &&
          c.tipoAtendimento !== applied.tipoAtendimento
        ) {
          return false;
        }
        return true;
      })
      .map((c) => ({
        ...c,
        campo: campoMap.get(c.campoId) ?? `ID ${c.campoId}`,
        especialidade:
          espMap.get(c.especialidadeId) ?? `ID ${c.especialidadeId}`,
        tipoAtendimentoLabel: formatTipoAtendimento(c.tipoAtendimento),
      }));
  }, [consultorios, applied, campoMap, espMap]);

  function abrirCriacao() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      campoId: campos[0]?.id ? String(campos[0].id) : '',
      especialidadeId: especialidades[0]?.id
        ? String(especialidades[0].id)
        : '',
    });
    setFormOpen(true);
    setError('');
    setFeedback('');
  }

  function abrirEdicao(row) {
    setEditingId(row.id);
    setForm({
      numero: String(row.numero),
      campoId: String(row.campoId),
      especialidadeId: String(row.especialidadeId),
      capacidadeMin: String(row.capacidadeMin),
      capacidadeMax: String(row.capacidadeMax),
      tipoAtendimento: row.tipoAtendimento ?? 'AMBULATORIAL',
    });
    setFormOpen(true);
    setError('');
    setFeedback('');
  }

  async function handleSalvar(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        numero: Number(form.numero),
        campoId: Number(form.campoId),
        especialidadeId: Number(form.especialidadeId),
        capacidadeMin: Number(form.capacidadeMin),
        capacidadeMax: Number(form.capacidadeMax),
        tipoAtendimento: form.tipoAtendimento,
      };
      if (editingId) {
        await atualizarConsultorio(editingId, payload);
        setFeedback('Consultório atualizado com sucesso.');
      } else {
        await criarConsultorio(payload);
        setFeedback('Consultório cadastrado com sucesso.');
      }
      setFormOpen(false);
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExcluir(id) {
    setError('');
    setFeedback('');
    try {
      await excluirConsultorio(id);
      setFeedback('Consultório excluído com sucesso.');
      if (ocupacaoAtual?.consultorioId === id) {
        setOcupacaoAtual(null);
      }
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function handleVerOcupacao(row) {
    setError('');
    try {
      const ocupacao = await consultarOcupacaoConsultorio(row.id);
      setOcupacaoAtual({ ...ocupacao, numero: row.numero, campo: row.campo });
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  const columns = [
    { key: 'numero', label: 'Número' },
    { key: 'campo', label: 'Campo' },
    { key: 'especialidade', label: 'Especialidade' },
    { key: 'tipoAtendimentoLabel', label: 'Tipo de atendimento' },
    { key: 'capacidadeMin', label: 'Capacidade mínima' },
    { key: 'capacidadeMax', label: 'Capacidade máxima' },
    {
      key: 'acoes',
      label: 'Ações',
      render: (row) => (
        <div className="table-actions">
          <Button variant="secondary" onClick={() => handleVerOcupacao(row)}>
            Ocupação
          </Button>
          {isAdmin && (
            <>
              <Button variant="secondary" onClick={() => abrirEdicao(row)}>
                Editar
              </Button>
              <Button variant="secondary" onClick={() => handleExcluir(row.id)}>
                Excluir
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="stack">
      <FilterBar>
        <SelectField
          label="Campo"
          value={campoFiltro}
          onChange={(e) => setCampoFiltro(e.target.value)}
          options={[
            { value: '', label: 'Todos' },
            ...campos.map((c) => ({ value: String(c.id), label: c.nome })),
          ]}
        />
        <SelectField
          label="Especialidade"
          value={espFiltro}
          onChange={(e) => setEspFiltro(e.target.value)}
          options={[
            { value: '', label: 'Todas' },
            ...especialidades.map((e) => ({
              value: String(e.id),
              label: e.nome,
            })),
          ]}
        />
        <SelectField
          label="Tipo de atendimento"
          value={tipoFiltro}
          onChange={(e) => setTipoFiltro(e.target.value)}
          options={[{ value: '', label: 'Todos' }, ...TIPO_ATENDIMENTO_OPTIONS]}
        />
        <Button
          onClick={() =>
            setApplied({
              campoId: campoFiltro,
              especialidadeId: espFiltro,
              tipoAtendimento: tipoFiltro,
            })
          }
        >
          Aplicar
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setCampoFiltro('');
            setEspFiltro('');
            setTipoFiltro('');
            setApplied({
              campoId: '',
              especialidadeId: '',
              tipoAtendimento: '',
            });
          }}
        >
          Limpar
        </Button>
      </FilterBar>

      {error && <Notice tone="error">{error}</Notice>}
      {feedback && <Notice tone="success">{feedback}</Notice>}

      {ocupacaoAtual && (
        <Notice
          tone={
            ocupacaoAtual.classificacao === 'IDEAL'
              ? 'success'
              : ocupacaoAtual.classificacao === 'ACEITAVEL'
                ? 'warning'
                : 'error'
          }
        >
          <strong>
            Consultório {ocupacaoAtual.numero} ({ocupacaoAtual.campo}):{' '}
            {ocupacaoAtual.classificacao}
          </strong>{' '}
          — {ocupacaoAtual.alunosNoConsultorio} aluno(s) alocado(s).
          {ocupacaoAtual.alertas?.map((alerta) => (
            <div key={alerta.codigo}>
              {alerta.codigo}: {alerta.mensagem} (alunos:{' '}
              {alerta.evidencia.alunosNoConsultorio}, ideal:{' '}
              {alerta.evidencia.ideal}, máximo:{' '}
              {alerta.evidencia.maximoAceitavel})
            </div>
          ))}
        </Notice>
      )}

      {formOpen && isAdmin && (
        <Card
          title={
            editingId ? `Editar Consultório #${editingId}` : 'Novo Consultório'
          }
          action={
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
          }
        >
          <form className="form-grid" onSubmit={handleSalvar}>
            <Field
              label="Número"
              type="number"
              min="1"
              value={form.numero}
              onChange={(e) => setForm({ ...form, numero: e.target.value })}
              required
            />
            <SelectField
              label="Campo"
              value={form.campoId}
              onChange={(e) => setForm({ ...form, campoId: e.target.value })}
              options={campos.map((c) => ({
                value: String(c.id),
                label: c.nome,
              }))}
              required
            />
            <SelectField
              label="Especialidade"
              value={form.especialidadeId}
              onChange={(e) =>
                setForm({ ...form, especialidadeId: e.target.value })
              }
              options={especialidades.map((e) => ({
                value: String(e.id),
                label: e.nome,
              }))}
              required
            />
            <SelectField
              label="Tipo de atendimento"
              value={form.tipoAtendimento}
              onChange={(e) =>
                setForm({ ...form, tipoAtendimento: e.target.value })
              }
              options={TIPO_ATENDIMENTO_OPTIONS}
              required
            />
            <Field
              label="Capacidade mínima"
              type="number"
              min="1"
              value={form.capacidadeMin}
              onChange={(e) =>
                setForm({ ...form, capacidadeMin: e.target.value })
              }
              required
            />
            <Field
              label="Capacidade máxima"
              type="number"
              min="1"
              value={form.capacidadeMax}
              onChange={(e) =>
                setForm({ ...form, capacidadeMax: e.target.value })
              }
              required
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Salvando...' : 'Salvar Consultório'}
            </Button>
          </form>
        </Card>
      )}

      <Card
        title="Consultórios"
        description={loading ? 'Carregando...' : `${rows.length} registro(s)`}
        action={
          isAdmin && <Button onClick={abrirCriacao}>Novo Consultório</Button>
        }
      >
        <DataTable
          caption="Consultórios"
          columns={columns}
          rows={rows}
          emptyTitle={
            loading
              ? 'Carregando consultórios...'
              : 'Nenhum consultório cadastrado'
          }
          emptyDescription="Cadastre um consultório ou ajuste os filtros acima."
        />
      </Card>

      <Notice>
        Todo consultório pertence a um campo e a uma especialidade. O tipo de
        atendimento é opcional (<code>tipoAtendimento</code>: AMBULATORIAL, o
        padrão, ou PRONTO_ATENDIMENTO). A capacidade mínima não pode ser maior
        que a máxima.
      </Notice>
    </div>
  );
}
