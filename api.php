<?php
header("Content-Type: application/json");

function handlePhpError($errno, $errstr, $errfile, $errline) {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    echo json_encode([
        "error" => "Erro interno do servidor",
        "details" => "$errstr in $errfile on line $errline"
    ]);
    exit();
}

set_error_handler("handlePhpError");
set_exception_handler(function ($exception) {
    handlePhpError(E_ERROR, $exception->getMessage(), $exception->getFile(), $exception->getLine());
});

ob_start();

include "db.php";

if (!$conn) {
    ob_end_clean(); 
    echo json_encode(["error" => "Erro de conexão com o banco de dados."]);
    exit;
}

$action = $_REQUEST["action"] ?? "";

try {
    if ($action == "list") {
    $filtro = $_GET["filtro"] ?? "";
    $uServidor = $_GET["uServidor"] ?? "";

        
        $query = "SELECT c.cod_cliente, c.nome_completo_cliente as nome, c.celular as telefone, 
                         COALESCE(b.motivo, NULL) as motivo_blacklist
                  FROM mw_dim_cliente c
                  LEFT JOIN c_campanha_blacklist b ON c.cod_cliente = b.cod_cliente";
        
        $params = [];
        $where = [];
        $paramIndex = 1;
        if ($filtro !== "") {
            $where[] = "(lower(c.nome_completo_cliente) ILIKE lower($" . $paramIndex . ") OR REPLACE(c.celular, ' ', '') ILIKE REPLACE($" . $paramIndex . ", ' ', ''))";
            $params[] = "%" . $filtro . "%";
            $paramIndex++;
        }
        
        if ($uServidor === "") {
            ob_end_clean();
            echo json_encode(["error" => "Parâmetro uServidor obrigatório.", "debug_uServidor" => $uServidor, "debug_GET" => $_GET]);
            exit;
        }
        if ($uServidor !== "_all_") {
            $where[] = "c.origin_id = $" . $paramIndex;
            $params[] = $uServidor;
            $paramIndex++;
        }
        if (count($where) > 0) {
            $query .= " WHERE " . implode(" AND ", $where);
        }

        $query .= " ORDER BY c.nome_completo_cliente ASC";
        $query .= " LIMIT 100";

        if (!empty($params)) {
            $result = pg_query_params($conn, $query, $params);
        } else {
            $result = pg_query($conn, $query);
        }

        if (!$result) {
            throw new Exception("Erro na consulta ao banco de dados: " . pg_last_error($conn));
        }

        $data = [];
        while ($row = pg_fetch_assoc($result)) {
            $data[] = $row;
        }
        ob_end_clean();
        echo json_encode($data);

    } elseif ($action == "blacklist") {
        $cod_cliente = $_POST["cod_cliente"] ?? "";
        $motivo      = $_POST["motivo"] ?? "";

        if (!$cod_cliente || !$motivo) {
            throw new Exception("cod_cliente e motivo obrigatórios");
        }

        $check_query = "SELECT 1 FROM c_campanha_blacklist WHERE cod_cliente = $1";
        $check_result = pg_query_params($conn, $check_query, [$cod_cliente]);
        $insert_result = pg_query_params(
            $conn,
            "INSERT INTO c_campanha_blacklist (cod_cliente, motivo, data_criacao) 
             VALUES ($1, $2, (NOW() AT TIME ZONE 'America/Sao_Paulo'))",
            [$cod_cliente, $motivo]
        );

        if (!$insert_result) {
            throw new Exception("Erro ao inserir na blacklist: " . pg_last_error($conn));
        }

        ob_end_clean();
        echo json_encode(["status" => "ok"]);

    } elseif ($action == "remover_blacklist") {
        $cod_cliente = $_POST["cod_cliente"] ?? "";
        if (!$cod_cliente) {
            throw new Exception("cod_cliente obrigatório para remover da blacklist");
        }

        $delete_result = pg_query_params(
            $conn,
            "DELETE FROM c_campanha_blacklist WHERE cod_cliente = $1",
            [$cod_cliente]
        );

        if (!$delete_result) {
            throw new Exception("Erro ao remover da blacklist: " . pg_last_error($conn));
        }

        ob_end_clean(); 
        echo json_encode(["status" => "ok"]);

    } else {
        ob_end_clean();
        echo json_encode(["error" => "Ação inválida."]);
    }
} catch (Exception $e) {
    ob_end_clean();
    echo json_encode(["error" => $e->getMessage()]);
}
?>