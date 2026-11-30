import { useCallback, useEffect, useMemo, useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { Field, SelectField } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import {
  criarAvaliacao,
  criarCriterio,
  excluirAvaliacao,
  excluirCriterio,
  listarAlunos,
  listarAvaliacoes,
  listarCampos,
  listarCriterios,
  listarPreceptores,
} from '../../services/estagio.js';
import { extractErrorMessage } from '../../utils/formatters.js';

function calcularMediaAvaliacao(av) {
  const crits = av.criterios ?? [];
  const totalPeso = crits.reduce((acc, c) => acc + (c.peso ?? 1), 0);
  if (totalPeso === 0) return null;
  const soma = crits.reduce((acc, c) => acc + c.nota * (c.peso ?? 1), 0);
  return soma / totalPeso;
}

export default function AvaliacoesPage() {
  const { isAdmin } = useAuth();
  const [target, setTarget] = useState('campo');
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [criterios, setCriterios] = useState([]);
  const [alunos, setAlunos] = useState([]);
  const [campos, setCampos] = useState([]);
  const [preceptores, setPreceptores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [novoCriterio, setNovoCriterio] = useState({
    nome: '',
    descricao: '',
    peso: '1',
  });
  const [novaAval, setNovaAval] = useState({
    alunoId: '',
    campoId: '',
    preceptorId: '',
    data: new Date().toISOString().slice(0, 10),
    notas: {},
  });

  const [reloadTick, setReloadTick] = useState(0);

  const recarregar = useCallback(() => {
    setLoading(true);
    setError('');
    setReloadTick((k) => k + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const [
          listaAvaliacoes,
          listaCriterios,
          listaAlunos,
          listaCampos,
          listaPreceptores,
        ] = await Promise.all([
          listarAvaliacoes({ signal: controller.signal }),
          listarCriterios({ signal: controller.signal }),
          listarAlunos({ signal: controller.signal }),
          listarCampos({ signal: controller.signal }),
          listarPreceptores({ signal: controller.signal }),
        ]);
        setAvaliacoes(listaAvaliacoes);
        setCriterios(listaCriterios);
        setAlunos(listaAlunos);
        setCampos(listaCampos);
        setPreceptores(listaPreceptores);
        setNovaAval((prev) => ({
          ...prev,
          alunoId:
            prev.alunoId ||
            (listaAlunos[0]?.id ? String(listaAlunos[0].id) : ''),
          campoId:
            prev.campoId ||
            (listaCampos[0]?.id ? String(listaCampos[0].id) : ''),
          preceptorId:
            prev.preceptorId ||
            (listaPreceptores[0]?.id ? String(listaPreceptores[0].id) : ''),
        }));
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
  }, [reloadTick]);

  const alunoMap = useMemo(
    () => new Map(alunos.map((a) => [a.id, `${a.nome} (${a.matricula})`])),
    [alunos],
  );
  const campoMap = useMemo(
    () => new Map(campos.map((c) => [c.id, c.nome])),
    [campos],
  );
  const preceptorMap = useMemo(
    () => new Map(preceptores.map((p) => [p.id, p.nome])),
    [preceptores],
  );

  const avaliacoesFiltradas = useMemo(
    () =>
      avaliacoes.filter((av) =>
        target === 'campo' ? av.campoId != null : av.preceptorId != null,
      ),
    [avaliacoes, target],
  );

  const resumo = useMemo(() => {
    const medias = avaliacoesFiltradas
      .map(calcularMediaAvaliacao)
      .filter((m) => m !== null);
    const mediaGeral =
      medias.length > 0
        ? (medias.reduce((a, b) => a + b, 0) / medias.length).toFixed(1)
        : '—';

    const porCriterio = criterios.map((crit) => {
      const notasCrit = avaliacoesFiltradas.flatMap((av) =>
        (av.criterios ?? [])
          .filter((item) => item.criterioId === crit.id)
          .map((item) => item.nota),
      );
      const media =
        notasCrit.length > 0
          ? (notasCrit.reduce((a, b) => a + b, 0) / notasCrit.length).toFixed(1)
          : null;
      return {
        id: crit.id,
        nome: crit.nome,
        peso: crit.peso,
        media,
        quantidade: notasCrit.length,
      };
    });

    return { mediaGeral, porCriterio };
  }, [avaliacoesFiltradas, criterios]);

  async function handleCriarCriterio(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      await criarCriterio({
        nome: novoCriterio.nome.trim(),
        descricao: novoCriterio.descricao.trim(),
        peso: Number(novoCriterio.peso),
      });
      setNovoCriterio({ nome: '', descricao: '', peso: '1' });
      setFeedback('Critério cadastrado com sucesso.');
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExcluirCriterio(id) {
    setError('');
    setFeedback('');
    try {
      await excluirCriterio(id);
      setFeedback('Critério excluído com sucesso.');
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function handleCriarAvaliacao(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const criteriosPayload = criterios
        .filter(
          (c) =>
            novaAval.notas[c.id] !== undefined && novaAval.notas[c.id] !== '',
        )
        .map((c) => ({
          criterioId: c.id,
          nota: Number(novaAval.notas[c.id]),
        }));

      if (criteriosPayload.length === 0) {
        throw new Error('Informe a nota de ao menos um critério.');
      }

      const payload = {
        alunoId: Number(novaAval.alunoId),
        campoId:
          target === 'campo' && novaAval.campoId
            ? Number(novaAval.campoId)
            : null,
        preceptorId:
          target === 'preceptor' && novaAval.preceptorId
            ? Number(novaAval.preceptorId)
            : null,
        data: novaAval.data,
        criterios: criteriosPayload,
      };

      const criada = await criarAvaliacao(payload);
      const media = calcularMediaAvaliacao(criada);
      setFeedback(
        `Avaliação #${criada.id} registrada com scoreId #${criada.scoreId}${
          media !== null ? ` (média ponderada: ${media.toFixed(1)}/10)` : ''
        }.`,
      );
      setNovaAval((prev) => ({ ...prev, notas: {} }));
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExcluirAvaliacao(id) {
    setError('');
    setFeedback('');
    try {
      await excluirAvaliacao(id);
      setFeedback('Avaliação excluída com sucesso.');
      recarregar();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  const avalRows = avaliacoesFiltradas.map((av) => {
    const media = calcularMediaAvaliacao(av);
    return {
      id: av.id,
      data: av.data,
      aluno: alunoMap.get(av.alunoId) ?? `Aluno #${av.alunoId}`,
      alvo:
        target === 'campo'
          ? (campoMap.get(av.campoId) ?? `Campo #${av.campoId}`)
          : (preceptorMap.get(av.preceptorId) ??
            `Preceptor #${av.preceptorId}`),
      media: media !== null ? `${media.toFixed(1)} / 10` : '—',
      detalhes: (av.criterios ?? [])
        .map((c) => `${c.nome}: ${c.nota} (peso ${c.peso})`)
        .join(' · '),
    };
  });

  return (
    <div className="stack">
      <div className="spread">
        <div
          className="inline-actions"
          role="group"
          aria-label="Tipo de avaliação"
        >
          <Button
            variant="secondary"
            aria-pressed={target === 'campo'}
            onClick={() => setTarget('campo')}
          >
            Avaliações de Campo
          </Button>
          <Button
            variant="secondary"
            aria-pressed={target === 'preceptor'}
            onClick={() => setTarget('preceptor')}
          >
            Avaliações de Preceptor
          </Button>
        </div>
        <span className="badge">
          {loading
            ? 'Carregando...'
            : `${avaliacoesFiltradas.length} avaliação(ões)`}
        </span>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {feedback && <Notice tone="success">{feedback}</Notice>}

      <div className="two-columns">
        <Card title={`Score médio de ${target}`}>
          <div aria-live="polite" className="stack">
            <strong className="score-value">
              {resumo.mediaGeral === '—' ? '—' : `${resumo.mediaGeral} / 10`}
            </strong>
            <span className="muted">
              Média ponderada calculada pelos critérios cadastrados
            </span>
            {resumo.porCriterio.map((item) => (
              <div className="rating-row" key={item.id}>
                <div className="spread">
                  <span>
                    {item.nome} (peso {item.peso})
                  </span>
                  <span>{item.media !== null ? `${item.media}/10` : '—'}</span>
                </div>
                <div className="rating-row__track">
                  {item.media !== null && (
                    <div
                      style={{
                        width: `${Math.min(100, Number(item.media) * 10)}%`,
                        height: '100%',
                        borderRadius: 6,
                        background: 'var(--color-primary)',
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Critérios de Avaliação"
          description={`${criterios.length} critério(s) com peso para o score`}
        >
          {isAdmin && (
            <form
              className="form-grid"
              style={{ marginBottom: 16 }}
              onSubmit={handleCriarCriterio}
            >
              <Field
                label="Nome"
                value={novoCriterio.nome}
                onChange={(e) =>
                  setNovoCriterio({ ...novoCriterio, nome: e.target.value })
                }
                required
              />
              <Field
                label="Descrição"
                value={novoCriterio.descricao}
                onChange={(e) =>
                  setNovoCriterio({
                    ...novoCriterio,
                    descricao: e.target.value,
                  })
                }
                required
              />
              <Field
                label="Peso"
                type="number"
                min="1"
                value={novoCriterio.peso}
                onChange={(e) =>
                  setNovoCriterio({ ...novoCriterio, peso: e.target.value })
                }
                required
              />
              <Button type="submit" disabled={submitting}>
                Novo Critério
              </Button>
            </form>
          )}
          <DataTable
            caption="Critérios de avaliação"
            columns={[
              { key: 'nome', label: 'Critério' },
              { key: 'descricao', label: 'Descrição' },
              { key: 'peso', label: 'Peso' },
              ...(isAdmin
                ? [
                    {
                      key: 'acoes',
                      label: 'Ações',
                      render: (row) => (
                        <Button
                          variant="secondary"
                          onClick={() => handleExcluirCriterio(row.id)}
                        >
                          Excluir
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
            rows={criterios}
            emptyTitle="Nenhum critério cadastrado"
            emptyDescription="Cadastre critérios para calcular o score das avaliações."
          />
        </Card>
      </div>

      {isAdmin && (
        <Card
          title={`Registrar Avaliação de ${target === 'campo' ? 'Campo' : 'Preceptor'}`}
          description="As notas (0 a 10) geram automaticamente o score ponderado na API."
        >
          {criterios.length === 0 ? (
            <p className="muted">
              Cadastre ao menos um critério acima antes de registrar avaliações.
            </p>
          ) : (
            <form className="stack" onSubmit={handleCriarAvaliacao}>
              <div className="form-grid">
                <SelectField
                  label="Aluno"
                  value={novaAval.alunoId}
                  onChange={(e) =>
                    setNovaAval({ ...novaAval, alunoId: e.target.value })
                  }
                  options={alunos.map((a) => ({
                    value: String(a.id),
                    label: `${a.nome} (${a.matricula})`,
                  }))}
                  required
                />
                {target === 'campo' ? (
                  <SelectField
                    label="Campo"
                    value={novaAval.campoId}
                    onChange={(e) =>
                      setNovaAval({ ...novaAval, campoId: e.target.value })
                    }
                    options={campos.map((c) => ({
                      value: String(c.id),
                      label: c.nome,
                    }))}
                    required
                  />
                ) : (
                  <SelectField
                    label="Preceptor"
                    value={novaAval.preceptorId}
                    onChange={(e) =>
                      setNovaAval({
                        ...novaAval,
                        preceptorId: e.target.value,
                      })
                    }
                    options={preceptores.map((p) => ({
                      value: String(p.id),
                      label: `${p.nome} (${p.crm})`,
                    }))}
                    required
                  />
                )}
                <Field
                  label="Data"
                  type="date"
                  value={novaAval.data}
                  onChange={(e) =>
                    setNovaAval({ ...novaAval, data: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-grid">
                {criterios.map((crit) => (
                  <Field
                    key={crit.id}
                    label={`${crit.nome} (0-10, peso ${crit.peso})`}
                    type="number"
                    min="0"
                    max="10"
                    value={novaAval.notas[crit.id] ?? ''}
                    onChange={(e) =>
                      setNovaAval({
                        ...novaAval,
                        notas: {
                          ...novaAval.notas,
                          [crit.id]: e.target.value,
                        },
                      })
                    }
                  />
                ))}
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Registrando...' : 'Registrar Avaliação'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}

      <Card
        title="Avaliações Registradas"
        description={`${avalRows.length} avaliação(ões) para ${target}`}
      >
        <DataTable
          caption="Avaliações registradas"
          columns={[
            { key: 'data', label: 'Data' },
            { key: 'aluno', label: 'Aluno' },
            {
              key: 'alvo',
              label: target === 'campo' ? 'Campo' : 'Preceptor',
            },
            { key: 'media', label: 'Média' },
            { key: 'detalhes', label: 'Critérios' },
            ...(isAdmin
              ? [
                  {
                    key: 'acoes',
                    label: 'Ações',
                    render: (row) => (
                      <Button
                        variant="secondary"
                        onClick={() => handleExcluirAvaliacao(row.id)}
                      >
                        Excluir
                      </Button>
                    ),
                  },
                ]
              : []),
          ]}
          rows={avalRows}
          emptyTitle="Nenhuma avaliação recebida"
          emptyDescription="As avaliações registradas aparecerão aqui."
        />
      </Card>
    </div>
  );
}
