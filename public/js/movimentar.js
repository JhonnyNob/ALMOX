// Aba Movimentar estoque: Entrada e Saída (ITEM, PN e QTD). Devolução fica em devolucao.js.
const API_MOVIMENTACOES = "../api/config/movimentacoes.php";

let itensEstoque = [];

async function carregarItens() {
  try {
    const resultado = await (await fetch(API_ITENS)).json();

    if (!resultado.sucesso) return;

    itensEstoque = resultado.dados || [];

    preencherSugestoes(
      itensEstoque,
      ["lista-pn-entrada", "lista-pn-saida"],
      ["lista-itens-entrada", "lista-itens-saida"],
    );
  } catch (erro) {
    console.error("Erro ao carregar itens:", erro);
  }
}

["entrada", "saida"].forEach((tipo) => {
  const form = document.getElementById(`form-${tipo}`);
  const mensagem = `mensagem-${tipo}`;

  ligarItemPn(form.nome, form.pn, () => itensEstoque);

  form.addEventListener("reset", () => limparMensagem(mensagem));

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limparMensagem(mensagem);

    const resultado = await enviarJSON(API_MOVIMENTACOES, {
      tipo,
      pn: form.pn.value.trim(),
      quantidade: Number(form.quantidade.value),
    });

    mostrarMensagem(
      mensagem,
      resultado.mensagem || "Erro ao registrar a movimentação.",
      resultado.sucesso,
    );

    if (!resultado.sucesso) return;

    form.reset();
    mostrarMensagem(mensagem, resultado.mensagem, true);
    await carregarItens();
  });
});

iniciarAbas((aba) => {
  if (aba === "devolucao") carregarSaidas();
});

carregarItens();
