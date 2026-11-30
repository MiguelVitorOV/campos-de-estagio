import { ApiError } from '../services/http.js';

export const TIPO_ATENDIMENTO_OPTIONS = [
  { value: 'AMBULATORIAL', label: 'Ambulatorial' },
  { value: 'PRONTO_ATENDIMENTO', label: 'Pronto atendimento' },
];

export function formatTipoAtendimento(valor) {
  if (valor === 'PRONTO_ATENDIMENTO') return 'Pronto atendimento';
  if (valor === 'AMBULATORIAL') return 'Ambulatorial';
  return valor ?? '—';
}

export function extractErrorMessage(error) {
  if (error instanceof ApiError) {
    const detalhes = Array.isArray(error.data?.detalhes)
      ? error.data.detalhes
          .map((item) =>
            item.campo ? `${item.campo}: ${item.mensagem}` : item.mensagem,
          )
          .join(' | ')
      : '';
    return detalhes ? `${error.message} (${detalhes})` : error.message;
  }
  return error?.message || 'Erro inesperado ao comunicar com a API.';
}
