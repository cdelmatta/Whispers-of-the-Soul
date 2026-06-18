INSERT INTO accounts (username, password_hash)
VALUES 
('Antonio', '$2b$10$DwxYP6Tg5FFRJkgSQDyS9.QK0MjTGp3GUMM6M0NYjPNvf/tBdGF96');

INSERT INTO characters (
    account_id,
    name,
    level,
    xp,
    gold,
    hp,
    max_hp,
    mana,
    max_mana,
    x,
    y,
    current_map,
    strength,
    defense,
    agility,
    intelligence
)
VALUES (
    1,
    'Eryndor',
    1,
    0,
    25,
    100,
    100,
    50,
    50,
    100,
    200,
    'dead_forest',
    10,
    5,
    6,
    4
);

INSERT INTO items (name, type, description, attack, defense, value, stackable)
VALUES
('Espada Enferrujada', 'weapon', 'Uma espada velha, marcada por batalhas esquecidas.', 5, 0, 10, FALSE),
('Manto Rasgado', 'armor', 'Um manto escuro usado por viajantes perdidos.', 0, 2, 8, FALSE),
('Poção Pequena de Vida', 'consumable', 'Restaura uma pequena quantidade de HP.', 0, 0, 5, TRUE),
('Fragmento de Alma', 'material', 'Um pequeno fragmento frio, carregado de memórias antigas.', 0, 0, 3, TRUE),
('Madeira Seca', 'material', 'Madeira retirada de árvores mortas da floresta.', 0, 0, 2, TRUE);

INSERT INTO inventories (character_id, item_id, quantity)
VALUES
(1, 1, 1),
(1, 2, 1),
(1, 3, 3),
(1, 4, 5);
