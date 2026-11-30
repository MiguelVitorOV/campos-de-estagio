import { useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { Field, TextareaField } from '../../components/ui/Field.jsx';
import Notice from '../../components/ui/Notice.jsx';
import { importErrorCodes } from '../../constants/preview.js';
import { useAuth } from '../../hooks/useAuth.js';
import {
  buscarImportacao,
  confirmarImportacao,
  criarImportacao,
} from '../../services/estagio.js';
import { extractErrorMessage } from '../../utils/formatters.js';

const lineColumns = [
  { key: 'posicao', label: 'Posição' },
  {
    key: 'situacao',
    label: 'Situação',
    render: (row) => (
      <span
        className={`status-pill ${
          row.situacao === 'VALIDA'
            ? 'status-pill--ideal'
            : 'status-pill--inaceitavel'
        }`}
      >
        {row.situacao}
      </span>
    ),
  },
  {
    key: 'erros',
    label: 'Erros',
    render: (row) => (row.erros?.length ? row.erros.join(', ') : '—'),
  },
];

const errorColumns = [
  { key: 'id', label: 'Código' },
  { key: 'explicacao', label: 'Significado' },
];

const EXEMPLO_MISTO = [
  {
    campo: 'UBS Central Demo',
    endereco: 'Rua Principal, 100',
    classificacao: 'UBS',
    municipio: 'Muriaé',
    consultorio: 1,
    especialidade: 'Pediatria',
    capacidadeMin: 1,
    capacidadeMax: 2,
    tipoAtendimento: 'AMBULATORIAL',
  },
  {
    campo: 'U.B.S.   Central Demo',
    endereco: 'Rua Principal, 100',
    classificacao: 'UBS',
    municipio: 'Muriaé',
    consultorio: 1,
    especialidade: 'Pediatria',
    capacidadeMin: 1,
    capacidadeMax: 2,
  },
  {
    campo: 'Hospital Inexistente',
    endereco: '',
    classificacao: 'Hospital',
    municipio: 'Cidade Desconhecida',
    consultorio: 2,
    especialidade: 'Cirurgia',
    capacidadeMin: 3,
    capacidadeMax: 1,
  },
];

function parseCsvToLinhas(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV precisa ter cabeçalho e ao menos uma linha.');
  }
  const delimiter = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(delimiter).map((h) => h.trim());
  const numericFields = new Set([
    'consultorio',
    'capacidadeMin',
    'capacidadeMax',
  ]);
  return lines.slice(1).map((line) => {
    const values = line.split(delimiter).map((v) => v.trim());
    const obj = {};
    headers.forEach((header, index) => {
      const raw = values[index] ?? '';
      if (
        numericFields.has(header) &&
        raw !== '' &&
        !Number.isNaN(Number(raw))
      ) {
        obj[header] = Number(raw);
      } else if (raw !== '') {
        obj[header] = raw;
      }
    });
    return obj;
  });
}

function parseInputLinhas(rawText) {
  const parsed = JSON.parse(rawText);
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.linhas)) return parsed.linhas;
  throw new Error('Informe um array JSON ou um objeto com a chave "linhas".');
}

export default function ImportacoesPage() {
  const { isAdmin } = useAuth();
  const [payloadText, setPayloadText] = useState(
    JSON.stringify({ linhas: EXEMPLO_MISTO }, null, 2),
  );
  const [consultaId, setConsultaId] = useState('');
  const [importacao, setImportacao] = useState(null);
  const [confirmacao, setConfirmacao] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isAdmin) {
    return (
      <div className="stack">
        <Notice tone="warning">
          As rotas de importação (<code>/importacoes</code>) são restritas ao
          perfil <strong>ADMIN</strong>.
        </Notice>
      </div>
    );
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const content = await file.text();
      if (file.name.toLowerCase().endsWith('.csv')) {
        const linhas = parseCsvToLinhas(content);
        setPayloadText(JSON.stringify({ linhas }, null, 2));
      } else {
        const linhas = parseInputLinhas(content);
        setPayloadText(JSON.stringify({ linhas }, null, 2));
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function handleEnviarLote() {
    setSubmitting(true);
    setError('');
    setConfirmacao(null);
    try {
      const linhas = parseInputLinhas(payloadText);
      const criada = await criarImportacao(linhas);
      const detalhe = await buscarImportacao(criada.id);
      setImportacao(detalhe);
      setConsultaId(String(criada.id));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBuscarLote(event) {
    event.preventDefault();
    if (!consultaId.trim()) return;
    setSubmitting(true);
    setError('');
    setConfirmacao(null);
    try {
      const detalhe = await buscarImportacao(consultaId.trim());
      setImportacao(detalhe);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmar() {
    if (!importacao) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await confirmarImportacao(importacao.id);
      setConfirmacao(res);
      const detalhe = await buscarImportacao(importacao.id);
      setImportacao(detalhe);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const lineRows = (importacao?.linhas ?? []).map((linha) => ({
    ...linha,
    id: linha.posicao,
  }));

  return (
    <div className="stack">
      <Notice>
        A importação acontece em etapas: o lote é enviado e fica pendente de
        confirmação, as linhas são revisadas e nada é gravado até a confirmação.
      </Notice>

      {error && <Notice tone="error">{error}</Notice>}

      {confirmacao && (
        <Notice tone="success">
          <strong>Importação #{importacao?.id} confirmada:</strong>{' '}
          {confirmacao.camposCriados} campo(s) criado(s),{' '}
          {confirmacao.consultoriosCriados} consultório(s) criado(s) e{' '}
          {confirmacao.linhasIgnoradas} linha(s) ignorada(s).
        </Notice>
      )}

      <div className="two-columns">
        <Card
          title="1. Enviar lote"
          description="Envie JSON ({ linhas }) ou importe um arquivo .json / .csv."
          action={
            <div className="table-actions">
              <Button
                variant="secondary"
                onClick={() =>
                  setPayloadText(
                    JSON.stringify({ linhas: EXEMPLO_MISTO }, null, 2),
                  )
                }
              >
                Carregar exemplo
              </Button>
              <Button onClick={handleEnviarLote} disabled={submitting}>
                {submitting ? 'Enviando...' : 'Enviar lote'}
              </Button>
            </div>
          }
        >
          <div className="stack">
            <Field
              label="Arquivo (.json ou .csv)"
              type="file"
              accept=".json,.csv"
              onChange={handleFileChange}
            />
            <TextareaField
              label="Payload JSON"
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
            />
          </div>
        </Card>

        <Card
          title="3. Consultar ou Confirmar"
          description="Revise pelo ID da importação ou confirme as linhas válidas em transação."
          action={
            <Button
              onClick={handleConfirmar}
              disabled={
                submitting || !importacao || importacao.status === 'CONFIRMADA'
              }
            >
              Confirmar importação
            </Button>
          }
        >
          <div className="stack">
            <form className="form-grid" onSubmit={handleBuscarLote}>
              <Field
                label="Consultar importação por ID"
                type="number"
                min="1"
                value={consultaId}
                onChange={(e) => setConsultaId(e.target.value)}
              />
              <Button type="submit" variant="secondary" disabled={submitting}>
                Buscar lote
              </Button>
            </form>

            {importacao ? (
              <div className="notice">
                <strong>Importação #{importacao.id}</strong> — Status:{' '}
                <code>{importacao.status}</code> · Total: {importacao.total} ·
                Válidas: {importacao.validas} · Inválidas:{' '}
                {importacao.invalidas}
              </div>
            ) : (
              <p className="muted">
                Envie um lote ao lado ou informe um ID para revisar e confirmar.
              </p>
            )}
          </div>
        </Card>
      </div>

      <Card
        title="2. Revisar linhas"
        description="Cada linha aparece como válida ou inválida, com seus códigos de erro."
      >
        <DataTable
          caption="Linhas do lote importado"
          columns={lineColumns}
          rows={lineRows}
          emptyTitle="Nenhum lote enviado"
          emptyDescription="Depois de enviar um lote, a situação de cada linha aparecerá aqui."
        />
      </Card>

      <Card
        title="Códigos de erro"
        description="Motivos pelos quais uma linha é marcada como inválida."
      >
        <DataTable
          caption="Códigos de erro da importação"
          columns={errorColumns}
          rows={importErrorCodes}
        />
      </Card>
    </div>
  );
}
