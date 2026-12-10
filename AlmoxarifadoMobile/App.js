import { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import Devolucao from "./devolucao";
import Saida, { colors } from "./saida";

const TELAS = [
  { chave: "saida", nome: "Saída", Tela: Saida },
  { chave: "devolucao", nome: "Devolução", Tela: Devolucao },
];

export default function App() {
  const [atual, setAtual] = useState("saida");
  const { Tela } = TELAS.find((t) => t.chave === atual);

  return (
    <View style={estilos.app}>
      <View style={estilos.conteudo}>
        <Tela />
      </View>

      <View style={estilos.barra} accessibilityRole="tablist">
        {TELAS.map((t) => {
          const ativa = t.chave === atual;

          return (
            <TouchableOpacity
              key={t.chave}
              style={[estilos.aba, ativa && estilos.abaAtiva]}
              onPress={() => setAtual(t.chave)}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativa }}
            >
              <Text style={[estilos.abaTexto, ativa && estilos.abaTextoAtivo]}>{t.nome}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.background },
  conteudo: { flex: 1 },
  barra: {
    flexDirection: "row",
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 10,
  },
  aba: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  abaAtiva: { backgroundColor: colors.secondary },
  abaTexto: { color: "#BDBDBD", fontSize: 15, fontWeight: "800" },
  abaTextoAtivo: { color: colors.text },
});
