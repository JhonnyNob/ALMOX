// Aba Devolução de adicionar.html. Usa API_MOVIMENTACOES e carregarItens de movimentar.js
// e normalizarTexto, mostrarMensagem e limparMensagem de comum.js.
const listaDevolucao = document.getElementById("lista-devolucao");
const buscaDevolucao = document.getElementById("busca-devolucao");
let saidasPendentes = [];

function escDevolucao(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function renderizarSaidas() {
  const busca = normalizarTexto(buscaDevolucao.value);
  const lista = saidasPendentes.filter((s) =>
    normalizarTexto(`${s.nome} ${s.pn}`).includes(busca),
  );

  if (!lista.length) {
    listaDevolucao.innerHTML = `<tr class="empty-row"><td colspan="6" class="empty-state"><strong>Nenhuma saída para devolver</strong></td></tr>`;
    return;
  }

  listaDevolucao.innerHTML = lista
    .map((s) => {
      const restante = s.quantidade - s.devolvido;
      return `
        <tr>
          <td>${escDevolucao(new Date(s.data_hora.replace(" ", "T")).toLocaleString("pt-BR"))}</td>
          <td>${escDevolucao(s.nome)}</td>
          <td>${escDevolucao(s.pn)}</td>
          <td class="text-right">${s.quantidade}</td>
          <td class="text-right">${s.devolvido}</td>
          <td>
            <form class="table-actions" data-saida="${s.id}">
              <input type="number" name="quantidade" min="1" max="${restante}" value="${restante}"
                class="form-control" style="width: 5rem" aria-label="Quantidade a devolver de ${escDevolucao(s.nome)}" required />
              <button type="submit" class="button-table">Devolver</button>
            </form>
          </td>
        </tr>`;
    })
    .join("");
}

async function carregarSaidas() {
  try {
    const resposta = await fetch(API_MOVIMENTACOES);
    const resultado = await resposta.json();
    if (!resultado.sucesso) throw new Error();

    saidasPendentes = resultado.dados
      .filter((m) => m.tipo === "saida")
      .map((m) => ({ ...m, quantidade: Number(m.quantidade), devolvido: Number(m.devolvido) }))
      .filter((m) => m.devolvido < m.quantidade);

    renderizarSaidas();
  } catch {
    mostrarMensagem("mensagem-devolucao", "Erro ao carregar as saídas.", false);
  }
}

buscaDevolucao.addEventListener("input", renderizarSaidas);

listaDevolucao.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const form = evento.target;
  const botao = form.querySelector("button");
  botao.disabled = true;

  try {
    const resposta = await fetch(API_MOVIMENTACOES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo: "devolucao",
        saida_id: Number(form.dataset.saida),
        quantidade: Number(form.quantidade.value),
      }),
    });
    const resultado = await resposta.json();

    mostrarMensagem(
      "mensagem-devolucao",
      resultado.mensagem || "Erro ao registrar a devolução.",
      resultado.sucesso,
    );

    if (resultado.sucesso) {
      await Promise.all([carregarSaidas(), carregarItens()]);
    }
  } catch {
    mostrarMensagem("mensagem-devolucao", "Erro de comunicação com o servidor.", false);
  } finally {
    botao.disabled = false;
  }
});
