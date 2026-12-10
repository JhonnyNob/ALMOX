-- Estrutura do banco do ALMOX. Cria tudo do zero num banco vazio:
--   mysql -u USUARIO -p NOME_DO_BANCO < sql/schema.sql
-- Inclui só a base padrão, nenhum item.

SET NAMES utf8mb4;
-- As tabelas saem em ordem alfabética; as chaves estrangeiras são checadas no fim.
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE `bases` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nome` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nome` (`nome`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `estoque` (
  `produto_id` int NOT NULL,
  `base_id` int NOT NULL,
  `quantidade` int NOT NULL DEFAULT '0',
  `data` datetime DEFAULT NULL,
  PRIMARY KEY (`produto_id`,`base_id`),
  KEY `base_id` (`base_id`),
  CONSTRAINT `estoque_ibfk_1` FOREIGN KEY (`produto_id`) REFERENCES `produtos` (`id`),
  CONSTRAINT `estoque_ibfk_2` FOREIGN KEY (`base_id`) REFERENCES `bases` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `kit_itens` (
  `kit_id` int NOT NULL,
  `produto_id` int NOT NULL,
  PRIMARY KEY (`kit_id`,`produto_id`),
  KEY `produto_id` (`produto_id`),
  CONSTRAINT `kit_itens_ibfk_1` FOREIGN KEY (`kit_id`) REFERENCES `kits` (`id`) ON DELETE CASCADE,
  CONSTRAINT `kit_itens_ibfk_2` FOREIGN KEY (`produto_id`) REFERENCES `produtos` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `kits` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nome` varchar(150) NOT NULL,
  `base_id` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `base_id` (`base_id`),
  CONSTRAINT `kits_ibfk_1` FOREIGN KEY (`base_id`) REFERENCES `bases` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `movimentacoes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `produto_id` int NOT NULL,
  `base_id` int NOT NULL,
  `tipo` enum('entrada','saida','ajuste','devolucao') NOT NULL,
  `quantidade` int NOT NULL,
  `custo` decimal(12,2) DEFAULT NULL,
  `data_hora` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `saida_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `produto_id` (`produto_id`),
  KEY `base_id` (`base_id`),
  KEY `saida_id` (`saida_id`),
  CONSTRAINT `movimentacoes_ibfk_1` FOREIGN KEY (`produto_id`) REFERENCES `produtos` (`id`),
  CONSTRAINT `movimentacoes_ibfk_2` FOREIGN KEY (`base_id`) REFERENCES `bases` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE `produtos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `pn` varchar(60) NOT NULL,
  `nome` varchar(150) NOT NULL,
  `custo` decimal(12,2) NOT NULL DEFAULT '0.00',
  `estoque_minimo` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `pn` (`pn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Base única onde o estoque fica. As telas não mostram bases.
INSERT INTO `bases` VALUES (1,'Principal');

SET FOREIGN_KEY_CHECKS = 1;
