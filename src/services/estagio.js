import { api, authApi } from './api.js';

function withQuery(path, params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export function login(email, senha) {
  return api('/auth/login', {
    method: 'POST',
    json: { email, senha },
  });
}

export function getHealth({ signal } = {}) {
  return api('/health', { signal });
}

export function getVersion({ signal } = {}) {
  return api('/version', { signal });
}

export function listarMunicipios({ signal } = {}) {
  return authApi('/municipios', { signal });
}

export function listarEspecialidades({ signal } = {}) {
  return authApi('/especialidades', { signal });
}

export function listarCampos({ municipioId, instituicaoId, signal } = {}) {
  return authApi(withQuery('/campos', { municipioId, instituicaoId }), {
    signal,
  });
}

export function buscarCampo(id, { signal } = {}) {
  return authApi(`/campos/${encodeURIComponent(id)}`, { signal });
}

export function criarCampo(payload) {
  return authApi('/campos', { method: 'POST', json: payload });
}

export function atualizarCampo(id, payload) {
  return authApi(`/campos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    json: payload,
  });
}

export function excluirCampo(id) {
  return authApi(`/campos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function listarConsultorios({ campoId, signal } = {}) {
  return authApi(withQuery('/consultorios', { campoId }), { signal });
}

export function consultarOcupacaoConsultorio(id, { signal } = {}) {
  return authApi(`/consultorios/${encodeURIComponent(id)}/ocupacao`, {
    signal,
  });
}

export function criarConsultorio(payload) {
  return authApi('/consultorios', { method: 'POST', json: payload });
}

export function atualizarConsultorio(id, payload) {
  return authApi(`/consultorios/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    json: payload,
  });
}

export function excluirConsultorio(id) {
  return authApi(`/consultorios/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function listarAlunos({
  instituicaoId,
  disciplinaId,
  status,
  signal,
} = {}) {
  return authApi(
    withQuery('/alunos', { instituicaoId, disciplinaId, status }),
    { signal },
  );
}

export function criarAluno(payload) {
  return authApi('/alunos', { method: 'POST', json: payload });
}

export function atualizarAluno(id, payload) {
  return authApi(`/alunos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    json: payload,
  });
}

export function excluirAluno(id) {
  return authApi(`/alunos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function listarAlocacoes({ alunoId, consultorioId, signal } = {}) {
  return authApi(withQuery('/alocacoes', { alunoId, consultorioId }), {
    signal,
  });
}

export function criarAlocacao(payload) {
  return authApi('/alocacoes', { method: 'POST', json: payload });
}

export function excluirAlocacao(id) {
  return authApi(`/alocacoes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function listarFaixas({
  especialidadeId,
  tipoAtendimento,
  signal,
} = {}) {
  return authApi(withQuery('/faixas', { especialidadeId, tipoAtendimento }), {
    signal,
  });
}

export function atualizarFaixa(id, payload) {
  return authApi(`/faixas/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    json: payload,
  });
}

export function criarImportacao(linhas) {
  return authApi('/importacoes', {
    method: 'POST',
    json: { linhas },
  });
}

export function buscarImportacao(id, { signal } = {}) {
  return authApi(`/importacoes/${encodeURIComponent(id)}`, { signal });
}

export function confirmarImportacao(id) {
  return authApi(`/importacoes/${encodeURIComponent(id)}/confirmar`, {
    method: 'POST',
  });
}

export function listarPreceptores({ campoId, especialidadeId, signal } = {}) {
  return authApi(withQuery('/preceptores', { campoId, especialidadeId }), {
    signal,
  });
}

export function buscarPreceptor(id, { signal } = {}) {
  return authApi(`/preceptores/${encodeURIComponent(id)}`, { signal });
}

export function criarPreceptor(payload) {
  return authApi('/preceptores', { method: 'POST', json: payload });
}

export function atualizarPreceptor(id, payload) {
  return authApi(`/preceptores/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    json: payload,
  });
}

export function excluirPreceptor(id) {
  return authApi(`/preceptores/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function listarAvaliacoes({
  alunoId,
  instituicaoId,
  campoId,
  preceptorId,
  data,
  signal,
} = {}) {
  return authApi(
    withQuery('/avaliacoes', {
      alunoId,
      instituicaoId,
      campoId,
      preceptorId,
      data,
    }),
    { signal },
  );
}

export function criarAvaliacao(payload) {
  return authApi('/avaliacoes', { method: 'POST', json: payload });
}

export function excluirAvaliacao(id) {
  return authApi(`/avaliacoes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function listarCriterios({ nome, signal } = {}) {
  return authApi(withQuery('/criterios', { nome }), { signal });
}

export function criarCriterio(payload) {
  return authApi('/criterios', { method: 'POST', json: payload });
}

export function atualizarCriterio(id, payload) {
  return authApi(`/criterios/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    json: payload,
  });
}

export function excluirCriterio(id) {
  return authApi(`/criterios/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
