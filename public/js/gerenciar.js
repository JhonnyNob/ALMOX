// Aba Gerenciar Itens: Cadastrar, Edição e Remoção.
const API_PRODUTOS = "../api/config/produtos.php";

let itens = [];

const formCadastrar = document.getElementById("form-cadastrar");
const formEdicao = document.getElementById("form-edicao");
const formRemocao = document.getElementById("form-remocao");

function dadosDoFormulario(form, acao) {
  return {
    acao,
    id: form.elements.produto_id?.value,
    nome: form.nome.value.trim(),
    pn: form.pn.value.trim(),
    vlr_unit: form.vlr_unit?.value,
    min: form.min?.value,
  };
}

function preencherEdicao(item) {
  formEdicao.elements.produto_id.value = item.id;
  formEdicao.vlr_unit.value = Number(item.vlr_unit || 0);
  formEdicao.min.value = item.min;
}

async function carregarItens() {
  try {
    const resultado = await (await fetch(API_ITENS)).json();

    if (!resultado.sucesso) return;

    itens = resultado.dados || [];

    preencherSugestoes(
      itens,
      ["lista-pn-cadastrar", "lista-pn-edicao", "lista-pn-remocao"],
      ["lista-itens-cadastrar", "lista-itens-edicao", "lista-itens-remocao"],
    );
  } catch (erro) {
    console.error("Erro ao carregar itens:", erro);
  }
}

// Envia o formulário e mostra o resultado; devolve true se deu certo.
async function enviar(form, mensagem, dados) {
  limparMensagem(mensagem);

  const resultado = await enviarJSON(API_PRODUTOS, dados);

  if (resultado.sucesso) {
    form.reset();
    await carregarItens();
  }

  mostrarMensagem(mensagem, resultado.mensagem || "Erro ao salvar o item.", resultado.sucesso);
}

ligarItemPn(formEdicao.nome, formEdicao.pn, () => itens, preencherEdicao);
ligarItemPn(formRemocao.nome, formRemocao.pn, () => itens);

formCadastrar.addEventListener("submit", (evento) => {
  evento.preventDefault();
  enviar(formCadastrar, "mensagem-cadastrar", dadosDoFormulario(formCadastrar, "cadastrar"));
});

formEdicao.addEventListener("submit", (evento) => {
  evento.preventDefault();

  if (!formEdicao.elements.produto_id.value) {
    mostrarMensagem("mensagem-edicao", "Escolha um item cadastrado pelo ITEM ou PN.", false);
    return;
  }

  enviar(formEdicao, "mensagem-edicao", dadosDoFormulario(formEdicao, "editar"));
});

formRemocao.addEventListener("submit", (evento) => {
  evento.preventDefault();

  if (
    !confirm(
      "Tem certeza que deseja remover este material? O cadastro, estoque e histórico serão excluídos.",
    )
  ) {
    return;
  }

  enviar(formRemocao, "mensagem-remocao", {
    acao: "remover",
    nome: formRemocao.nome.value.trim(),
    pn: formRemocao.pn.value.trim(),
  });
});

[formCadastrar, formEdicao, formRemocao].forEach((form) => {
  form.addEventListener("reset", () => {
    limparMensagem(form.querySelector(".form-message").id);

    // reset() não limpa input hidden.
    if (form.elements.produto_id) form.elements.produto_id.value = "";
  });
});

iniciarAbas();
carregarItens();
