import { NativeModules } from "react-native";

// O PHP roda no mesmo PC que serve o app pelo Expo, então usa o IP de onde o app veio.
const scriptURL = NativeModules.SourceCode?.getConstants?.().scriptURL ?? "";
const enderecoServidor = scriptURL.match(/^https?:\/\/([^/:]+)/)?.[1];

export const API_ITENS = "itens.php";
export const API_MOVIMENTACOES = "movimentacoes.php";

// Nunca reenvia, para não duplicar uma retirada.
export async function apiFetch(arquivo, opcoes) {
  if (!enderecoServidor) {
    throw new Error("Não foi possível descobrir o endereço do servidor do almoxarifado.");
  }

  return fetch(`http://${enderecoServidor}:8000/api/config/${arquivo}`, opcoes);
}
