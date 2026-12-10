// Partes usadas por Movimentar estoque, Gerenciar Itens e Configurações.
const API_ITENS = "../api/config/itens.php";

function normalizarTexto(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function mostrarMensagem(id, mensagem, sucesso) {
  const elemento = document.getElementById(id);

  elemento.textContent = mensagem;
  elemento.hidden = false;
  elemento.style.borderColor = sucesso ? "#b7d8c2" : "#e0b4b4";
  elemento.style.background = sucesso ? "#f1f9f3" : "#fff5f5";
  elemento.style.color = sucesso ? "#245c35" : "#8a2020";
}

function limparMensagem(id) {
  const elemento = document.getElementById(id);

  elemento.textContent = "";
  elemento.hidden = true;
}

async function enviarJSON(url, dados) {
  try {
    const resposta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    });

    return await resposta.json();
  } catch {
    return { sucesso: false, mensagem: "Erro de comunicação com o servidor." };
  }
}

// Abas .movement-tab: mostra o painel de mesmo id e esconde as mensagens dos outros.
function iniciarAbas(aoTrocar) {
  const abas = document.querySelectorAll(".movement-tab");

  abas.forEach((botao) => {
    botao.addEventListener("click", () => {
      abas.forEach((outra) => {
        const ativa = outra === botao;

        outra.classList.toggle("active", ativa);
        document.getElementById(outra.dataset.tab).hidden = !ativa;
      });

      document.querySelectorAll(".form-message").forEach((mensagem) => {
        mensagem.hidden = true;
      });

      aoTrocar?.(botao.dataset.tab);
    });
  });
}

// Preenche os <datalist> de PN e ITEM com os itens cadastrados.
function preencherSugestoes(itens, idsPn, idsItem) {
  const opcoes = (valor, rotulo) =>
    itens
      .map((item) => {
        const option = document.createElement("option");

        option.value = item[valor];
        option.label = `${item[rotulo]} | Estoque: ${item.quantidade}`;

        return option.outerHTML;
      })
      .join("");

  idsPn.forEach((id) => (document.getElementById(id).innerHTML = opcoes("pn", "nome")));
  idsItem.forEach((id) => (document.getElementById(id).innerHTML = opcoes("nome", "pn")));
}

// Ao escolher o ITEM preenche o PN e vice-versa; avisa o item encontrado.
function ligarItemPn(campoItem, campoPn, obterItens, aoEncontrar) {
  const buscar = (chave, valor) =>
    obterItens().find((item) => normalizarTexto(item[chave]) === normalizarTexto(valor));

  const preencher = (item) => {
    if (!item) return;

    campoPn.value = item.pn;
    campoItem.value = item.nome;
    aoEncontrar?.(item);
  };

  ["change", "blur"].forEach((evento) => {
    campoPn.addEventListener(evento, () => preencher(buscar("pn", campoPn.value)));
    campoItem.addEventListener(evento, () => preencher(buscar("nome", campoItem.value)));
  });
}
