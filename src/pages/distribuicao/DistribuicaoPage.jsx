import { useEffect, useMemo, useState } from 'react';
import FilterBar from '../../components/shared/FilterBar.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { SelectField } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import {
  listarAlocacoes,
  listarCampos,
  listarConsultorios,
  listarEspecialidades,
  listarFaixas,
} from '../../services/estagio.js';
import {
  extractErrorMessage,
  formatTipoAtendimento,
  TIPO_ATENDIMENTO_OPTIONS,
} from '../../utils/formatters.js';

export default function DistribuicaoPage() {
  const [campos, setCampos] = useState([]);
  const [consultorios, setConsultorios] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [faixas, setFaixas] = useState([]);
  const [alocacoes, setAlocacoes] = useState([]);
  const [campoFiltro, setCampoFiltro] = useState('');
  const [espFiltro, setEspFiltro] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [applied, setApplied] = useState({
    campoId: '',
    especialidadeId: '',
    tipoAtendimento: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function carregar() {
      setLoading(true);
      setError('');
      try {
        const [c, cons, esps, fx, alocs] = await Promise.all([
          listarCampos({ signal: controller.signal }),
          listarConsultorios({ signal: controller.signal }),
          listarEspecialidades({ signal: controller.signal }),
          listarFaixas({ signal: controller.signal }),
          listarAlocacoes({ signal: controller.signal }),
        ]);
        setCampos(c);
        setConsultorios(cons);
        setEspecialidades(esps);
        setFaixas(fx);
        setAlocacoes(alocs);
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

  const campoMap = useMemo(
    () => new Map(campos.map((c) => [c.id, c.nome])),
    [campos],
  );
  const espMap = useMemo(
    () => new Map(especialidades.map((e) => [e.id, e.nome])),
    [especialidades],
  );
  const faixaMap = useMemo(
    () =>
      new Map(
        faixas.map((f) => [`${f.especialidadeId}:${f.tipoAtendimento}`, f]),
      ),
    [faixas],
  );
  const alocadosPorConsultorio = useMemo(() => {
    const counts = new Map();
    alocacoes.forEach((a) => {
      counts.set(a.idConsultorio, (counts.get(a.idConsultorio) ?? 0) + 1);
    });
    return counts;
  }, [alocacoes]);

  const rows = useMemo(
    () =>
      consultorios
        .filter((c) => {
          if (applied.campoId && String(c.campoId) !== applied.campoId) {
            return false;
          }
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
        .map((c) => {
          const faixa = faixaMap.get(
            `${c.especialidadeId}:${c.tipoAtendimento}`,
          );
          const alocados = alocadosPorConsultorio.get(c.id) ?? 0;
          const maxFaixa = faixa?.maximoAceitavel;
          const saldo = maxFaixa !== undefined ? maxFaixa - alocados : '—';
          return {
            id: c.id,
            especialidade:
              espMap.get(c.especialidadeId) ?? `ID ${c.especialidadeId}`,
            atendimento: formatTipoAtendimento(c.tipoAtendimento),
            consultorio: `${campoMap.get(c.campoId) ?? 'Campo'} · Nº ${c.numero}`,
            minimo: c.capacidadeMin,
            maximo: maxFaixa ?? c.capacidadeMax,
            alocados,
            saldo,
          };
        }),
    [consultorios, applied, faixaMap, alocadosPorConsultorio, espMap, campoMap],
  );

  const columns = [
    { key: 'especialidade', label: 'Especialidade' },
    { key: 'atendimento', label: 'Tipo de atendimento' },
    { key: 'consultorio', label: 'Consultório' },
    { key: 'minimo', label: 'Mínimo físico' },
    { key: 'maximo', label: 'Máximo aceitável (faixa)' },
    { key: 'alocados', label: 'Alunos alocados' },
    { key: 'saldo', label: 'Vagas restantes' },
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

      <Card
        title="Capacidade por Especialidade"
        description={
          loading
            ? 'Carregando...'
            : `${rows.length} consultório(s) cruzados com faixas e alocações.`
        }
      >
        <DataTable
          caption="Distribuição de alunos por especialidade"
          columns={columns}
          rows={rows}
          emptyTitle="Nenhuma distribuição disponível"
          emptyDescription="Cadastre consultórios para visualizar a distribuição e o saldo."
        />
      </Card>

      <Notice>
        Os limites máximos exibidos vêm da tabela de <code>Faixas</code> por
        especialidade e tipo de atendimento, cruzados com as alocações atuais.
      </Notice>
    </div>
  );
}
