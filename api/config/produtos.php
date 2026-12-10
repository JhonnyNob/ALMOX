<?php
// Cadastro, edição e remoção de itens (aba Gerenciar Itens).

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');

function responder($status, $dados)
{
    http_response_code($status);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

function erro($mensagem)
{
    responder(400, ['sucesso' => false, 'mensagem' => $mensagem]);
}

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        responder(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
    }

    $dados = json_decode(file_get_contents('php://input'), true);

    if (!is_array($dados)) {
        erro('Dados inválidos.');
    }

    $acao = $dados['acao'] ?? '';
    $pn = trim($dados['pn'] ?? '');
    $nome = trim($dados['nome'] ?? '');

    if ($pn === '' || $nome === '') {
        erro('Informe o ITEM e o PN.');
    }

    if ($acao === 'remover') {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare('SELECT id FROM produtos WHERE pn = ? FOR UPDATE');
        $stmt->execute([$pn]);
        $produtoId = (int) $stmt->fetchColumn();

        if (!$produtoId) {
            $pdo->rollBack();
            responder(404, ['sucesso' => false, 'mensagem' => 'Item não encontrado.']);
        }

        // Ordem das chaves estrangeiras.
        foreach (['movimentacoes', 'kit_itens', 'estoque', 'produtos'] as $tabela) {
            $coluna = $tabela === 'produtos' ? 'id' : 'produto_id';
            $pdo->prepare("DELETE FROM {$tabela} WHERE {$coluna} = ?")->execute([$produtoId]);
        }

        $pdo->commit();

        responder(200, ['sucesso' => true, 'mensagem' => 'Item removido com sucesso.']);
    }

    if ($acao !== 'cadastrar' && $acao !== 'editar') {
        erro('Ação inválida.');
    }

    if (iconv_strlen($pn, 'UTF-8') > 60 || iconv_strlen($nome, 'UTF-8') > 150) {
        erro('O PN pode ter até 60 caracteres e o ITEM até 150.');
    }

    $valorUnitario = str_replace(',', '.', trim((string) ($dados['vlr_unit'] ?? '')));
    $minimo = trim((string) ($dados['min'] ?? ''));

    if ($valorUnitario === '') {
        $valorUnitario = '0';
    }

    if (!is_numeric($valorUnitario) || (float) $valorUnitario < 0) {
        erro('O valor unitário é inválido.');
    }

    if ($minimo === '') {
        $minimo = '0';
    }

    if (!ctype_digit($minimo)) {
        erro('O mínimo precisa ser um número inteiro a partir de zero.');
    }

    $id = (int) ($dados['id'] ?? 0);

    $stmt = $pdo->prepare('SELECT id FROM produtos WHERE pn = ? AND id <> ?');
    $stmt->execute([$pn, $id]);

    if ($stmt->fetch()) {
        responder(409, ['sucesso' => false, 'mensagem' => 'Já existe um item com esse PN.']);
    }

    $pdo->beginTransaction();

    if ($acao === 'cadastrar') {
        $pdo->prepare('INSERT INTO produtos (pn, nome, custo, estoque_minimo) VALUES (?, ?, ?, ?)')
            ->execute([$pn, $nome, $valorUnitario, (int) $minimo]);

        $id = (int) $pdo->lastInsertId();
    } else {
        $stmt = $pdo->prepare('UPDATE produtos SET pn = ?, nome = ?, custo = ?, estoque_minimo = ? WHERE id = ?');
        $stmt->execute([$pn, $nome, $valorUnitario, (int) $minimo, $id]);

        $existe = $pdo->prepare('SELECT 1 FROM produtos WHERE id = ?');
        $existe->execute([$id]);

        if (!$existe->fetchColumn()) {
            $pdo->rollBack();
            responder(404, ['sucesso' => false, 'mensagem' => 'Item não encontrado.']);
        }
    }

    $pdo->commit();

    responder(200, [
        'sucesso' => true,
        'mensagem' => $acao === 'cadastrar' ? 'Item cadastrado com sucesso.' : 'Item atualizado com sucesso.'
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log('Erro produtos: ' . $e->getMessage());

    responder(500, ['sucesso' => false, 'mensagem' => 'Erro ao processar o item.']);
}
