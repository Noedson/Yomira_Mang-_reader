import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal:8080';

export const options = {
  stages: [
    { duration: '10s', target: 200 },   // Aquecimento pesado
    { duration: '20s', target: 500 },   // Estresse alto
    { duration: '20s', target: 1000 },  // Ponto de ruptura (1000 VUs simultâneos!)
    { duration: '10s', target: 0 },     // Recuperação
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],     // Queremos ver quando a taxa de erro passa de 5%
    http_req_duration: ['p(95)<1000'],  // Queremos ver quando o p95 passa de 1s
  },
};

// Executa 1 vez antes da carga: cria usuário de teste e obtém JWT real
export function setup() {
  const email = `stress.${Date.now()}@yomira.com`;
  const senha = 'SenhaStress123!';

  http.post(
    `${BASE_URL}/api/v1/identidade/usuario`,
    JSON.stringify({ nomeExibicao: 'Stress User', email, senha }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  const loginRes = http.post(
    `${BASE_URL}/api/v1/identidade/usuario/login`,
    JSON.stringify({ email, senha }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  const body = loginRes.json();
  if (!body || !body.accessToken) {
    throw new Error(`Falha no login do setup: status=${loginRes.status} body=${loginRes.body}`);
  }

  return { token: body.accessToken };
}

export default function (data) {
  const authHeaders = {
    headers: { Authorization: `Bearer ${data.token}` },
  };

  // 1. Vitrine Pública (PostgreSQL + Paginação)
  const resCatalogo = http.get(`${BASE_URL}/api/v1/catalogo/obras`);
  check(resCatalogo, { 'catalogo 200': (r) => r.status === 200 });

  // 2. Perfil Autenticado (JWT + FiltroAutenticacaoJwt + FiltroModoPlataforma)
  const resPerfil = http.get(`${BASE_URL}/api/v1/identidade/usuario/meuPerfil`, authHeaders);
  check(resPerfil, { 'perfil 200': (r) => r.status === 200 });

  // 3. Notificações Autenticadas
  const resNotif = http.get(`${BASE_URL}/api/v1/notificacoes`, authHeaders);
  check(resNotif, { 'notificacoes 200': (r) => r.status === 200 });

  // Pausa mínima de 100ms para gerar pressão real sem travar a placa de rede local
  sleep(0.1);
}
