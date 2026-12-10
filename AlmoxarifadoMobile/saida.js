import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";

import {
  API_ITENS,
  API_MOVIMENTACOES,
  apiFetch,
} from "./src/config/api";

export const colors = {
  primary: "#0E0E0E",
  secondary: "#B90F34",
  secondaryDark: "#960C2A",
  secondarySoft: "#FBECEF",
  secondaryLine: "#F1C4CE",
  background: "#F4F4F3",
  card: "#FFFFFF",
  input: "#FAFAFA",
  ink: "#141414",
  text: "#FFFFFF",
  textSecondary: "#8A8A8A",
  muted: "#5C5C5C",
  border: "#D4D4D4",
  cardBorder: "#E3E3E3",
  success: "#22C55E",
  danger: "#B90F34",
};

export default function Saida() {
  const [itens, setItens] = useState([]);

  const [item, setItem] = useState("");
  const [pn, setPn] = useState("");
  const [quantidade, setQuantidade] = useState("");

  const [carregando, setCarregando] = useState(true);
  const [registrando, setRegistrando] = useState(false);

  const [scannerAberto, setScannerAberto] = useState(false);
  const [scannerBloqueado, setScannerBloqueado] = useState(false);

  const [permissaoCamera, solicitarPermissaoCamera] = useCameraPermissions();

  const [erro, setErro] = useState("");

  async function carregarDados() {
    try {
      setCarregando(true);
      setErro("");

      const respostaItens = await apiFetch(API_ITENS);
      const dadosItens = await respostaItens.json();

      if (!respostaItens.ok || !dadosItens.sucesso) {
        throw new Error(
          dadosItens.mensagem || "Não foi possível carregar o estoque.",
        );
      }

      setItens(Array.isArray(dadosItens.dados) ? dadosItens.dados : []);
    } catch (e) {
      setErro(
        e.message || "Não foi possível conectar ao servidor do almoxarifado.",
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, []);

  function normalizar(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function encontrarProdutoPorPn(valorPn) {
    const pnNormalizado = normalizar(valorPn);

    return itens.find((produto) => normalizar(produto.pn) === pnNormalizado);
  }

  function encontrarProdutoPorNome(nome) {
    const nomeNormalizado = normalizar(nome);

    return itens.find(
      (produto) => normalizar(produto.nome) === nomeNormalizado,
    );
  }

  function preencherProduto(produto) {
    if (!produto) {
      Alert.alert(
        "Material não encontrado",
        "O QR Code foi lido, mas esse PN não existe no estoque cadastrado.",
      );

      return;
    }

    setPn(String(produto.pn || ""));
    setItem(String(produto.nome || ""));
  }

  function interpretarQRCode(data) {
    const texto = String(data || "").trim();

    if (!texto) {
      return;
    }

    let dados = null;

    try {
      dados = JSON.parse(texto);
    } catch {
      dados = null;
    }

    if (dados && typeof dados === "object") {
      const qrPn =
        dados.pn || dados.PN || dados.partNumber || dados.part_number;

      const qrNome = dados.nome || dados.item || dados.ITEM || dados.name;

      if (qrPn) {
        const produto = encontrarProdutoPorPn(qrPn);

        if (produto) {
          preencherProduto(produto);
          return;
        }

        setPn(String(qrPn));

        if (qrNome) {
          setItem(String(qrNome));
        }

        Alert.alert(
          "PN não encontrado",
          "O PN foi preenchido, mas não existe um material correspondente no estoque.",
        );

        return;
      }

      if (qrNome) {
        const produto = encontrarProdutoPorNome(qrNome);

        if (produto) {
          preencherProduto(produto);
          return;
        }

        setItem(String(qrNome));

        Alert.alert(
          "Material não encontrado",
          "O ITEM foi preenchido, mas não foi encontrado no estoque.",
        );

        return;
      }
    }

    const produto = encontrarProdutoPorPn(texto);

    if (produto) {
      preencherProduto(produto);
      return;
    }

    setPn(texto);

    Alert.alert(
      "PN não encontrado",
      "O QR Code foi lido, mas o PN não foi encontrado no estoque.",
    );
  }

  async function abrirScanner() {
    if (!permissaoCamera?.granted) {
      const resultado = await solicitarPermissaoCamera();

      if (!resultado.granted) {
        Alert.alert(
          "Permissão necessária",
          "O aplicativo precisa acessar a câmera para ler o QR Code.",
        );

        return;
      }
    }

    setScannerBloqueado(false);
    setScannerAberto(true);
  }

  function fecharScanner() {
    setScannerBloqueado(false);
    setScannerAberto(false);
  }

  function aoLerQRCode({ data }) {
    if (scannerBloqueado) {
      return;
    }

    setScannerBloqueado(true);
    fecharScanner();
    interpretarQRCode(data);
  }

  function limparFormulario() {
    setItem("");
    setPn("");
    setQuantidade("");
    setErro("");
  }

  const produtoSelecionado = encontrarProdutoPorPn(pn);

  const estoqueDisponivel = produtoSelecionado
    ? Number(produtoSelecionado.quantidade || 0)
    : null;

  async function registrarSaida() {
    setErro("");

    const itemLimpo = item.trim();
    const pnLimpo = pn.trim();
    const quantidadeNumerica = Number(quantidade);

    if (!itemLimpo) {
      Alert.alert("Atenção", "Informe o ITEM.");
      return;
    }

    if (!pnLimpo) {
      Alert.alert("Atenção", "Informe o PN.");
      return;
    }

    if (
      quantidade === "" ||
      !Number.isInteger(quantidadeNumerica) ||
      quantidadeNumerica <= 0
    ) {
      Alert.alert(
        "Atenção",
        "A quantidade deve ser um número inteiro maior que zero.",
      );

      return;
    }

    try {
      setRegistrando(true);

      const resposta = await apiFetch(API_MOVIMENTACOES, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tipo: "saida",
          pn: pnLimpo,
          quantidade: quantidadeNumerica,
        }),
      });

      const resultado = await resposta.json();

      if (!resposta.ok || !resultado.sucesso) {
        throw new Error(resultado.mensagem || "Erro ao registrar saída.");
      }

      Alert.alert(
        "Saída registrada",
        "A movimentação foi registrada com sucesso no almoxarifado.",
        [
          {
            text: "OK",
            onPress: async () => {
              limparFormulario();
              await carregarDados();
            },
          },
        ],
      );
    } catch (e) {
      Alert.alert(
        "Erro",
        e.message || "Não foi possível registrar a saída no servidor.",
      );
    } finally {
      setRegistrando(false);
    }
  }

  if (carregando) {
    return (
      <View style={styles.carregandoTela}>
        <ActivityIndicator size="large" color={colors.secondary} />

        <Text style={styles.carregandoTexto}>Carregando almoxarifado...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.tela}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar style="light" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.cabecalho}>
          <View style={styles.cabecalhoTextos}>
            <View style={styles.marca}>
              <Text style={styles.eyebrow}>ALMOX</Text>
            </View>

            <Text style={styles.titulo}>Saída de material</Text>

            <Text style={styles.subtitulo}>
              Registre a retirada de materiais do estoque.
            </Text>
          </View>

        </View>

        {erro ? (
          <View style={styles.erroCard}>
            <Text style={styles.erroTitulo}>Falha de conexão</Text>

            <Text style={styles.erroTexto}>{erro}</Text>

            <TouchableOpacity
              style={styles.tentarNovamente}
              onPress={carregarDados}
            >
              <Text style={styles.tentarTexto}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.cardCabecalho}>
            <View style={styles.numeroEtapa}>
              <Text style={styles.numeroEtapaTexto}>01</Text>
            </View>

            <View style={styles.cardTituloArea}>
              <Text style={styles.cardTitulo}>Material</Text>

              <Text style={styles.cardDescricao}>
                Informe o material que será retirado.
              </Text>
            </View>
          </View>

          <View style={styles.campo}>
            <Text style={styles.label}>
              ITEM <Text style={styles.obrigatorio}>*</Text>
            </Text>

            <TextInput
              style={styles.input}
              value={item}
              onChangeText={(texto) => {
                setItem(texto);

                const produto = encontrarProdutoPorNome(texto);

                if (produto) {
                  setPn(produto.pn);
                }
              }}
              placeholder="Nome do material"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="characters"
            />
          </View>

          <View style={styles.campo}>
            <Text style={styles.label}>
              PN <Text style={styles.obrigatorio}>*</Text>
            </Text>

            <TextInput
              style={styles.input}
              value={pn}
              onChangeText={(texto) => {
                setPn(texto);

                const produto = encontrarProdutoPorPn(texto);

                if (produto) {
                  setItem(produto.nome);
                }
              }}
              placeholder="Part Number"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="characters"
            />
          </View>

          <TouchableOpacity style={styles.botaoQr} onPress={abrirScanner}>
            <Text style={styles.iconeQr}>▣</Text>

            <View style={styles.qrTextoArea}>
              <Text style={styles.qrTitulo}>Ler QR Code</Text>

              <Text style={styles.qrDescricao}>
                Preencher ITEM e PN automaticamente
              </Text>
            </View>

            <Text style={styles.qrSeta}>›</Text>
          </TouchableOpacity>

          {produtoSelecionado ? (
            <View style={styles.estoqueCard}>
              <View>
                <Text style={styles.estoqueLabel}>MATERIAL IDENTIFICADO</Text>

                <Text style={styles.estoqueNome}>
                  {produtoSelecionado.nome}
                </Text>
              </View>

              <View style={styles.estoqueQuantidadeArea}>
                <Text style={styles.estoqueQuantidade}>
                  {estoqueDisponivel}
                </Text>

                <Text style={styles.estoqueUnidade}>em estoque</Text>
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <View style={styles.cardCabecalho}>
            <View style={styles.numeroEtapa}>
              <Text style={styles.numeroEtapaTexto}>02</Text>
            </View>

            <View style={styles.cardTituloArea}>
              <Text style={styles.cardTitulo}>Dados da saída</Text>

              <Text style={styles.cardDescricao}>
                Informe a quantidade retirada.
              </Text>
            </View>
          </View>

          <View style={styles.campo}>
            <Text style={styles.label}>
              QTD <Text style={styles.obrigatorio}>*</Text>
            </Text>

            <TextInput
              style={styles.input}
              value={quantidade}
              onChangeText={setQuantidade}
              placeholder="Quantidade"
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
            />
          </View>

        </View>

        <View style={styles.acoes}>
          <TouchableOpacity
            style={styles.botaoLimpar}
            onPress={limparFormulario}
            disabled={registrando}
          >
            <Text style={styles.botaoLimparTexto}>Limpar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.botaoRegistrar,
              registrando && styles.botaoDesabilitado,
            ]}
            onPress={registrarSaida}
            disabled={registrando}
          >
            {registrando ? (
              <ActivityIndicator color={colors.text} />
            ) : (
              <Text style={styles.botaoRegistrarTexto}>Registrar saída</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.rodape}>ALMOX • Controle de estoque</Text>
      </ScrollView>

      <Modal
        visible={scannerAberto}
        animationType="slide"
        onRequestClose={fecharScanner}
      >
        <View style={styles.scannerTeste}>
          <CameraView
            style={styles.cameraTeste}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ["qr"],
            }}
            onBarcodeScanned={scannerBloqueado ? undefined : aoLerQRCode}
          />

          <TouchableOpacity
            style={styles.botaoFecharTeste}
            onPress={fecharScanner}
          >
            <Text style={styles.textoFecharTeste}>FECHAR</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

export const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scroll: {
    paddingHorizontal: 16,
    paddingTop: 0,
    paddingBottom: 40,
  },

  carregandoTela: {
    flex: 1,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },

  carregandoTexto: {
    color: "#BDBDBD",
    fontSize: 15,
    marginTop: 15,
  },

  cabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    backgroundColor: colors.primary,
    marginHorizontal: -16,
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 26,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    marginBottom: 20,
  },

  cabecalhoTextos: {
    flex: 1,
    paddingRight: 10,
  },

  marca: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },

  eyebrow: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 2.5,
  },

  titulo: {
    color: colors.text,
    fontSize: 29,
    fontWeight: "800",
  },

  subtitulo: {
    color: "#BDBDBD",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    maxWidth: 280,
  },




  erroCard: {
    backgroundColor: "#FFF5F6",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.secondaryLine,
    padding: 15,
    marginBottom: 16,
  },

  erroTitulo: {
    color: "#8A0B27",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 4,
  },

  erroTexto: {
    color: "#5C1020",
    fontSize: 13,
    lineHeight: 19,
  },

  tentarNovamente: {
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 12,
  },

  tentarTexto: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
  },

  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },

  cardCabecalho: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 18,
  },

  numeroEtapa: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  numeroEtapaTexto: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "900",
  },

  cardTituloArea: {
    flex: 1,
  },

  cardTitulo: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: "800",
  },

  cardDescricao: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },

  campo: {
    marginBottom: 16,
  },

  label: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginBottom: 8,
  },

  obrigatorio: {
    color: colors.secondary,
  },

  input: {
    backgroundColor: colors.input,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
  },

  botaoQr: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },

  iconeQr: {
    color: colors.text,
    backgroundColor: colors.secondary,
    borderRadius: 10,
    overflow: "hidden",
    fontSize: 22,
    width: 40,
    height: 40,
    lineHeight: 40,
    textAlign: "center",
  },

  qrTextoArea: {
    flex: 1,
    marginLeft: 12,
  },

  qrTitulo: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },

  qrDescricao: {
    color: "#BDBDBD",
    fontSize: 12,
    marginTop: 2,
  },

  qrSeta: {
    color: "#BDBDBD",
    fontSize: 30,
    fontWeight: "300",
  },

  estoqueCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.secondarySoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.secondaryLine,
    padding: 13,
    marginBottom: 2,
  },

  estoqueLabel: {
    color: colors.secondary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
  },

  estoqueNome: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
    maxWidth: 210,
  },

  estoqueQuantidadeArea: {
    alignItems: "flex-end",
  },

  estoqueQuantidade: {
    color: colors.primary,
    fontSize: 24,
    fontWeight: "900",
  },

  estoqueUnidade: {
    color: colors.muted,
    fontSize: 11,
  },

  acoes: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2,
  },

  botaoLimpar: {
    flex: 0.38,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 54,
  },

  botaoLimparTexto: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "700",
  },

  botaoRegistrar: {
    flex: 1,
    backgroundColor: colors.secondary,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 54,
  },

  botaoRegistrarTexto: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900",
  },

  botaoDesabilitado: {
    opacity: 0.6,
  },

  rodape: {
    color: colors.muted,
    textAlign: "center",
    fontSize: 11,
    marginTop: 28,
  },

  scannerTeste: {
    flex: 1,
    backgroundColor: "#000000",
  },

  cameraTeste: {
    flex: 1,
  },

  botaoFecharTeste: {
    position: "absolute",
    top: 55,
    left: 20,
    backgroundColor: colors.secondary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
  },

  textoFecharTeste: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "800",
  },
});
