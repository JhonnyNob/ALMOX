<?php

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/telegram.php';

header('Content-Type: application/json; charset=utf-8');

function responder($status, $dados)
{
    http_response_code($status);

    echo json_encode(
        $dados,
        JSON_UNESCAPED_UNICODE
    );

    exit;
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->query("
            SELECT
                m.id,
                m.tipo,
                m.quantidade,
                m.data_hora,
                m.custo,
                m.saida_id,
                (
                    SELECT COALESCE(SUM(d.quantidade), 0)
                    FROM movimentacoes d
                    WHERE d.saida_id = m.id
                ) AS devolvido,
                p.pn,
                p.nome
            FROM movimentacoes m
            INNER JOIN produtos p
                ON p.id = m.produto_id
            ORDER BY
                m.data_hora DESC,
                m.id DESC
        ");

        responder(200, [
            'sucesso' => true,
            'dados' => $stmt->fetchAll()
        ]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        responder(405, [
            'sucesso' => false,
            'mensagem' => 'Método não permitido.'
        ]);
    }

    $dados = json_decode(
        file_get_contents('php://input'),
        true
    );

    if (!is_array($dados)) {
        responder(400, [
            'sucesso' => false,
            'mensagem' => 'Dados inválidos.'
        ]);
    }

    $tipoMovimentacao = trim($dados['tipo'] ?? '');
    $quantidade = (int) ($dados['quantidade'] ?? 0);

    if ($quantidade <= 0) {
        responder(400, [
            'sucesso' => false,
            'mensagem' => 'A quantidade deve ser maior que zero.'
        ]);
    }

    if ($tipoMovimentacao === 'devolucao') {
        $saidaId = (int) ($dados['saida_id'] ?? 0);

        $pdo->beginTransaction();

        // Trava a saída para duas devoluções ao mesmo tempo não passarem do total.
        $stmtSaida = $pdo->prepare("
            SELECT id, produto_id, base_id, quantidade, custo
            FROM movimentacoes
            WHERE id = ? AND tipo = 'saida'
            FOR UPDATE
        ");
        $stmtSaida->execute([$saidaId]);
        $saida = $stmtSaida->fetch();

        if (!$saida) {
            $pdo->rollBack();

            responder(404, [
                'sucesso' => false,
                'mensagem' => 'Saída não encontrada.'
            ]);
        }

        $stmtDevolvido = $pdo->prepare("
            SELECT COALESCE(SUM(quantidade), 0)
            FROM movimentacoes
            WHERE saida_id = ?
        ");
        $stmtDevolvido->execute([$saidaId]);
        $restante = (int) $saida['quantidade'] - (int) $stmtDevolvido->fetchColumn();

        if ($quantidade > $restante) {
            $pdo->rollBack();

            responder(400, [
                'sucesso' => false,
                'mensagem' => $restante > 0
                    ? "Só faltam {$restante} unidade(s) para devolver dessa saída."
                    : 'Essa saída já foi devolvida por completo.'
            ]);
        }

        $pdo->prepare("
            INSERT INTO estoque (produto_id, base_id, quantidade, data)
            VALUES (?, ?, ?, NOW())
            ON DUPLICATE KEY UPDATE quantidade = quantidade + VALUES(quantidade), data = NOW()
        ")->execute([$saida['produto_id'], $saida['base_id'], $quantidade]);

        $pdo->prepare("
            INSERT INTO movimentacoes (produto_id, base_id, tipo, quantidade, custo, saida_id)
            VALUES (?, ?, 'devolucao', ?, ?, ?)
        ")->execute([$saida['produto_id'], $saida['base_id'], $quantidade, $saida['custo'], $saidaId]);

        $pdo->commit();

        responder(200, [
            'sucesso' => true,
            'mensagem' => 'Devolução registrada com sucesso.'
        ]);
    }

    if (!in_array($tipoMovimentacao, ['entrada', 'saida'], true)) {
        responder(400, [
            'sucesso' => false,
            'mensagem' => 'Tipo de movimentação inválido.'
        ]);
    }

    $pn = trim($dados['pn'] ?? '');

    if ($pn === '') {
        responder(400, [
            'sucesso' => false,
            'mensagem' => 'Informe o PN.'
        ]);
    }

    // O estoque fica numa base só; as telas não mostram bases.
    $baseId = (int) $pdo->query('SELECT MIN(id) FROM bases')->fetchColumn();

    $pdo->beginTransaction();

    $stmtProduto = $pdo->prepare("
        SELECT id, nome, pn, custo, estoque_minimo
        FROM produtos
        WHERE pn = ?
        FOR UPDATE
    ");
    $stmtProduto->execute([$pn]);
    $produto = $stmtProduto->fetch();

    if (!$produto) {
        $pdo->rollBack();

        responder(404, [
            'sucesso' => false,
            'mensagem' => 'Item não cadastrado. Cadastre em Gerenciar Itens.'
        ]);
    }

    $produtoId = (int) $produto['id'];

    $registrarMovimentacao = $pdo->prepare("
        INSERT INTO movimentacoes (produto_id, base_id, tipo, quantidade, custo)
        VALUES (?, ?, ?, ?, ?)
    ");

    if ($tipoMovimentacao === 'entrada') {
        $pdo->prepare("
            INSERT INTO estoque (produto_id, base_id, quantidade, data)
            VALUES (?, ?, ?, NOW())
            ON DUPLICATE KEY UPDATE quantidade = quantidade + VALUES(quantidade), data = NOW()
        ")->execute([$produtoId, $baseId, $quantidade]);

        $registrarMovimentacao->execute([$produtoId, $baseId, 'entrada', $quantidade, $produto['custo']]);

        $pdo->commit();

        responder(200, [
            'sucesso' => true,
            'mensagem' => 'Entrada registrada com sucesso.'
        ]);
    }

    $stmtEstoque = $pdo->prepare("
        SELECT quantidade
        FROM estoque
        WHERE produto_id = ? AND base_id = ?
        FOR UPDATE
    ");
    $stmtEstoque->execute([$produtoId, $baseId]);
    $estoqueAtual = $stmtEstoque->fetch();

    $quantidadeAntes = $estoqueAtual ? (int) $estoqueAtual['quantidade'] : 0;
    $quantidadeDepois = $quantidadeAntes - $quantidade;

    // QTD negativa deixaria o valor em estoque negativo.
    if ($quantidadeDepois < 0) {
        $pdo->rollBack();

        responder(400, [
            'sucesso' => false,
            'mensagem' => "Saída recusada: há só {$quantidadeAntes} unidade(s) de {$produto['nome']} em estoque. " .
                'Retirar mais do que isso deixaria a quantidade e o valor em estoque negativos.'
        ]);
    }

    $pdo->prepare("
        UPDATE estoque
        SET quantidade = ?, data = NOW()
        WHERE produto_id = ? AND base_id = ?
    ")->execute([$quantidadeDepois, $produtoId, $baseId]);

    $registrarMovimentacao->execute([$produtoId, $baseId, 'saida', $quantidade, $produto['custo']]);

    $pdo->commit();

    $estoqueMinimo = (int) $produto['estoque_minimo'];

    if ($estoqueMinimo > 0 && $quantidadeDepois < $estoqueMinimo) {
        $mensagemTelegram =
            "⚠️ ALERTA DE ESTOQUE\n\n" .
            "Item: {$produto['nome']}\n" .
            "PN: {$produto['pn']}\n" .
            "Estoque atual: {$quantidadeDepois}\n" .
            "Estoque mínimo: {$estoqueMinimo}\n\n" .
            "O estoque ficou abaixo do mínimo após uma retirada.";

        // A saída já foi salva: falha no aviso não pode virar erro e causar retirada repetida.
        try {
            enviarTelegram($mensagemTelegram);
        } catch (Throwable $erroTelegram) {
            error_log('Falha ao enviar alerta Telegram: ' . get_class($erroTelegram));
        }
    }

    responder(200, [
        'sucesso' => true,
        'mensagem' => 'Saída registrada com sucesso.'
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    responder(500, [
        'sucesso' => false,
        'mensagem' => 'Erro ao processar a movimentação.'
    ]);
}
