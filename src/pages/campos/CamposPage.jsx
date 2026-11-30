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
  atualizarCampo,
  criarCampo,
  excluirCampo,
  listarCampos,
  listarConsultorios,
  listarMunicipios,
} from '../../services/estagio.js';
import { extractErrorMessage } from '../../utils/formatters.js';

const emptyForm = {
  nome: '',
  endereco: '',
  classificacao: '',
  municipioId: '',
};

export default function CamposPage() {
  const { isAdmin } = useAuth();
  const [campos, setCampos] = useState([]);
  const [municipios, setMunicipios] = useState([]);
  const [consultorios, setConsultorios] = useState([]);
  const [busca, setBusca] = useState('');
  const [municipioFiltro, setMunicipioFiltro] = useState('');
  const [classificacaoFiltro, setClassificacaoFiltro] = useState('');
  const [appliedFilter, setAppliedFilter] = useState({
    busca: '',
    municipioId: '',
    classificacao: '',
  });
  const [reloadTick, setReloadTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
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
        const [listaCampos, listaMunicipios, listaConsultorios] =
          await Promise.all([
            listarCampos({
              municipioId: appliedFilter.municipioId,
              signal: controller.signal,
            }),
            listarMunicipios({ signal: controller.signal }),
            listarConsultorios({ signal: controller.signal }),
          ]);
        setCampos(listaCampos);
        setMunicipios(listaMunicipios);
        setConsultorios(listaConsultorios);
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
  }, [appliedFilter.municipioId, reloadTick]);

  const municipioMap = useMemo(
    () => new Map(municipios.map((m) => [m.id, m.nome])),
    [municipios],
  );

  const consultoriosPorCampo = useMemo(() => {
    const counts = new Map();
    consultorios.forEach((c) => {
      counts.set(c.campoId, (counts.get(c.campoId) ?? 0) + 1);
    });
    return counts;
  }, [consultorios]);

  const classificacoesDisponiveis = useMemo(
    () => [...new Set(campos.map((c) => c.classificacao).filter(Boolean))],
    [campos],
  );

  const rows = useMemo(() => {
    const termo = appliedFilter.busca.trim().toLowerCase();
    return campos
      .filter((campo) => {
        if (
          termo &&
          !campo.nome.toLowerCase().includes(termo) &&
          !campo.endereco.toLowerCase().includes(termo)
        ) {
          return false;
        }
        if (
          appliedFilter.classificacao &&
          campo.classificacao !== appliedFilter.classificacao
        ) {
          return false;
        }
        return true;
      })
      .map((campo) => ({
        ...campo,
        municipio:
          municipioMap.get(campo.municipioId) ?? `ID ${campo.municipioId}`,
        consultorios: consultoriosPorCampo.get(campo.id) ?? 0,
      }));
  }, [campos, appliedFilter, municipioMap, consultoriosPorCampo]);

  function abrirCriacao() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      municipioId: municipios[0]?.id ? String(municipios[0].id) : '',
    });
    setFormOpen(true);
    setFeedback('');
    setError('');
  }

  function abrirEdicao(campo) {
    setEditingId(campo.id);
    setForm({
      nome: campo.nome,
      endereco: campo.endereco,
      classificacao: campo.classificacao,
      municipioId: String(campo.municipioId),
    });
    setFormOpen(true);
    setFeedback('');
    setError('');
  }

  async function handleSalvar(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const payload = {
        nome: form.nome.trim(),
        endereco: form.endereco.trim(),
        classificacao: form.classificacao.trim(),
        municipioId: Number(form.municipioId),
      };
      if (editingId) {
        await atualizarCampo(editingId, payload);
        setFeedback('Campo atualizado com sucesso.');
      } else {
        await criarCampo(payload);
        setFeedback('Campo cadastrado com sucesso.');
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
      await excluirCampo(id);
      setFeedback('Campo excluído com sucesso.');
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  const columns = [
    {
      key: 'nome',
      label: 'Nome',
      render: (row) => <Link to={routes.campoDetalhe(row.id)}>{row.nome}</Link>,
    },
    { key: 'endereco', label: 'Endereço' },
    { key: 'classificacao', label: 'Classificação' },
    { key: 'municipio', label: 'Município' },
    { key: 'consultorios', label: 'Consultórios' },
    {
      key: 'acoes',
      label: 'Ações',
      render: (row) => (
        <div className="table-actions">
          <Link
            className="button button--secondary"
            to={routes.campoDetalhe(row.id)}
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
          placeholder="Nome ou endereço do campo…"
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
        />
        <SelectField
          label="Município"
          value={municipioFiltro}
          onChange={(event) => setMunicipioFiltro(event.target.value)}
          options={[
            { value: '', label: 'Todos' },
            ...municipios.map((m) => ({ value: String(m.id), label: m.nome })),
          ]}
        />
        <SelectField
          label="Classificação"
          value={classificacaoFiltro}
          onChange={(event) => setClassificacaoFiltro(event.target.value)}
          options={[
            { value: '', label: 'Todas' },
            ...classificacoesDisponiveis.map((c) => ({ value: c, label: c })),
          ]}
        />
        <Button
          onClick={() =>
            setAppliedFilter({
              busca,
              municipioId: municipioFiltro,
              classificacao: classificacaoFiltro,
            })
          }
        >
          Aplicar
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setBusca('');
            setMunicipioFiltro('');
            setClassificacaoFiltro('');
            setAppliedFilter({ busca: '', municipioId: '', classificacao: '' });
          }}
        >
          Limpar
        </Button>
      </FilterBar>

      {error && <Notice tone="error">{error}</Notice>}
      {feedback && <Notice tone="success">{feedback}</Notice>}

      {formOpen && isAdmin && (
        <Card
          title={editingId ? `Editar Campo #${editingId}` : 'Novo Campo'}
          action={
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
          }
        >
          <form className="form-grid" onSubmit={handleSalvar}>
            <Field
              label="Nome"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              required
            />
            <Field
              label="Endereço"
              value={form.endereco}
              onChange={(e) => setForm({ ...form, endereco: e.target.value })}
              required
            />
            <Field
              label="Classificação"
              placeholder="Ex.: Hospital Geral, UBS, Parceiro"
              value={form.classificacao}
              onChange={(e) =>
                setForm({ ...form, classificacao: e.target.value })
              }
              required
            />
            <SelectField
              label="Município"
              value={form.municipioId}
              onChange={(e) =>
                setForm({ ...form, municipioId: e.target.value })
              }
              options={municipios.map((m) => ({
                value: String(m.id),
                label: m.nome,
              }))}
              required
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Salvando...' : 'Salvar Campo'}
            </Button>
          </form>
        </Card>
      )}

      <Card
        title="Campos de Estágio"
        description={
          loading ? 'Carregando...' : `${rows.length} registro(s) encontrado(s)`
        }
        action={isAdmin && <Button onClick={abrirCriacao}>Novo Campo</Button>}
      >
        <DataTable
          caption="Campos de estágio"
          columns={columns}
          rows={rows}
          emptyTitle={
            loading ? 'Carregando campos...' : 'Nenhum campo cadastrado'
          }
          emptyDescription="Cadastre um novo campo ou ajuste os filtros acima."
        />
      </Card>
    </div>
  );
}
