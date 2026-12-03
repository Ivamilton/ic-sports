export const lojaConfig = {
  nomeLoja: "IF Moda Esportiva",
  subtitulo: "Moda Esportiva",
  responsavel: "Ítalo Cauan",
  // Coloque o número do WhatsApp da loja (apenas números com DDI + DDD)
  whatsapp: "5588988453522", 
  instagram: "@iflegacy.oficial",
  email: "contato@iflegacy.com.br",
  cidade: "Recife - PE",
  fusoHorario: "America/Fortaleza",
  horarioAtendimento: {
    semana: "Segunda a Sexta das 09:00 às 19:00",
    sabado: "Sábado das 09:00 às 14:00",
    domingo: "Domingo fechado (pedidos recebidos serão respondidos na segunda)",
    horaAberturaSemana: 9,
    horaFechamentoSemana: 19,
    horaAberturaSabado: 9,
    horaFechamentoSabado: 14,
  },
  formasPagamento: [
    "Pix",
    "Cartão de Crédito em até 12x",
    "Pagamento na Entrega (a combinar)"
  ],
  prazoEntrega: "Pronta Entrega: entrega em até 24h na cidade e regiões vizinhas. Encomendas: 10 a 20 dias úteis.",
  // Se quiser sincronizar com o Google Sheets, coloque a URL CSV publicada aqui:
  // Fornecedor wb
  planilhaCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vRyxkPoVi_ZiiQlNpPceclmqsnuNy-wroeYmfrKX2KAyyxv-sOnA7_gmHf1b5JmJUwDctg_WG2j3Xxq/pub?gid=776670027&single=true&output=csv",
  // Abas extras da mesma planilha (ou outros fornecedores com as mesmas colunas):
  planilhasExtrasCsvUrls: [
    // Fornecedor vet
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRyxkPoVi_ZiiQlNpPceclmqsnuNy-wroeYmfrKX2KAyyxv-sOnA7_gmHf1b5JmJUwDctg_WG2j3Xxq/pub?gid=379838324&single=true&output=csv",
    // Linha Nacional
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRyxkPoVi_ZiiQlNpPceclmqsnuNy-wroeYmfrKX2KAyyxv-sOnA7_gmHf1b5JmJUwDctg_WG2j3Xxq/pub?gid=648763426&single=true&output=csv",
  ],
};
