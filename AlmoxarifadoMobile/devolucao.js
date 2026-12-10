import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import { API_MOVIMENTACOES, apiFetch } from "./src/config/api";
import { colors, styles } from "./saida";

function normalizar(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function formatarData(dataHora) {
  const [data, hora = ""] = String(dataHora).split(" ");
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano} ${hora.slice(0, 5)}`;
}

export default function Devolucao() {
  const [saidas, setSaidas] = useState([]);
  const [busca, setBusca] = useState("");
  const [quantidades, setQuantidades] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(null);
  const [erro, setErro] = useState("");

  async function carregarSaidas() {
    try {
      setErro("");
      const resposta = await apiFetch(API_MOVIMENTACOES);
      const dados = await resposta.json();

      if (!resposta.ok || !dados.sucesso) {
        throw new Error(dados.mensagem || "Não foi possível carregar as saídas.");
      }

      setSaidas(
        dados.dados
          .filter((m) => m.tipo === "saida")
          .map((m) => ({ ...m, quantidade: Number(m.quantidade), devolvido: Number(m.devolvido) }))
          .filter((m) => m.devolvido < m.quantidade),
      );
      setQuantidades({});
    } catch (e) {
      setErro(e.message || "Não foi possível conectar ao servidor do almoxarifado.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarSaidas();
  }, []);

  function devolver(saida) {
    const restante = saida.quantidade - saida.devolvido;
    const quantidade = Number(quantidades[saida.id] ?? restante);

    if (!Number.isInteger(quantidade) || quantidade <= 0 || quantidade > restante) {
      Alert.alert("Atenção", `Informe uma quantidade de 1 a ${restante}.`);
      return;
    }

    Alert.alert(
      "Confirmar devolução",
      `Devolver ${quantidade} un. de ${saida.nome} para o estoque?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Devolver",
          onPress: async () => {
            try {
              setEnviando(saida.id);
              const resposta = await apiFetch(API_MOVIMENTACOES, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tipo: "devolucao", saida_id: saida.id, quantidade }),
              });
              const resultado = await resposta.json();

              if (!resposta.ok || !resultado.sucesso) {
                throw new Error(resultado.mensagem || "Erro ao registrar a devolução.");
              }

              Alert.alert("Devolução registrada", "O material voltou para o estoque.");
              await carregarSaidas();
            } catch (e) {
              Alert.alert("Erro", e.message || "Não foi possível registrar a devolução.");
            } finally {
              setEnviando(null);
            }
          },
        },
      ],
    );
  }

  if (carregando) {
    return (
      <View style={styles.carregandoTela}>
        <ActivityIndicator size="large" color={colors.secondary} />
        <Text style={styles.carregandoTexto}>Carregando saídas...</Text>
      </View>
    );
  }

  const termo = normalizar(busca);
  const lista = saidas.filter((s) =>
    normalizar(`${s.nome} ${s.pn}`).includes(termo),
  );

  return (
    <View style={styles.tela}>
      <StatusBar style="light" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={false} onRefresh={carregarSaidas} />}
      >
        <View style={styles.cabecalho}>
          <View style={styles.cabecalhoTextos}>
            <View style={styles.marca}>
              <Text style={styles.eyebrow}>ALMOX</Text>
            </View>

            <Text style={styles.titulo}>Devolução</Text>

            <Text style={styles.subtitulo}>
              Devolva ao estoque, total ou parcialmente, um material que saiu.
            </Text>
          </View>
        </View>

        {erro ? (
          <View style={styles.erroCard}>
            <Text style={styles.erroTitulo}>Falha de conexão</Text>
            <Text style={styles.erroTexto}>{erro}</Text>
            <TouchableOpacity style={styles.tentarNovamente} onPress={carregarSaidas}>
              <Text style={styles.tentarTexto}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.campo}>
          <TextInput
            style={styles.input}
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar item ou PN"
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {lista.length === 0 && !erro ? (
          <Text style={local.vazio}>Nenhuma saída para devolver.</Text>
        ) : null}

        {lista.map((s) => {
          const restante = s.quantidade - s.devolvido;

          return (
            <View key={s.id} style={styles.card}>
              <Text style={styles.cardTitulo}>{s.nome}</Text>
              <Text style={styles.cardDescricao}>PN {s.pn}</Text>
              <Text style={styles.cardDescricao}>
                {formatarData(s.data_hora)} • saiu {s.quantidade}
                {s.devolvido ? ` • já devolvido ${s.devolvido}` : ""}
              </Text>

              <View style={local.linha}>
                <TextInput
                  style={[styles.input, local.qtd]}
                  value={quantidades[s.id] ?? String(restante)}
                  onChangeText={(texto) => setQuantidades((q) => ({ ...q, [s.id]: texto }))}
                  keyboardType="number-pad"
                  accessibilityLabel={`Quantidade a devolver de ${s.nome}`}
                />

                <TouchableOpacity
                  style={[styles.botaoRegistrar, enviando === s.id && styles.botaoDesabilitado]}
                  onPress={() => devolver(s)}
                  disabled={enviando !== null}
                >
                  {enviando === s.id ? (
                    <ActivityIndicator color={colors.text} />
                  ) : (
                    <Text style={styles.botaoRegistrarTexto}>Devolver (máx. {restante})</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        <Text style={styles.rodape}>ALMOX • Controle de estoque</Text>
      </ScrollView>
    </View>
  );
}

const local = StyleSheet.create({
  linha: { flexDirection: "row", gap: 10, marginTop: 14 },
  qtd: { width: 80, textAlign: "center" },
  vazio: { color: colors.muted, textAlign: "center", marginTop: 20 },
});
