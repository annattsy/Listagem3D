// server.js

// Importa os módulos necessários
const express = require('express');
const cors = require('cors');

// Inicializa o aplicativo Express
const app = express();
const PORT = 3000;

// Middleware para processar JSON e habilitar o CORS
app.use(express.json());
app.use(cors());

// Variável para armazenar a fila e os itens em andamento
let filaDeImpressao = [];
let emAndamento = null;

// Rota para obter a fila completa
app.get('/fila', (req, res) => {
  let itemComTempoRestante = null;
  if (emAndamento && emAndamento.status === 'em andamento') {
    const tempoTotalMs = emAndamento.tipoTempo === 'min' 
      ? emAndamento.duracao * 60 * 1000 
      : emAndamento.duracao * 60 * 60 * 1000;
      
    const tempoPassado = Date.now() - emAndamento.tempoInicio;
    const tempoRestanteMs = tempoTotalMs - tempoPassado;

    if (tempoRestanteMs > 0) {
      itemComTempoRestante = {
        ...emAndamento,
        tempoRestante: Math.ceil(tempoRestanteMs / 1000)
      };
    } else {
      console.log(`Impressão de ${emAndamento.nome} finalizada!`);
      emAndamento = null;
    }
  } else if (emAndamento && emAndamento.status === 'pausado') {
      itemComTempoRestante = {
        ...emAndamento,
        // Mantém o tempo restante que foi salvo quando a impressão foi pausada
        tempoRestante: emAndamento.tempoRestante
      };
  }
  
  res.json({ fila: filaDeImpressao, emAndamento: itemComTempoRestante });
});

// Rota para adicionar um item à fila
app.post('/adicionar', (req, res) => {
  const { nome, duracao, tipoTempo } = req.body;
  if (!nome || !duracao || !tipoTempo) {
    return res.status(400).json({ error: 'Dados incompletos.' });
  }

  const novoItem = { nome, duracao, tipoTempo, status: 'esperando' };
  filaDeImpressao.push(novoItem);
  res.status(201).json({ message: 'Item adicionado à fila', item: novoItem });
});

// Rota para iniciar uma impressão
app.post('/iniciar', (req, res) => {
  if (emAndamento) {
    return res.status(409).json({ error: 'Já existe uma impressão em andamento.' });
  }
  
  const primeiroDaFila = filaDeImpressao.shift();
  if (primeiroDaFila) {
    emAndamento = {
      ...primeiroDaFila,
      status: 'em andamento',
      tempoInicio: Date.now()
    };

    res.json({ message: 'Impressão iniciada', item: emAndamento });
  } else {
    res.status(404).json({ error: 'Nenhum item na fila para iniciar.' });
  }
});

// Rota para pausar a impressão
app.post('/pausar', (req, res) => {
  if (emAndamento && emAndamento.status === 'em andamento') {
    const tempoTotalMs = emAndamento.tipoTempo === 'min' 
      ? emAndamento.duracao * 60 * 1000 
      : emAndamento.duracao * 60 * 60 * 1000;
    const tempoPassado = Date.now() - emAndamento.tempoInicio;
    const tempoRestanteMs = tempoTotalMs - tempoPassado;

    emAndamento.status = 'pausado';
    emAndamento.tempoRestante = Math.ceil(tempoRestanteMs / 1000); // Salva o tempo restante
    res.json({ message: 'Impressão pausada', item: emAndamento });
  } else {
    res.status(404).json({ error: 'Nenhuma impressão em andamento para pausar.' });
  }
});

// Rota para continuar a impressão
app.post('/continuar', (req, res) => {
  if (emAndamento && emAndamento.status === 'pausado') {
    emAndamento.status = 'em andamento';
    emAndamento.tempoInicio = Date.now() - (
      (emAndamento.tipoTempo === 'min' ? emAndamento.duracao * 60 : emAndamento.duracao * 60 * 60) - emAndamento.tempoRestante
    ) * 1000;
    emAndamento.tempoRestante = null;
    res.json({ message: 'Impressão continuada', item: emAndamento });
  } else {
    res.status(404).json({ error: 'Nenhuma impressão pausada para continuar.' });
  }
});

// Rota para cancelar a impressão
app.post('/cancelar', (req, res) => {
  if (emAndamento) {
    console.log(`Impressão de ${emAndamento.nome} cancelada.`);
    emAndamento = null;
    res.json({ message: 'Impressão cancelada.' });
  } else {
    res.status(404).json({ error: 'Nenhuma impressão para cancelar.' });
  }
});

// Rota para remover um item da fila
app.post('/remover', (req, res) => {
  const { nome, duracao, tipoTempo } = req.body;
  const index = filaDeImpressao.findIndex(item => 
    item.nome === nome && item.duracao === duracao && item.tipoTempo === tipoTempo
  );

  if (index > -1) {
    const itemRemovido = filaDeImpressao.splice(index, 1);
    res.json({ message: 'Item removido da fila', item: itemRemovido[0] });
  } else {
    res.status(404).json({ error: 'Item não encontrado na fila.' });
  }
});

// Inicia o servidor
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});