let itensEstoque = [];

// Coluna ordenada e direção; sem ordenação os itens ficam em ordem alfabética (vem assim da API).
let ordenacao = { coluna: null, decrescente: true };

const COLUNAS = 7;

const listaItens = document.getElementById("lista-itens");
const buscaProduto = document.getElementById("busca-produto");
const totalTipos = document.getElementById("total-tipos");
const totalUnidades = document.getElementById("total-unidades");
const valorTotalEstoque = document.getElementById("valor-total-estoque");
const contadorItens = document.getElementById("contador-itens");

function formatarNumero(valor) {
  return Number(valor || 0).toLocaleString("pt-BR");
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarData(data) {
  if (!data) {
    return "—";
  }

  const objeto = new Date(String(data).replace(" ", "T"));

  return Number.isNaN(objeto.getTime()) ? data : objeto.toLocaleDateString("pt-BR");
}

function criarCelula(texto, classe = "") {
  const td = document.createElement("td");

  td.className = classe;
  td.textContent = texto;

  return td;
}

// Mesma regra do alerta do Telegram: QTD menor que o MIN; MIN 0 é "sem mínimo".
function abaixoDoMinimo(item) {
  return Number(item.min) > 0 && Number(item.quantidade) < Number(item.min);
}

function mostrarEstadoVazio(icone, titulo, descricao) {
  listaItens.innerHTML = `
    <tr>
      <td colspan="${COLUNAS}" class="empty-state">
        <div class="empty-state-icon">${icone}</div>
        <strong></strong>
        <p></p>
      </td>
    </tr>`;

  listaItens.querySelector("strong").textContent = titulo;
  listaItens.querySelector("p").textContent = descricao;
}

// Os cards resumem o estoque inteiro, não só o que a busca mostra.
function atualizarResumo() {
  totalTipos.textContent = formatarNumero(itensEstoque.length);
  totalUnidades.textContent = formatarNumero(
    itensEstoque.reduce((total, item) => total + Number(item.quantidade || 0), 0),
  );
  valorTotalEstoque.textContent = formatarMoeda(
    itensEstoque.reduce((total, item) => total + Number(item.vlr_total || 0), 0),
  );
}

function renderizarItens(itens) {
  listaItens.innerHTML = "";

  contadorItens.textContent =
    itens.length === 1 ? "1 item encontrado" : `${itens.length} itens encontrados`;

  if (itens.length === 0) {
    mostrarEstadoVazio(
      "⌕",
      "Nenhum item encontrado",
      "Cadastre um item em Gerenciar Itens ou altere os termos da busca.",
    );

    return;
  }

  itens.forEach((item) => {
    const tr = document.createElement("tr");

    if (abaixoDoMinimo(item)) {
      tr.className = "abaixo-minimo";
      tr.title = "Quantidade abaixo do mínimo";
    }

    tr.append(
      criarCelula(formatarData(item.data)),
      criarCelula(item.nome || "—"),
      criarCelula(item.pn || "—"),
      criarCelula(formatarNumero(item.quantidade), "text-right"),
      criarCelula(formatarMoeda(item.vlr_unit), "text-right"),
      criarCelula(formatarMoeda(item.vlr_total), "text-right"),
      criarCelula(formatarNumero(item.min), "text-right"),
    );

    listaItens.appendChild(tr);
  });
}

function ordenar(itens) {
  const { coluna, decrescente } = ordenacao;

  if (!coluna) {
    return itens;
  }

  // Item sem movimentação (sem data) fica como o mais antigo.
  const valor = (item) => (coluna === "data" ? String(item.data || "") : Number(item[coluna] || 0));

  return [...itens].sort((a, b) => {
    const comparacao = valor(a) < valor(b) ? -1 : valor(a) > valor(b) ? 1 : 0;

    return decrescente ? -comparacao : comparacao;
  });
}

function filtrarItens() {
  const busca = buscaProduto.value.trim().toLowerCase();

  // Buscar "MIN" lista só os itens abaixo do mínimo.
  const filtrados =
    busca === "min"
      ? itensEstoque.filter(abaixoDoMinimo)
      : itensEstoque.filter((item) =>
          [item.pn, item.nome].some((valor) => String(valor || "").toLowerCase().includes(busca)),
        );

  renderizarItens(ordenar(filtrados));
}

// 1º clique: maior/mais recente primeiro (seta ↑); 2º clique inverte (seta ↓).
function alternarOrdenacao(coluna) {
  ordenacao = {
    coluna,
    decrescente: ordenacao.coluna === coluna ? !ordenacao.decrescente : true,
  };

  document.querySelectorAll(".botao-ordenar").forEach((botao) => {
    const ativa = botao.dataset.ordenar === coluna;

    botao.querySelector(".seta").textContent = ativa ? (ordenacao.decrescente ? "↑" : "↓") : "";
    botao.parentElement.setAttribute(
      "aria-sort",
      ativa ? (ordenacao.decrescente ? "descending" : "ascending") : "none",
    );
  });

  filtrarItens();
}

function preencherSugestoes() {
  const sugestoes = document.getElementById("sugestoes-busca");

  sugestoes.replaceChildren(
    ...itensEstoque.flatMap((item) => [new Option(item.pn, item.nome), new Option(item.nome, item.pn)]),
  );
}

async function carregarEstoque() {
  try {
    const resultado = await (await fetch("../api/config/itens.php")).json();

    if (!resultado.sucesso) {
      throw new Error(resultado.mensagem || "Erro ao carregar estoque.");
    }

    itensEstoque = Array.isArray(resultado.dados) ? resultado.dados : [];

    atualizarResumo();
    preencherSugestoes();
    filtrarItens();
  } catch (erro) {
    mostrarEstadoVazio(
      "⚠",
      "Não foi possível carregar o estoque",
      "Verifique se a API está funcionando e tente novamente.",
    );

    totalTipos.textContent = "—";
    totalUnidades.textContent = "—";
    valorTotalEstoque.textContent = "—";
    contadorItens.textContent = "Erro ao carregar os dados";
  }
}

document.querySelectorAll(".botao-ordenar").forEach((botao) => {
  botao.addEventListener("click", () => alternarOrdenacao(botao.dataset.ordenar));
});

buscaProduto.addEventListener("input", filtrarItens);

carregarEstoque();
