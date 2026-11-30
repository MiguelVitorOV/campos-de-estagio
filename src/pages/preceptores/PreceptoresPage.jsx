import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import FilterBar from '../../components/shared/FilterBar.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { Field, SelectField } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { routes } from '../../constants/routes.js';
import { useAuth } from '../../hooks/useAuth.js';
import {
  atualizarPreceptor,
  criarPreceptor,
  excluirPreceptor,
  listarCampos,
  listarEspecialidades,
  listarPreceptores,
} from '../../services/estagio.js';
import { extractErrorMessage } from '../../utils/formatters.js';

const emptyForm = {
  crm: '',
  nome: '',
  especialidadeId: '',
  campoId: '',
};

export default function PreceptoresPage() {
  const { isAdmin } = useAuth();
  const [preceptores, setPreceptores] = useState([]);
  const [campos, setCampos] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [busca, setBusca] = useState('');
  const [espFiltro, setEspFiltro] = useState('');
  const [campoFiltro, setCampoFiltro] = useState('');
  const [applied, setApplied] = useState({
    busca: '',
    especialidadeId: '',
    campoId: '',
  });
  const [reloadTick, setReloadTick] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const recarregar = useCallback(() => {
    setLoading(true);
    setError('');
    setReloadTick((k) => k + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const [listaPreceptores, listaCampos, listaEsps] = await Promise.all([
          listarPreceptores({
            campoId: applied.campoId,
            especialidadeId: applied.especialidadeId,
            signal: controller.signal,
          }),
          listarCampos({ signal: controller.signal }),
          listarEspecialidades({ signal: controller.signal }),
        ]);
        setPreceptores(listaPreceptores);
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
  }, [applied.campoId, applied.especialidadeId, reloadTick]);

  const campoMap = useMemo(
    () => new Map(campos.map((c) => [c.id, c.nome])),
    [campos],
  );
  const espMap = useMemo(
    () => new Map(especialidades.map((e) => [e.id, e.nome])),
    [especialidades],
  );

  const rows = useMemo(() => {
    const termo = applied.busca.trim().toLowerCase();
    return preceptores
      .filter((p) => {
        if (!termo) return true;
        return (
          p.nome.toLowerCase().includes(termo) ||
          p.crm.toLowerCase().includes(termo)
        );
      })
      .map((p) => ({
        ...p,
        especialidade:
          espMap.get(p.especialidadeId) ?? `ID ${p.especialidadeId}`,
        campo: campoMap.get(p.campoId) ?? `ID ${p.campoId}`,
      }));
  }, [preceptores, applied.busca, espMap, campoMap]);

  function abrirCriacao() {
    setEditingId(null);
    setForm({
      crm: '',
      nome: '',
      especialidadeId: especialidades[0]?.id
        ? String(especialidades[0].id)
        : '',
      campoId: campos[0]?.id ? String(campos[0].id) : '',
    });
    setFormOpen(true);
    setError('');
    setFeedback('');
  }

  function abrirEdicao(row) {
    setEditingId(row.id);
    setForm({
      crm: row.crm,
      nome: row.nome,
      especialidadeId: String(row.especialidadeId),
      campoId: String(row.campoId),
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
        crm: form.crm.trim(),
        nome: form.nome.trim(),
        especialidadeId: Number(form.especialidadeId),
        campoId: Number(form.campoId),
      };
      if (editingId) {
        await atualizarPreceptor(editingId, payload);
        setFeedback('Preceptor atualizado com sucesso.');
      } else {
        await criarPreceptor(payload);
        setFeedback('Preceptor cadastrado com sucesso.');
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
      await excluirPreceptor(id);
      setFeedback('Preceptor excluído com sucesso.');
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  const columns = [
    { key: 'crm', label: 'CRM' },
    {
      key: 'nome',
      label: 'Preceptor',
      render: (row) => (
        <Link to={routes.preceptorDetalhe(row.id)}>{row.nome}</Link>
      ),
    },
    { key: 'especialidade', label: 'Especialidade' },
    { key: 'campo', label: 'Campo' },
    {
      key: 'acoes',
      label: 'Ações',
      render: (row) => (
        <div className="table-actions">
          <Link
            className="button button--secondary"
            to={routes.preceptorDetalhe(row.id)}
          >
            Ficha
          </Link>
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
        <Field
          label="Buscar"
          placeholder="Nome ou CRM…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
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
          label="Campo vinculado"
          value={campoFiltro}
          onChange={(e) => setCampoFiltro(e.target.value)}
          options={[
            { value: '', label: 'Todos' },
            ...campos.map((c) => ({ value: String(c.id), label: c.nome })),
          ]}
        />
        <Button
          onClick={() =>
            setApplied({
              busca,
              especialidadeId: espFiltro,
              campoId: campoFiltro,
            })
          }
        >
          Aplicar
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setBusca('');
            setEspFiltro('');
            setCampoFiltro('');
            setApplied({ busca: '', especialidadeId: '', campoId: '' });
          }}
        >
          Limpar
        </Button>
      </FilterBar>

      {error && <Notice tone="error">{error}</Notice>}
      {feedback && <Notice tone="success">{feedback}</Notice>}

      {formOpen && isAdmin && (
        <Card
          title={
            editingId ? `Editar Preceptor #${editingId}` : 'Novo Preceptor'
          }
          action={
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
          }
        >
          <form className="form-grid" onSubmit={handleSalvar}>
            <Field
              label="CRM"
              placeholder="MG-123456"
              value={form.crm}
              onChange={(e) => setForm({ ...form, crm: e.target.value })}
              required
            />
            <Field
              label="Nome"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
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
              label="Campo"
              value={form.campoId}
              onChange={(e) => setForm({ ...form, campoId: e.target.value })}
              options={campos.map((c) => ({
                value: String(c.id),
                label: c.nome,
              }))}
              required
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Salvando...' : 'Salvar Preceptor'}
            </Button>
          </form>
        </Card>
      )}

      <Card
        title="Preceptores"
        description={loading ? 'Carregando...' : `${rows.length} registro(s)`}
        action={
          isAdmin && <Button onClick={abrirCriacao}>Novo Preceptor</Button>
        }
      >
        <DataTable
          caption="Preceptores"
          columns={columns}
          rows={rows}
          emptyTitle="Nenhum preceptor cadastrado"
          emptyDescription="Cadastre preceptores vinculados a um campo e especialidade."
        />
      </Card>
    </div>
  );
}
