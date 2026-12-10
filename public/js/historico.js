let movimentacoes = [];
let itensEstoque = [];

const listaEntradas = document.getElementById("lista-entradas");
const listaSaidas = document.getElementById("lista-saidas");
const buscaEntradas = document.getElementById("busca-entradas");
const buscaSaidas = document.getElementById("busca-saidas");
const dataInicialEntradas = document.getElementById("data-inicial-entradas");
const dataFinalEntradas = document.getElementById("data-final-entradas");
const dataInicialSaidas = document.getElementById("data-inicial-saidas");
const dataFinalSaidas = document.getElementById("data-final-saidas");
const contadorEntradas = document.getElementById("contador-entradas");
const contadorSaidas = document.getElementById("contador-saidas");
const exportarTipo = document.getElementById("exportar-tipo");
const exportarFormato = document.getElementById("exportar-formato");
const btnExportar = document.getElementById("btn-exportar");
const btnAbaixoMinimo = document.getElementById("btn-abaixo-minimo");
let filtroAbaixoMinimo = false;
const listaDevolucoes = document.getElementById("lista-devolucoes");
const buscaDevolucoes = document.getElementById("busca-devolucoes");
const dataInicialDevolucoes = document.getElementById("data-inicial-devolucoes");
const dataFinalDevolucoes = document.getElementById("data-final-devolucoes");
const contadorDevolucoes = document.getElementById("contador-devolucoes");

function normalizarTexto(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatarData(data) {
  if (!data) return "—";

  const valor = String(data).replace(" ", "T");
  const objeto = new Date(valor);

  if (Number.isNaN(objeto.getTime())) {
    return data;
  }

  return objeto.toLocaleString("pt-BR");
}

function formatarDataArquivo(data) {
  if (!data) return "";

  const objeto = new Date(String(data).replace(" ", "T"));

  if (Number.isNaN(objeto.getTime())) {
    return "";
  }

  const dia = String(objeto.getDate()).padStart(2, "0");
  const mes = String(objeto.getMonth() + 1).padStart(2, "0");
  const ano = objeto.getFullYear();

  return `${ano}-${mes}-${dia}`;
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function criarCelula(texto, classe = "") {
  const td = document.createElement("td");

  if (classe) {
    td.className = classe;
  }

  td.textContent = texto;

  return td;
}

function mostrarEstadoVazio(lista, colunas, titulo, descricao) {
  lista.innerHTML = "";

  const tr = document.createElement("tr");
  const td = document.createElement("td");

  td.colSpan = colunas;
  td.className = "empty-state";

  const icone = document.createElement("div");
  icone.className = "empty-state-icon";
  icone.textContent = "↻";

  const tituloElemento = document.createElement("strong");
  tituloElemento.textContent = titulo;

  const descricaoElemento = document.createElement("p");
  descricaoElemento.textContent = descricao;

  td.appendChild(icone);
  td.appendChild(tituloElemento);
  td.appendChild(descricaoElemento);

  tr.appendChild(td);
  lista.appendChild(tr);
}

function dentroDoPeriodo(movimentacao, dataInicial, dataFinal) {
  const data = formatarDataArquivo(movimentacao.data_hora);

  if (!data) {
    return false;
  }

  if (dataInicial && data < dataInicial) {
    return false;
  }

  if (dataFinal && data > dataFinal) {
    return false;
  }

  return true;
}

// Estoque atual e mínimo do item, para o filtro "Abaixo do mínimo".
function enriquecerMovimentacoes() {
  const porPn = new Map(itensEstoque.map((item) => [item.pn, item]));

  movimentacoes = movimentacoes.map((movimentacao) => {
    const item = porPn.get(movimentacao.pn);
    const minimo = Number(item?.min || 0);

    return {
      ...movimentacao,
      estoque_atual: item ? Number(item.quantidade) : null,
      minimo_atual: minimo > 0 ? minimo : null,
    };
  });
}

// Uma linha na ordem das colunas da tabela, do Excel e do PDF.
// VALOR UNIT é o valor do item no momento da movimentação.
function linhaMovimentacao(item, comMinimo = false) {
  const quantidade = Number(item.quantidade || 0);
  const valorUnitario = Number(item.custo || 0);

  return {
    "DATA E HORA": formatarData(item.data_hora),
    ITEM: item.nome || "",
    PN: item.pn || "",
    QTD: quantidade,
    "VALOR UNIT": valorUnitario,
    "VALOR TOTAL": quantidade * valorUnitario,
    ...(comMinimo ? { ESTOQUE: item.estoque_atual, "MÍN": item.minimo_atual } : {}),
  };
}

function linhaTexto(item, comMinimo = false) {
  return Object.entries(linhaMovimentacao(item, comMinimo)).map(([coluna, valor]) => {
    if (coluna === "VALOR UNIT" || coluna === "VALOR TOTAL") return formatarMoeda(valor);
    if (typeof valor === "number") return valor.toLocaleString("pt-BR");
    return valor || "—";
  });
}

function renderizarLista(lista, destino, comMinimo = false) {
  destino.innerHTML = "";

  lista.forEach((item) => {
    const tr = document.createElement("tr");
    const textos = linhaTexto(item, comMinimo);
    const devolvido = Number(item.devolvido || 0);

    if (item.tipo === "saida" && devolvido) {
      textos[3] += ` (${devolvido} devolvida${devolvido > 1 ? "s" : ""})`;
    }

    textos.forEach((texto, indice) => {
      tr.appendChild(criarCelula(texto, indice >= 3 ? "text-right" : ""));
    });

    destino.appendChild(tr);
  });
}

function filtrarPorTipo(tipo, busca, dataInicial, dataFinal) {
  const termo = normalizarTexto(busca.value);

  return movimentacoes.filter(
    (item) =>
      item.tipo === tipo &&
      (!termo || [item.pn, item.nome].some((campo) => normalizarTexto(campo).includes(termo))) &&
      dentroDoPeriodo(item, dataInicial.value, dataFinal.value),
  );
}

function obterEntradasFiltradas() {
  return filtrarPorTipo("entrada", buscaEntradas, dataInicialEntradas, dataFinalEntradas);
}

function obterDevolucoesFiltradas() {
  return filtrarPorTipo("devolucao", buscaDevolucoes, dataInicialDevolucoes, dataFinalDevolucoes);
}

function obterSaidasFiltradas() {
  const saidas = filtrarPorTipo("saida", buscaSaidas, dataInicialSaidas, dataFinalSaidas);

  if (!filtroAbaixoMinimo) {
    return saidas;
  }

  // Lista de compras: uma linha por item, com a saída mais recente.
  const vistos = new Set();

  return saidas.filter((item) => {
    if (
      item.minimo_atual === null ||
      item.estoque_atual >= item.minimo_atual ||
      vistos.has(item.pn)
    ) {
      return false;
    }

    vistos.add(item.pn);

    return true;
  });
}

function contar(lista, singular, plural) {
  return lista.length === 1 ? `1 ${singular}` : `${lista.length} ${plural}`;
}

function filtrarEntradas() {
  const lista = obterEntradasFiltradas();

  contadorEntradas.textContent = contar(lista, "entrada encontrada", "entradas encontradas");

  if (!lista.length) {
    return mostrarEstadoVazio(listaEntradas, 6, "Nenhuma entrada encontrada", "As entradas registradas aparecerão aqui.");
  }

  renderizarLista(lista, listaEntradas);
}

function filtrarSaidas() {
  const lista = obterSaidasFiltradas();

  contadorSaidas.textContent = filtroAbaixoMinimo
    ? contar(lista, "item abaixo do mínimo", "itens abaixo do mínimo")
    : contar(lista, "saída encontrada", "saídas encontradas");

  if (!lista.length) {
    return mostrarEstadoVazio(
      listaSaidas,
      filtroAbaixoMinimo ? 8 : 6,
      filtroAbaixoMinimo ? "Nenhum item abaixo do mínimo" : "Nenhuma saída encontrada",
      filtroAbaixoMinimo
        ? "Nenhum item retirado neste filtro precisa de compra."
        : "As saídas registradas aparecerão aqui.",
    );
  }

  renderizarLista(lista, listaSaidas, filtroAbaixoMinimo);
}

function filtrarDevolucoes() {
  const lista = obterDevolucoesFiltradas();

  contadorDevolucoes.textContent = contar(lista, "devolução encontrada", "devoluções encontradas");

  if (!lista.length) {
    return mostrarEstadoVazio(listaDevolucoes, 6, "Nenhuma devolução encontrada", "As devoluções registradas aparecerão aqui.");
  }

  renderizarLista(lista, listaDevolucoes);
}

function alternarAbaixoMinimo() {
  filtroAbaixoMinimo = !filtroAbaixoMinimo;

  btnAbaixoMinimo.setAttribute("aria-pressed", String(filtroAbaixoMinimo));
  btnAbaixoMinimo.textContent = filtroAbaixoMinimo
    ? "Mostrar todas as saídas"
    : "Abaixo do mínimo";

  document.querySelectorAll(".coluna-minimo").forEach((coluna) => {
    coluna.hidden = !filtroAbaixoMinimo;
  });

  if (filtroAbaixoMinimo) {
    exportarTipo.value = "saida";
  }

  filtrarSaidas();
}

function obterNomeArquivo(tipo, formato) {
  const data = new Date();

  const ano = data.getFullYear();

  const mes = String(data.getMonth() + 1).padStart(2, "0");

  const dia = String(data.getDate()).padStart(2, "0");

  return `historico-${tipo}-${ano}-${mes}-${dia}.${formato}`;
}

function gerarExcel(tipo, lista) {
  if (typeof XLSX === "undefined") {
    alert(
      "A biblioteca de Excel não foi carregada. Verifique sua conexão com a internet.",
    );

    return;
  }

  const comMinimo = tipo === "saida" && filtroAbaixoMinimo;
  const worksheet = XLSX.utils.json_to_sheet(lista.map((item) => linhaMovimentacao(item, comMinimo)));
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    { entrada: "Entradas", saida: "Saidas", devolucao: "Devolucoes" }[tipo],
  );

  XLSX.writeFile(workbook, obterNomeArquivo(tipo, "xlsx"));
}

function removerAcentos(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function gerarPDF(tipo, lista) {
  if (
    typeof window.jspdf === "undefined" ||
    typeof window.jspdf.jsPDF !== "function"
  ) {
    alert(
      "A biblioteca jsPDF não foi carregada. Verifique os arquivos da pasta vendor.",
    );

    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  if (typeof doc.autoTable !== "function") {
    alert("O módulo de tabelas do PDF não foi carregado corretamente.");

    return;
  }

  const comMinimo = tipo === "saida" && filtroAbaixoMinimo;

  const titulo = comMinimo
    ? "Itens abaixo do estoque mínimo"
    : {
        entrada: "Histórico de Entradas",
        saida: "Histórico de Saídas",
        devolucao: "Histórico de Devoluções",
      }[tipo];

  doc.setFontSize(16);
  doc.text(removerAcentos(titulo), 14, 15);

  doc.setFontSize(9);
  doc.text(removerAcentos(`Gerado em ${new Date().toLocaleString("pt-BR")}`), 14, 21);

  doc.autoTable({
    head: [Object.keys(linhaMovimentacao({}, comMinimo)).map(removerAcentos)],
    body: lista.map((item) => linhaTexto(item, comMinimo).map(removerAcentos)),
    startY: 27,
    styles: { fontSize: 7, cellPadding: 1.8 },
    headStyles: { fontSize: 7 },
    margin: { left: 8, right: 8 },
  });

  doc.save(obterNomeArquivo(tipo, "pdf"));
}

function desenharCabecalhoNota(doc, numeroDocumento, data, tituloDocumento) {
  doc.setDrawColor(0);
  doc.setLineWidth(0.5);

  doc.rect(10, 10, 190, 24);

  doc.setFontSize(20);
  doc.setFont(undefined, "bold");

  doc.text("ALMOX", 14, 20);

  doc.setFontSize(9);
  doc.setFont(undefined, "normal");

  doc.text("CONTROLE DE ALMOXARIFADO", 14, 27);

  doc.setFontSize(7);

  doc.text(tituloDocumento, 145, 17);

  doc.setFontSize(12);
  doc.setFont(undefined, "bold");

  doc.text(`Nº ${numeroDocumento}`, 145, 24);

  doc.setFontSize(7);
  doc.setFont(undefined, "normal");

  doc.text(`DATA: ${formatarData(data)}`, 145, 30);

  doc.setFillColor(230, 230, 230);

  doc.rect(10, 37, 190, 8, "F");

  doc.setFontSize(9);
  doc.setFont(undefined, "bold");

  doc.text("SEM VALIDADE FISCAL", 105, 42.5, {
    align: "center",
  });

  doc.setFont(undefined, "normal");
}

const TEXTOS_NOTA = {
  saida: {
    documento: "DOCUMENTO DE SAÍDA",
    materiais: "MATERIAIS DA SAÍDA",
    responsavel: "Responsável pela saída",
    recebedor: "Recebedor",
    arquivo: "nota-saida",
  },
  devolucao: {
    documento: "DOCUMENTO DE DEVOLUÇÃO",
    materiais: "MATERIAIS DEVOLVIDOS",
    responsavel: "Responsável pela devolução",
    recebedor: "Recebido pelo almoxarifado",
    arquivo: "nota-devolucao",
  },
};

function gerarNotaFiscal(lista, tipo = "saida") {
  const textos = TEXTOS_NOTA[tipo];

  if (
    typeof window.jspdf === "undefined" ||
    typeof window.jspdf.jsPDF !== "function"
  ) {
    alert("A biblioteca jsPDF não foi carregada.");

    return;
  }

  if (!lista.length) {
    alert("Não existem registros para gerar a nota.");

    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const primeiraMovimentacao = lista[0];
  const numeroDocumento = String(primeiraMovimentacao.id || 1).padStart(6, "0");

  desenharCabecalhoNota(doc, numeroDocumento, primeiraMovimentacao.data_hora, textos.documento);

  doc.setFontSize(8);
  doc.setFont(undefined, "bold");
  doc.text(textos.materiais, 12, 54);
  doc.setFont(undefined, "normal");

  const valorTotalOperacao = lista.reduce(
    (total, item) => total + linhaMovimentacao(item)["VALOR TOTAL"],
    0,
  );

  doc.autoTable({
    startY: 58,
    head: [Object.keys(linhaMovimentacao({}))],
    body: lista.map((item) => linhaTexto(item)),
    styles: { fontSize: 7, cellPadding: 1.5 },
    headStyles: { fontSize: 7 },
    margin: { left: 8, right: 8 },
  });

  let y = doc.lastAutoTable.finalY + 10;

  doc.setFont(undefined, "bold");
  doc.setFontSize(9);
  doc.text("VALOR TOTAL DA OPERAÇÃO", 115, y);
  doc.setFontSize(12);
  doc.text(formatarMoeda(valorTotalOperacao), 190, y, { align: "right" });

  y += 15;

  doc.setFont(undefined, "normal");
  doc.setFontSize(8);
  doc.text(`Quantidade de movimentações: ${lista.length}`, 12, y);

  y += 15;

  doc.setDrawColor(100);
  doc.line(20, y, 85, y);
  doc.line(115, y, 180, y);
  doc.setFontSize(7);
  doc.text(textos.responsavel, 52.5, y + 5, { align: "center" });
  doc.text(textos.recebedor, 147.5, y + 5, { align: "center" });
  doc.setFontSize(6);
  doc.text("Documento gerado pelo sistema ALMOX — sem validade fiscal.", 105, 285, {
    align: "center",
  });

  doc.save(`${textos.arquivo}-${numeroDocumento}.pdf`);
}

function exportarHistorico() {
  const tipo = exportarTipo.value;

  const formato = exportarFormato.value;

  const lista = {
    entrada: obterEntradasFiltradas,
    saida: obterSaidasFiltradas,
    devolucao: obterDevolucoesFiltradas,
  }[tipo]();

  if (lista.length === 0) {
    alert("Não existem registros para exportar com os filtros atuais.");

    return;
  }

  if (formato === "excel") {
    gerarExcel(tipo, lista);

    return;
  }

  if (formato === "nota") {
    if (tipo === "entrada") {
      alert("A opção Nota fiscal está disponível somente para saídas e devoluções.");

      return;
    }

    gerarNotaFiscal(lista, tipo);

    return;
  }

  gerarPDF(tipo, lista);
}

async function carregarHistorico() {
  try {
    const [respostaMovimentacoes, respostaEstoque] = await Promise.all([
      fetch("../api/config/movimentacoes.php"),

      fetch("../api/config/itens.php"),
    ]);

    const resultadoMovimentacoes = await respostaMovimentacoes.json();

    const resultadoEstoque = await respostaEstoque.json();

    if (!resultadoMovimentacoes.sucesso) {
      throw new Error(
        resultadoMovimentacoes.mensagem || "Erro ao carregar histórico.",
      );
    }

    if (!resultadoEstoque.sucesso) {
      throw new Error(resultadoEstoque.mensagem || "Erro ao carregar estoque.");
    }

    movimentacoes = Array.isArray(resultadoMovimentacoes.dados)
      ? resultadoMovimentacoes.dados
      : [];

    itensEstoque = Array.isArray(resultadoEstoque.dados)
      ? resultadoEstoque.dados
      : [];

    enriquecerMovimentacoes();

    filtrarEntradas();
    filtrarSaidas();
    filtrarDevolucoes();
  } catch (erro) {
    mostrarEstadoVazio(
      listaEntradas,
      6,
      "Não foi possível carregar as entradas",
      "Verifique se a API está funcionando e tente novamente.",
    );

    mostrarEstadoVazio(
      listaSaidas,
      6,
      "Não foi possível carregar as saídas",
      "Verifique se a API está funcionando e tente novamente.",
    );

    contadorEntradas.textContent = "Erro ao carregar os dados";

    contadorSaidas.textContent = "Erro ao carregar os dados";

    mostrarEstadoVazio(
      listaDevolucoes,
      6,
      "Não foi possível carregar as devoluções",
      "Verifique se a API está funcionando e tente novamente.",
    );

    contadorDevolucoes.textContent = "Erro ao carregar os dados";

    console.error("Erro ao carregar histórico:", erro);
  }
}

buscaEntradas.addEventListener("input", filtrarEntradas);

buscaSaidas.addEventListener("input", filtrarSaidas);

dataInicialEntradas.addEventListener("change", filtrarEntradas);

dataFinalEntradas.addEventListener("change", filtrarEntradas);

dataInicialSaidas.addEventListener("change", filtrarSaidas);

dataFinalSaidas.addEventListener("change", filtrarSaidas);

buscaDevolucoes.addEventListener("input", filtrarDevolucoes);

dataInicialDevolucoes.addEventListener("change", filtrarDevolucoes);

dataFinalDevolucoes.addEventListener("change", filtrarDevolucoes);

btnExportar.addEventListener("click", exportarHistorico);

btnAbaixoMinimo.addEventListener("click", alternarAbaixoMinimo);

carregarHistorico();