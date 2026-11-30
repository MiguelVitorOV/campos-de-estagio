import { useCallback, useEffect, useMemo, useState } from 'react';
import FilterBar from '../../components/shared/FilterBar.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { Field, SelectField } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import {
  atualizarFaixa,
  listarEspecialidades,
  listarFaixas,
} from '../../services/estagio.js';
import {
  extractErrorMessage,
  formatTipoAtendimento,
  TIPO_ATENDIMENTO_OPTIONS,
} from '../../utils/formatters.js';

export default function FaixasPage() {
  const { isAdmin } = useAuth();
  const [faixas, setFaixas] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [espFiltro, setEspFiltro] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [applied, setApplied] = useState({
    especialidadeId: '',
    tipoAtendimento: '',
  });
  const [reloadTick, setReloadTick] = useState(0);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ ideal: '', maximoAceitavel: '' });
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
        const [listaFaixas, listaEsps] = await Promise.all([
          listarFaixas({
            especialidadeId: applied.especialidadeId,
            tipoAtendimento: applied.tipoAtendimento,
            signal: controller.signal,
          }),
          listarEspecialidades({ signal: controller.signal }),
        ]);
        setFaixas(listaFaixas);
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
  }, [applied, reloadTick]);

  const espMap = useMemo(
    () => new Map(especialidades.map((e) => [e.id, e.nome])),
    [especialidades],
  );

  const rows = useMemo(
    () =>
      faixas.map((f) => ({
        ...f,
        especialidade:
          espMap.get(f.especialidadeId) ?? `ID ${f.especialidadeId}`,
        tipoLabel: formatTipoAtendimento(f.tipoAtendimento),
      })),
    [faixas, espMap],
  );

  async function handleSalvar(event) {
    event.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      await atualizarFaixa(editing.id, {
        ideal: Number(form.ideal),
        maximoAceitavel: Number(form.maximoAceitavel),
      });
      setFeedback(`Faixa #${editing.id} atualizada com sucesso.`);
      setEditing(null);
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const columns = [
    { key: 'especialidade', label: 'Especialidade' },
    { key: 'tipoLabel', label: 'Tipo de atendimento' },
    { key: 'ideal', label: 'Ideal' },
    { key: 'maximoAceitavel', label: 'Máximo aceitável' },
    ...(isAdmin
      ? [
          {
            key: 'acoes',
            label: 'Ações',
            render: (row) => (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(row);
                  setForm({
                    ideal: String(row.ideal),
                    maximoAceitavel: String(row.maximoAceitavel),
                  });
                  setError('');
                  setFeedback('');
                }}
              >
                Editar faixa
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="stack">
      <FilterBar>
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
            setEspFiltro('');
            setTipoFiltro('');
            setApplied({ especialidadeId: '', tipoAtendimento: '' });
          }}
        >
          Limpar
        </Button>
      </FilterBar>

      {error && <Notice tone="error">{error}</Notice>}
      {feedback && <Notice tone="success">{feedback}</Notice>}

      {editing && isAdmin && (
        <Card
          title={`Editar Faixa: ${editing.especialidade} (${editing.tipoLabel})`}
          action={
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
          }
        >
          <form className="form-grid" onSubmit={handleSalvar}>
            <Field
              label="Ideal"
              type="number"
              min="0"
              value={form.ideal}
              onChange={(e) => setForm({ ...form, ideal: e.target.value })}
              required
            />
            <Field
              label="Máximo aceitável"
              type="number"
              min="0"
              value={form.maximoAceitavel}
              onChange={(e) =>
                setForm({ ...form, maximoAceitavel: e.target.value })
              }
              required
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Salvando...' : 'Salvar Limites'}
            </Button>
          </form>
        </Card>
      )}

      <Card
        title="Faixas de Ocupação"
        description={
          loading
            ? 'Carregando...'
            : `${rows.length} faixa(s) por especialidade e tipo de atendimento.`
        }
      >
        <DataTable
          caption="Faixas de ocupação por especialidade e tipo de atendimento"
          columns={columns}
          rows={rows}
          emptyTitle="Nenhuma faixa disponível"
          emptyDescription="As faixas configuradas no banco aparecerão aqui."
        />
      </Card>

      <Notice>
        Cada especialidade tem uma faixa por tipo de atendimento (ex.: Cirurgia
        em pronto atendimento, no máximo 2 alunos). As faixas ficam no banco de
        dados, nunca em constantes do código.
      </Notice>
    </div>
  );
}
