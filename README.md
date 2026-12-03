# ⚽ IC Sports — Catálogo & E-commerce de Camisas de Futebol

Catálogo profissional de camisas de time para a loja **IC Sports** (Ítalo Cauan), com pedidos e conversão direta via WhatsApp, suporte a planilha Google Sheets ou arquivo local `products.json`, banners promocionais e cálculo de horário de atendimento em tempo real.

---

## 🚀 Como Rodar o Projeto Localmente

1. Abra o terminal na pasta do projeto:
```bash
cd catalogo-camisas
```

2. Instale as dependências (caso seja a primeira vez):
```bash
npm install
```

3. Inicie o servidor local:
```bash
npm run dev
```

4. Acesse no navegador:
👉 **http://localhost:3000**

---

## 📱 1. Como Trocar o Número do WhatsApp e Dados da Loja

Abra o arquivo [`src/config/loja.ts`](src/config/loja.ts) e edite os campos:

```typescript
export const lojaConfig = {
  nomeLoja: "IC Sports",
  responsavel: "Ítalo Cauan",
  whatsapp: "5581999999999", // Coloque o número com DDI e DDD (apenas números)
  instagram: "@icsports.oficial", // Seu @ no Instagram
  fusoHorario: "America/Fortaleza",
  ...
};
```

* O botão **"Comprar no WhatsApp"** em cada produto gera automaticamente a mensagem:
  > *"Olá! Quero a camisa [Nome], versão [Torcedor/Jogador], tamanho [M] por R$ [Preço]. Ela está disponível?"*

---

## 📊 2. Como Usar a Planilha do Google Sheets

Você pode gerenciar todos os produtos e estoques diretamente pelo Google Sheets, sem precisar tocar no código. Configure as URLs CSV publicadas em `src/config/loja.ts` para identificar as abas e manter uma fonte alternativa de leitura.

### Estrutura das Colunas da Planilha (exatamente nesta ordem):
1. `id` (ex: 1, 2, 3...)
2. `nome` (ex: Camisa Real Madrid Home 24/25)
3. `time` (ex: Real Madrid)
4. `liga` (ex: La Liga)
5. `categoria` (torcedor, jogador, retro, infantil)
6. `temporada` (ex: 2024/25)
7. `preco` (ex: 329.90 ou 329,90)
8. `preco_promocional` (ex: 289.90 ou deixe em branco se não houver promoção)
9. `tamanhos_disponiveis` (ex: P,M,G,GG,XG)
10. `quantidade_em_estoque_por_tamanho` (ex: P:2,M:4,G:3,GG:1,XG:0)
11. `imagens` (links diretos das fotos separados por vírgula)
12. `destaque` (sim ou nao)
13. `ativo` (sim ou nao — se colocar "nao", a camisa não aparece no site)

### Passo a passo para publicar a planilha:
1. Crie ou importe a planilha no Google Sheets (use o arquivo de modelo `planilha-exemplo.csv` na raiz do projeto como base).
2. No menu do Google Sheets, clique em:
   * **Arquivo** → **Compartilhar** → **Publicar na Web**.
3. Na janela que abrir:
   * Em vez de *"Página da Web"*, selecione **"Valores separados por vírgula (.csv)"**.
4. Clique em **Publicar** e copie o link gerado.
5. Cole o link no arquivo [`src/config/loja.ts`](src/config/loja.ts):
```typescript
planilhaCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-SEU-LINK/pub?output=csv",
```
* O CSV é usado como fonte alternativa caso a API do Google Sheets não esteja disponível. Com a integração administrativa configurada abaixo, o catálogo lê a planilha diretamente e atualiza o cache em até 30 segundos. Se a leitura online falhar, o site tenta os CSVs e depois usa o arquivo [`src/data/products.json`](src/data/products.json).

---

## 🔐 3. Painel de Administração do Estoque

Acesse `/admin` para consultar todas as camisas, pesquisar e filtrar por planilha/aba, status, time, liga, categoria ou nível de estoque. Também é possível definir o estoque total de cada tamanho (inclusive `0`), inativar camisas individualmente ou usar **Inativar todas** para remover todas as ativas do catálogo de uma vez. A ação em lote pede confirmação e mantém os estoques. As alterações são gravadas diretamente nas mesmas abas do Google Sheets usadas pelo catálogo.

Como o CSV publicado na web permite leitura, mas não escrita, o painel usa a API do Google Sheets no servidor:

1. No Google Cloud, habilite a **Google Sheets API** e crie uma conta de serviço.
2. Compartilhe a planilha com o e-mail da conta de serviço e dê permissão de **Editor**.
3. Configure estas variáveis no `.env.local` (desenvolvimento) e também no ambiente do deploy:

```env
ADMIN_PASSWORD=uma-senha-forte-com-pelo-menos-12-caracteres
ADMIN_SESSION_SECRET=uma-chave-aleatoria-com-pelo-menos-32-caracteres
GOOGLE_SERVICE_ACCOUNT_EMAIL=conta-de-servico@projeto.iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nSUA_CHAVE\n-----END PRIVATE KEY-----\n"
GOOGLE_SHEETS_SPREADSHEET_ID=ID_DA_PLANILHA_EDITAVEL
```

O `GOOGLE_SHEETS_SPREADSHEET_ID` é o trecho da URL **editável** da planilha entre `/spreadsheets/d/` e `/edit` (não é o ID do link CSV publicado). Exemplo: em `https://docs.google.com/spreadsheets/d/1AbC...XyZ/edit#gid=0`, copie apenas `1AbC...XyZ`. Mantenha as credenciais apenas em variáveis de ambiente; não as coloque no código nem as compartilhe.

Gere uma chave de sessão aleatória com `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. A sessão do painel expira após 12 horas. Depois de configurar, abra `/admin` e entre com `ADMIN_PASSWORD`.

---

## 🖼️ 4. Como Trocar a Logo e as Imagens

* **Logo**: Salve a sua logo oficial como arquivo PNG de fundo transparente com o nome `logo.png` na pasta [`public/logo.png`](public/).
* Se não houver arquivo `logo.png`, o site exibe o logotipo estilizado em tipografia bold e itálica nas cores da marca.

---

## 🏷️ 5. Como Alterar os Banners de Promoção ("Pague 3 Leve 5")

Os banners rotativos da página inicial podem ser modificados a qualquer momento no arquivo [`src/data/promos.json`](src/data/promos.json):

```json
[
  {
    "id": 1,
    "titulo": "SUPER PROMOÇÃO DE MANTO",
    "subtitulo": "PAGUE 3, LEVE 5 CAMISAS",
    "descricao": "Válido para camisas modelo Torcedor e Jogador de qualquer liga.",
    "tag": "OFERTA POR TEMPO LIMITADO",
    "ctaTexto": "Aproveitar no WhatsApp",
    "ctaLink": "#mais-vendidos",
    "corFundo": "from-[#D10000] via-[#900000] to-[#0A0A0A]"
  }
]
```

---

## 🎨 6. Paleta de Cores e Tipografia

* **Vermelho de destaque**: `#D10000`
* **Preto**: `#0A0A0A`
* **Branco**: `#FFFFFF`
* **Cinza claro de fundo**: `#F4F4F4`
* Para alterar as cores globais, edite as variáveis no início de [`src/app/globals.css`](src/app/globals.css).

---

## 🚢 7. Como Publicar na Vercel (Deploy)

1. Crie uma conta gratuita em [vercel.com](https://vercel.com).
2. Suba o projeto para um repositório no seu GitHub.
3. Na Vercel, clique em **"Add New"** → **"Project"** e selecione o repositório.
4. A Vercel detectará automaticamente que é um projeto **Next.js**.
5. Clique em **"Deploy"**. Em menos de 2 minutos seu catálogo estará no ar com HTTPS gratuito e domínio próprio!
