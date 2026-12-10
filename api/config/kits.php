<?php

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');

function responder($status, $dados)
{
    http_response_code($status);
    echo json_encode($dados);
    exit;
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $kits = $pdo->query("
            SELECT k.id, k.nome
            FROM kits k
            ORDER BY k.nome ASC
        ")->fetchAll();

        $itens = $pdo->query("
            SELECT
                ki.kit_id,
                p.id AS produto_id,
                p.pn,
                p.nome,
                COALESCE(e.quantidade, 0) AS quantidade,
                NULLIF(p.estoque_minimo, 0) AS minimo
            FROM kit_itens ki
            JOIN kits k ON k.id = ki.kit_id
            JOIN produtos p ON p.id = ki.produto_id
            LEFT JOIN estoque e
                ON e.produto_id = p.id
               AND e.base_id = k.base_id
            ORDER BY p.nome ASC
        ")->fetchAll();

        foreach ($kits as &$kit) {
            $kit['itens'] = array_values(array_filter(
                $itens,
                fn($item) => (int) $item['kit_id'] === (int) $kit['id']
            ));
        }

        responder(200, ['sucesso' => true, 'dados' => $kits]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        responder(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
    }

    $dados = json_decode(file_get_contents('php://input'), true) ?? [];
    $acao = $dados['acao'] ?? '';
    $kitId = (int) ($dados['kit_id'] ?? 0);
    $nome = trim($dados['nome'] ?? '');

    if ($acao === 'criar' || $acao === 'editar') {
        if ($nome === '') {
            responder(400, ['sucesso' => false, 'mensagem' => 'Informe o nome da pasta.']);
        }

        // As telas não mostram bases: a pasta usa a base padrão do estoque.
        $baseId = (int) $pdo->query('SELECT MIN(id) FROM bases')->fetchColumn();

        if ($acao === 'criar') {
            $pdo->prepare('INSERT INTO kits (nome, base_id) VALUES (?, ?)')
                ->execute([$nome, $baseId]);

            responder(200, ['sucesso' => true, 'mensagem' => 'Pasta criada.']);
        }

        $pdo->prepare('UPDATE kits SET nome = ? WHERE id = ?')
            ->execute([$nome, $kitId]);

        responder(200, ['sucesso' => true, 'mensagem' => 'Pasta atualizada.']);
    }

    if ($acao === 'excluir') {
        $pdo->prepare('DELETE FROM kits WHERE id = ?')->execute([$kitId]);

        responder(200, ['sucesso' => true, 'mensagem' => 'Pasta excluída.']);
    }

    if ($acao === 'adicionar_item') {
        $stmt = $pdo->prepare('SELECT id FROM produtos WHERE pn = ?');
        $stmt->execute([trim($dados['pn'] ?? '')]);
        $produto = $stmt->fetch();

        if (!$produto) {
            responder(404, ['sucesso' => false, 'mensagem' => 'Item não encontrado. Confira o PN.']);
        }

        $stmt = $pdo->prepare('SELECT id FROM kits WHERE id = ?');
        $stmt->execute([$kitId]);

        if (!$stmt->fetch()) {
            responder(404, ['sucesso' => false, 'mensagem' => 'Pasta não encontrada.']);
        }

        $pdo->prepare('INSERT IGNORE INTO kit_itens (kit_id, produto_id) VALUES (?, ?)')
            ->execute([$kitId, $produto['id']]);

        responder(200, ['sucesso' => true, 'mensagem' => 'Item adicionado à pasta.']);
    }

    if ($acao === 'remover_item') {
        $pdo->prepare('DELETE FROM kit_itens WHERE kit_id = ? AND produto_id = ?')
            ->execute([$kitId, (int) ($dados['produto_id'] ?? 0)]);

        responder(200, ['sucesso' => true, 'mensagem' => 'Item removido da pasta.']);
    }

    responder(400, ['sucesso' => false, 'mensagem' => 'Ação inválida.']);
} catch (PDOException $e) {
    error_log('Erro kits: ' . $e->getMessage());

    responder(500, ['sucesso' => false, 'mensagem' => 'Erro ao processar as pastas.']);
}
