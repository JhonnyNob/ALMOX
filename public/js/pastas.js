const API_KITS = "../api/config/kits.php";

const ROTULO = { ok: "Completo", atencao: "Atenção", esgotado: "Esgotado", vazio: "Sem itens" };
const ICONE_PASTA =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

const areaKits = document.getElementById("kits");
const busca = document.getElementById("busca-kit");
const filtroTodos = document.getElementById("filtro-todos");
const filtroEsgotados = document.getElementById("filtro-esgotados");
const dialog = document.getElementById("dialog-kit");
const formKit = document.getElementById("form-kit");
const campoNome = document.getElementById("kit-nome");
const msgDialog = document.getElementById("kit-dialog-msg");
const btnExcluir = document.getElementById("btn-excluir-kit");

let kits = [];
let soEsgotados = false;
let kitEditando = null;
const abertos = new Set();

function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

// No mínimo ou zerado. Sem mínimo cadastrado, só conta quando zera.
function itemBaixo(item) {
  const minimo = item.minimo === null ? 0 : Number(item.minimo);
  return Number(item.quantidade) <= minimo;
}

function statusKit(kit) {
  if (kit.itens.length === 0) return "vazio";
  const baixos = kit.itens.filter(itemBaixo).length;
  if (baixos === kit.itens.length) return "esgotado";
  return baixos ? "atencao" : "ok";
}

async function enviar(dados) {
  try {
    const resposta = await fetch(API_KITS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    });
    return await resposta.json();
  } catch {
    return { sucesso: false, mensagem: "Erro de comunicação com o servidor." };
  }
}

function htmlKit(kit) {
  const status = statusKit(kit);
  const baixos = kit.itens.filter(itemBaixo).length;
  const aberto = abertos.has(kit.id);
  const qtdItens = kit.itens.length === 1 ? "1 item" : `${kit.itens.length} itens`;

  const linhas = kit.itens.length
    ? kit.itens
        .map(
          (item) => `
          <tr class="${itemBaixo(item) ? "linha-baixa" : ""}">
            <td>${esc(item.pn)}</td>
            <td>${esc(item.nome)}</td>
            <td class="text-right">${esc(item.quantidade)}</td>
            <td class="text-right">${item.minimo === null ? "—" : esc(item.minimo)}</td>
            <td class="text-center">
              <button type="button" class="button-table button-danger" data-remover="${item.produto_id}" aria-label="Remover ${esc(item.nome)} da pasta">Remover</button>
            </td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="empty-state"><strong>Nenhum item nesta pasta</strong><p>Adicione itens pelo PN abaixo.</p></td></tr>`;

  return `
    <article class="kit-card" data-status="${status}" data-kit="${kit.id}">
      <button type="button" class="kit-head" aria-expanded="${aberto}" data-abrir>
        <span class="kit-folder">${ICONE_PASTA}</span>
        <span class="kit-title">
          <strong>${esc(kit.nome)}</strong>
          <span>${qtdItens} · ${baixos} no mínimo</span>
        </span>
        <span class="kit-badge ${status}">${ROTULO[status]}</span>
      </button>
      <div class="kit-bar" title="Cada barrinha é um item; vermelho = no mínimo ou zerado">
        ${kit.itens.map((item) => `<i class="${itemBaixo(item) ? "baixo" : ""}"></i>`).join("")}
      </div>
      <div class="kit-body" ${aberto ? "" : "hidden"}>
        <div class="table-container">
          <table class="inventory-table">
            <thead>
              <tr><th>PN</th><th>ITEM</th><th class="text-right">QTD</th><th class="text-right">MIN</th><th class="text-center">AÇÃO</th></tr>
            </thead>
            <tbody>${linhas}</tbody>
          </table>
        </div>
        <form class="kit-actions" data-adicionar>
          <input type="text" class="form-control" name="pn" list="lista-pn-kit" placeholder="PN do item" aria-label="PN do item para adicionar" required />
          <button type="submit" class="button button-secondary">＋ Adicionar item</button>
          <button type="button" class="button button-secondary" data-editar>Editar pasta</button>
          <p class="kit-msg" role="status"></p>
        </form>
      </div>
    </article>`;
}

function renderizar() {
  const termo = busca.value.trim().toLowerCase();
  const status = kits.map(statusKit);

  document.getElementById("total-kits").textContent = kits.length;
  document.getElementById("total-atencao").textContent = status.filter((s) => s === "atencao").length;
  document.getElementById("total-esgotados").textContent = status.filter((s) => s === "esgotado").length;

  const visiveis = kits.filter(
    (kit, i) =>
      (!soEsgotados || status[i] === "esgotado") &&
      (!termo || kit.nome.toLowerCase().includes(termo)),
  );

  areaKits.innerHTML = visiveis.length
    ? visiveis.map(htmlKit).join("")
    : `<div class="kit-vazio empty-state">
         <div class="empty-state-icon">⌕</div>
         <strong>${kits.length ? "Nenhuma pasta encontrada" : "Nenhuma pasta cadastrada"}</strong>
         <p>${kits.length ? "Ajuste o filtro ou a busca." : "Clique em “Nova pasta” para criar a primeira."}</p>
       </div>`;
}

async function carregarKits() {
  try {
    const resultado = await (await fetch(API_KITS)).json();
    if (!resultado.sucesso) throw new Error();
    kits = resultado.dados;
    renderizar();
  } catch {
    areaKits.innerHTML = `<div class="kit-vazio empty-state"><strong>Erro ao carregar as pastas.</strong><p>Confira a conexão com o servidor.</p></div>`;
  }
}

async function carregarOpcoes() {
  try {
    const itens = await fetch("../api/config/itens.php").then((r) => r.json());

    const porPn = new Map((itens.dados || []).map((i) => [i.pn, i.nome]));
    document.getElementById("lista-pn-kit").innerHTML = [...porPn]
      .map(([pn, nome]) => `<option value="${esc(pn)}">${esc(nome)}</option>`)
      .join("");
  } catch {
    // Sem a lista o usuário ainda pode digitar o PN.
  }
}

function abrirDialog(kit = null) {
  kitEditando = kit;
  document.getElementById("dialog-kit-titulo").textContent = kit ? "Editar pasta" : "Nova pasta";
  campoNome.value = kit ? kit.nome : "";
  btnExcluir.hidden = !kit;
  msgDialog.textContent = "";
  dialog.showModal();
  campoNome.focus();
}

document.getElementById("btn-novo-kit").addEventListener("click", () => abrirDialog());
document.getElementById("btn-cancelar-kit").addEventListener("click", () => dialog.close());

formKit.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const resultado = await enviar({
    acao: kitEditando ? "editar" : "criar",
    kit_id: kitEditando?.id,
    nome: campoNome.value.trim(),
  });
  if (!resultado.sucesso) {
    msgDialog.textContent = resultado.mensagem;
    return;
  }
  dialog.close();
  await carregarKits();
});

btnExcluir.addEventListener("click", async () => {
  if (!kitEditando || !confirm(`Excluir a pasta "${kitEditando.nome}"? Os itens continuam no estoque.`)) return;
  const resultado = await enviar({ acao: "excluir", kit_id: kitEditando.id });
  if (!resultado.sucesso) {
    msgDialog.textContent = resultado.mensagem;
    return;
  }
  dialog.close();
  await carregarKits();
});

areaKits.addEventListener("click", async (evento) => {
  const card = evento.target.closest("[data-kit]");
  if (!card) return;
  const kit = kits.find((k) => String(k.id) === card.dataset.kit);

  if (evento.target.closest("[data-abrir]")) {
    abertos.has(kit.id) ? abertos.delete(kit.id) : abertos.add(kit.id);
    renderizar();
  } else if (evento.target.closest("[data-editar]")) {
    abrirDialog(kit);
  } else if (evento.target.closest("[data-remover]")) {
    const produtoId = evento.target.closest("[data-remover]").dataset.remover;
    const resultado = await enviar({ acao: "remover_item", kit_id: kit.id, produto_id: produtoId });
    if (!resultado.sucesso) return alert(resultado.mensagem);
    await carregarKits();
  }
});

areaKits.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const form = evento.target;
  const kitId = Number(form.closest("[data-kit]").dataset.kit);
  const resultado = await enviar({ acao: "adicionar_item", kit_id: kitId, pn: form.pn.value.trim() });
  if (!resultado.sucesso) {
    form.querySelector(".kit-msg").textContent = resultado.mensagem;
    return;
  }
  await carregarKits();
  areaKits.querySelector(`[data-kit="${kitId}"] input[name="pn"]`)?.focus();
});

function alternarFiltro(esgotados) {
  soEsgotados = esgotados;
  filtroTodos.setAttribute("aria-pressed", !esgotados);
  filtroEsgotados.setAttribute("aria-pressed", esgotados);
  renderizar();
}

filtroTodos.addEventListener("click", () => alternarFiltro(false));
filtroEsgotados.addEventListener("click", () => alternarFiltro(true));
busca.addEventListener("input", renderizar);

carregarOpcoes();
carregarKits();
