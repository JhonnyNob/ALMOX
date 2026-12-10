<?php

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');

try {
    // Uma linha por item; o estoque soma todas as bases.
    $dados = $pdo->query("
        SELECT
            p.id,
            p.pn,
            p.nome,
            COALESCE(SUM(e.quantidade), 0) AS quantidade,
            MAX(e.data) AS data,
            p.custo AS vlr_unit,
            COALESCE(SUM(e.quantidade), 0) * p.custo AS vlr_total,
            p.estoque_minimo AS min
        FROM produtos p
        LEFT JOIN estoque e
            ON e.produto_id = p.id
        GROUP BY p.id
        ORDER BY p.nome ASC
    ")->fetchAll();

    echo json_encode([
        'sucesso' => true,
        'dados' => $dados
    ]);
} catch (PDOException $e) {
    http_response_code(500);

    echo json_encode([
        'sucesso' => false,
        'mensagem' => 'Erro ao carregar os itens.'
    ]);
}
