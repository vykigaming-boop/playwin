# Meta Click Tracker — projeto de estudo

Node.js 20 + Express. Sem banco de dados. Página intermediária transparente e redirecionamento HTTP 302, igual para todos os visitantes. Não há cloaking, detecção de bots, troca de destino por dispositivo ou envio de eventos à Meta.

## Localmente
Execute npm install e npm start. Defina ADMIN_KEY com uma chave aleatória longa; BRAND_NAME é opcional e o padrão é Marca Teste. PORT é lida do ambiente (3000 localmente). Deixe DESTINATION_URL vazia para testar /debug.

## Railway
1. Envie os arquivos à raiz de um repositório GitHub, preferencialmente privado.
2. No Railway, crie um projeto e escolha Deploy from GitHub repo; selecione o repositório e main.
3. Configure Variables: ADMIN_KEY (segredo aleatório), BRAND_NAME (Marca Teste) e DESTINATION_URL (deixe vazia para estudo). PORT é fornecida automaticamente. A aplicação escuta 0.0.0.0.
4. Railpack detecta Node.js 20 e npm start. Configure healthcheck /health.
5. Settings > Networking > Generate Domain. Abra o domínio HTTPS.
6. Execute o roteiro de testes.

Documentação: https://railway.com/guides/express

Sem um Volume no Railway, o arquivo de cliques se perde a cada deploy. Se precisar persistir, monte um Volume em /data; o servidor utiliza RAILWAY_VOLUME_MOUNT_PATH automaticamente. Use uma réplica. Os últimos 200 registros são restaurados na memória ao iniciar; o arquivo completo não tem rotação automática.

## Testes de estudo
A. Abra /?fbclid=TESTE123&utm_source=facebook&utm_campaign=estudo, clique em Continuar e confira no /debug o fbc no formato fb.1.<timestamp>.TESTE123, fbp, UTMs e click_id.
B. Abra /go?fbclid=TESTE456 diretamente, sem JavaScript; confira o fbc correspondente.
C. Repita com outro fbclid e confirme que o fbc muda, mesmo com cookies anteriores.
D. Abra /admin/clicks?key=SUA_CHAVE e confira os últimos 200 registros. Chave incorreta ou ausente retorna 401.
E. /health deve retornar {"ok":true}.
Execute npm test para validar as funções.

## Lista de domínios de exemplo (teste local)
Para testes unitários com dados fictícios, a validação aceita adicionalmente os hosts exatos example.com, example.org e example.net quando NODE_ENV=test e TEST_ALLOWED_HOSTS contém os hosts escolhidos. Essa exceção não funciona em ambientes Railway. O teste automatizado verifica a construção da URL sem enviar tráfego a esses domínios. Para testes HTTP completos, mantenha /debug. A regra de produção permanece inalterada.

## Regras e limitações
Cookies _fbc e _fbp por 90 dias, SameSite=Lax e Secure em HTTPS. Storage do navegador protegido com try/catch. Um fbc com fbclid diferente nunca é reutilizado. Parâmetros repetidos são mantidos, parâmetros fixos do destino têm prioridade, exceto fbc, fbp e click_id, que são reservados. IPv4 tem último octeto zerado, IPv6 é reduzido a /48. Validação do destino aceita somente HTTPS com hostname terminando em .bet.br, sem credenciais; isso não comprova autorização vigente. Destino inválido usa /debug. CSS --accent configura a cor.

Protótipo exclusivamente para dados fictícios. Não veicule anúncios reais sem verificar autorização, políticas da Meta, regras publicitárias, LGPD, avisos de privacidade e consentimento quando aplicável. A faixa 18+ não verifica idade, e /go direto não exibe a faixa. Identificadores e parâmetros podem constituir dados pessoais mesmo com IP reduzido. Não envie informações pessoais ou credenciais em URLs. ADMIN_KEY em query pode aparecer em logs/histórico; para produção, use autenticação por cabeçalho ou sessão e controles de acesso e abuso. Não versione segredos nem clicks.jsonl. Configure retenção antes de uso real.
