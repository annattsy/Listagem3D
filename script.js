// A URL base do nosso servidor.
const API_URL = 'http://localhost:3000';

let contadorInterval;

// Função para buscar e renderizar a fila do servidor
async function carregarFila() {
  const response = await fetch(`${API_URL}/fila`);
  const data = await response.json();
  
  const filaUl = document.getElementById("fila");
  const andamentoUl = document.getElementById("andamento");
  
  filaUl.innerHTML = '';
  andamentoUl.innerHTML = '';

  if (contadorInterval) {
    clearInterval(contadorInterval);
  }

  // Renderiza o item em andamento e inicia o contador
  if (data.emAndamento) {
    const itemHtml = criarItemHTML(data.emAndamento);
    andamentoUl.appendChild(itemHtml);
    
    let segundosRestantes = data.emAndamento.tempoRestante;
    const contadorSpan = andamentoUl.querySelector('.contador');
    
    if (data.emAndamento.status === 'em andamento' && contadorSpan) {
      function formatarTempo(s) {
        const horas = Math.floor(s / 3600);
        const minutos = Math.floor((s % 3600) / 60);
        const segundos = s % 60;
        
        return [horas, minutos, segundos]
          .map(v => v < 10 ? "0" + v : v)
          .join(":");
      }

      contadorInterval = setInterval(() => {
        if (segundosRestantes > 0) {
          segundosRestantes--;
          contadorSpan.textContent = `(${formatarTempo(segundosRestantes)} restantes)`;
        } else {
          clearInterval(contadorInterval);
          carregarFila();
        }
      }, 1000);
    }
  }

  // Renderiza a fila de espera
  data.fila.forEach(item => {
    const itemHtml = criarItemHTML(item);
    filaUl.appendChild(itemHtml);
  });
}

// Criar o HTML para cada item da lista.
function criarItemHTML(item) {
  const li = document.createElement("li");
  const duracaoTexto = item.tipoTempo === "min" ? `${item.duracao} min` : `${item.duracao} h`;
  
  // Nova função para formatar o tempo em HH:MM:SS
  function formatarTempo(s) {
      const horas = Math.floor(s / 3600);
      const minutos = Math.floor((s % 3600) / 60);
      const segundos = s % 60;
      
      return [horas, minutos, segundos]
        .map(v => v < 10 ? "0" + v : v)
        .join(":");
  }

  const tempoFormatado = item.tempoRestante !== null ? formatarTempo(item.tempoRestante) : '';
  const contadorHtml = item.status !== 'esperando' ? `<span class="contador">(${tempoFormatado} restantes)</span>` : '';

  const botoesHtml = criarBotoesHTML(item.status);

  li.innerHTML = `
    <div>
      <span><strong>${item.nome}</strong> – ${duracaoTexto}* ${contadorHtml}</span>
      <p class="disclaimer">(aproximadamente)</p>
    </div>
    <div class="item-buttons">
      ${botoesHtml}
    </div>
  `;
  return li;
}

// Função para criar os botões com base no status do item
function criarBotoesHTML(status) {
  switch (status) {
    case 'esperando':
      return '<button class="start">Iniciar</button><button class="finish">Remover</button>';
    case 'em andamento':
      return '<button class="pause">Pausar</button><button class="cancel">Cancelar</button>';
    case 'pausado':
      return '<button class="continue">Continuar</button><button class="cancel">Cancelar</button>';
    default:
      return '';
  }
}

// Lida com todos os cliques nas listas, usando delegação de eventos
document.getElementById("fila").addEventListener('click', async (event) => {
  if (event.target.classList.contains('start')) {
    await iniciar();
  } else if (event.target.classList.contains('finish')) {
    await remover(event.target);
  }
});

document.getElementById("andamento").addEventListener('click', async (event) => {
  if (event.target.classList.contains('pause')) {
    await pausar();
  } else if (event.target.classList.contains('continue')) {
    await continuar();
  } else if (event.target.classList.contains('cancel')) {
    await cancelar();
  }
});

async function adicionar() {
  const nome = document.getElementById("nome").value;
  const duracao = parseInt(document.getElementById("duracao").value);
  const tipoTempo = document.getElementById("tipoTempo").value;

  if (!nome) {
    alert("Selecione um nome da lista!");
    return;
  }

  await fetch(`${API_URL}/adicionar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome, duracao, tipoTempo })
  });
  
  carregarFila();
  document.getElementById("nome").value = "";
  document.getElementById("tipoTempo").value = "min";
  atualizarRange();
}

async function iniciar() {
  // Verifica se já existe uma impressão em andamento
  const response = await fetch(`${API_URL}/fila`);
  const data = await response.json();
  
  if (data.emAndamento) {
    alert("Já existe uma impressão em andamento. Espere a sua vez!");
    return;
  }
  
  await fetch(`${API_URL}/iniciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  carregarFila();
}

async function pausar() {
  await fetch(`${API_URL}/pausar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  carregarFila();
}

async function continuar() {
  await fetch(`${API_URL}/continuar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  carregarFila();
}

async function cancelar() {
  if (confirm("Tem certeza que deseja cancelar a impressão?")) {
    await fetch(`${API_URL}/cancelar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    carregarFila();
  }
}

async function remover(botao) {
  const itemElement = botao.closest("li");
  const nome = itemElement.querySelector('strong').textContent;
  const duracaoTexto = itemElement.querySelector('span').textContent;
  const match = duracaoTexto.match(/(\d+) (min|h)/);
  
  let duracao = 0;
  let tipoTempo = '';
  if (match) {
    duracao = parseInt(match[1]);
    tipoTempo = match[2];
  }

  await fetch(`${API_URL}/remover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome, duracao, tipoTempo })
  });
  
  carregarFila();
}

function atualizarRange() {
  const tipo = document.getElementById("tipoTempo").value;
  const duracao = document.getElementById("duracao");
  if (tipo === "min") {
    duracao.max = 59;
  } else {
    duracao.max = 10;
  }
  duracao.value = 1;
  atualizarValor();
}

function atualizarValor() {
  const valor = document.getElementById("duracao").value;
  const tipo = document.getElementById("tipoTempo").value;
  document.getElementById("valorDuracao").textContent = valor + (tipo === "min" ? " min" : " h");
}

atualizarRange();
carregarFila();