async function carregarClientes(filtro = "") {
  let tbody = document.querySelector("#tabela tbody");
  tbody.innerHTML = `<tr><td colspan="5" style="text-align: center;">Carregando...</td></tr>`;

  const uServidor = new URLSearchParams(window.location.search).get("uServidor");
  if (!uServidor) {
    tbody.innerHTML = `<tr><td colspan="5" style="color: red; text-align: center;">Erro: Parâmetro uServidor obrigatório na URL.</td></tr>`;
    return;
  }

  try {
      let res = await fetch(`api.php?action=list&filtro=${encodeURIComponent(filtro)}&uServidor=${encodeURIComponent(uServidor)}`);
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    let data = await res.json();

    tbody.innerHTML = "";

    if (data && typeof data === 'object' && data.error) {
      tbody.innerHTML = `<tr><td colspan="5" style="color: red; text-align: center;">Erro da API: ${data.error}</td></tr>`;
      console.error("Erro da API:", data.error);
      return;
    }

    if (!Array.isArray(data)) {
      tbody.innerHTML = `<tr><td colspan="5" style="color: red; text-align: center;">Formato de dados inesperado da API.</td></tr>`;
      console.error("Formato de dados inesperado:", data);
      return;
    }

    const motivosBlacklist = [
      { value: "", text: "Selecione o motivo" },
      { value: "Número incorreto", text: "Número incorreto" },
      { value: "Não deseja receber contato", text: "Não deseja receber contato" },
      { value: "Outros", text: "Outros" }
    ];

    if (data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center;">Nenhum cliente encontrado.</td></tr>`;
      return;
    }

    data.forEach(item => {
      const telefoneVazio = !item.telefone || item.telefone.trim() === "";
      const telefoneCell = telefoneVazio ? '<span style="color: #888;">N/I</span>' : item.telefone;

      const motivoVazio = !item.motivo_blacklist || item.motivo_blacklist.trim() === "";
      const motivoCell = motivoVazio ? '<span style="color: #888;">N/I</span>' : item.motivo_blacklist;

      let row = `
        <tr>
          <td>${item.cod_cliente}</td>
          <td>${item.nome}</td>
          <td>${telefoneCell}</td>
          <td>${motivoCell}</td>
          <td>
            ${!motivoVazio ? 
              `<button class="btn-green" disabled>Adicionado na Blacklist</button>
               <button class="btn-red" onclick="removerBlacklist('${item.cod_cliente}')">Remover Blacklist</button>` : 
              `<select id="motivo-${item.cod_cliente}">
                ${motivosBlacklist.map(motivo => `<option value="${motivo.value}">${motivo.text}</option>`).join("")}
              </select>
              <button class="btn-red" onclick="adicionarBlacklist('${item.cod_cliente}')">Blacklist</button>`
            }
          </td>
        </tr>
      `;
      tbody.innerHTML += row;
    });
  } catch (error) {
    console.error("Erro ao carregar clientes:", error);
    tbody.innerHTML = `<tr><td colspan="5" style="color: red; text-align: center;">Erro ao carregar dados. Tente novamente mais tarde.</td></tr>`;
  }
}

async function adicionarBlacklist(cod_cliente) {
  let select = document.getElementById("motivo-" + cod_cliente);
  let motivo = select.value;

  if (!motivo) {
    alert("Selecione um motivo antes de adicionar à blacklist.");
    return;
  }

  let formData = new FormData();
  formData.append("action", "blacklist");
  formData.append("cod_cliente", cod_cliente);
  formData.append("motivo", motivo);

  try {
    let res = await fetch("api.php", {
      method: "POST",
      body: formData
    });
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    let data = await res.json();
    if (data.status === "ok") {
      alert("Cliente adicionado à blacklist!");
      carregarClientes(document.getElementById("filtroBusca").value);
    } else if (data.error) {
      alert("Erro: " + data.error);
    }
  } catch (error) {
    console.error("Erro ao adicionar à blacklist:", error);
    alert("Erro ao adicionar à blacklist. Tente novamente.");
  }
}

async function removerBlacklist(cod_cliente) {
  if (!confirm("Tem certeza que deseja remover este cliente da blacklist?")) return;

  let formData = new FormData();
  formData.append("action", "remover_blacklist");
  formData.append("cod_cliente", cod_cliente);

  try {
    let res = await fetch("api.php", {
      method: "POST",
      body: formData
    });
    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }
    let data = await res.json();
    if (data.status === "ok") {
      alert("Cliente removido da blacklist!");
      carregarClientes(document.getElementById("filtroBusca").value);
    } else if (data.error) {
      alert("Erro: " + data.error);
    }
  } catch (error) {
    console.error("Erro ao remover da blacklist:", error);
    alert("Erro ao remover da blacklist. Tente novamente.");
  }
}

document.getElementById("searchBtn").addEventListener("click", () => {
  let filtro = document.getElementById("filtroBusca").value;
  carregarClientes(filtro);
});


document.getElementById("filtroBusca").addEventListener("keypress", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    document.getElementById("searchBtn").click();
  }
});

window.onload = () => carregarClientes();