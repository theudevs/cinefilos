import { request } from './http';

export type Filme = {
  id: number; titulo: string; sinopse: string; classificacao: string;
  duracao: number; elenco: string; genero: string; cartazUrl: string | null;
};
export type Sessao = {
  id: number; filmeId: number; horarioExibicao: string; diaExibicao: string;
  valorInteira: string; valorMeia: string;
  sala: { id: number; numero: number };
};
export type Poltrona = { id: number; codigo: string; salaId: number; disponivel: boolean };
export type Produto = {
  id: number; nome: string; tipo: 'ALIMENTO' | 'BEBIDA' | 'COMBO';
  ativo: boolean; imagemUrl: string | null; valorUnitario: string;
};
export type TipoIngresso = 'INTEIRA' | 'MEIA';
export type MetodoPagamento = 'PIX' | 'CARTAO_CREDITO' | 'CARTAO_DEBITO' | 'DINHEIRO';
export type PedidoPayload = {
  ingressos: Array<{ sessaoId: number; poltronaId: number; tipo: TipoIngresso }>;
  produtos: Array<{ produtoId: number; quantidade: number }>;
  metodoPagamento?: MetodoPagamento;
};
export type Cotacao = {
  ingressos: Array<{ sessaoId: number; poltronaId: number; tipo: TipoIngresso; valor: string }>;
  produtos: Array<{ produtoId: number; quantidade: number; valorUnitario: string; subtotal: string }>;
  valorTotal: string;
};
export type Pedido = {
  id: number; status: 'ABERTO' | 'PAGO' | 'CANCELADO'; valorTotal: string;
  metodoPagamento: MetodoPagamento | null; createdAt: string;
  ingressos: Array<{ id: number; tipo: TipoIngresso; valor: string; poltrona: Poltrona; sessao: Sessao & { filme: Filme } }>;
  produtos: Array<{ id: number; quantidade: number; valorUnitario: string; subtotal: string; produto: Produto }>;
};

export const catalogoApi = {
  filmes: () => request<Filme[]>('/filmes'),
  filme: (id: number) => request<Filme>(`/filmes/${id}`),
  sessao: (id: number) => request<Sessao>(`/sessoes/${id}`),
  sessoes: (filmeId: number) => request<Sessao[]>(`/sessoes?filmeId=${filmeId}&disponiveis=true`),
  poltronas: (sessaoId: number) => request<Poltrona[]>(`/sessoes/${sessaoId}/poltronas`),
  produtos: () => request<Produto[]>('/produtos?ativo=true'),
};

export const pedidosApi = {
  cotacao: (token: string, payload: PedidoPayload) => request<Cotacao>('/pedidos/cotacao', {
    method: 'POST', token, protected: true, body: payload,
  }),
  criar: (token: string, payload: PedidoPayload, finalizar: boolean) => request<Pedido>(
    finalizar ? '/pedidos/finalizar' : '/pedidos',
    { method: 'POST', token, protected: true, body: payload },
  ),
  listar: (token: string) => request<Pedido[]>('/pedidos', { token, protected: true }),
  pagar: (token: string, id: number) => request<Pedido>(`/pedidos/${id}/pagar`, { method: 'PATCH', token, protected: true }),
  cancelar: (token: string, id: number) => request<Pedido>(`/pedidos/${id}`, { method: 'DELETE', token, protected: true }),
};
