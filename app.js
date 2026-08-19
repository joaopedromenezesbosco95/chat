/**
 * Chat Local — Sistema de conversas via pasta compartilhada
 * Funciona na rede local sem internet usando File System Access API
 */

const DATA_FILE = 'chat-data.json';
const POLL_INTERVAL = 1800; // ms

let currentUser = null;
let directoryHandle = null;
let data = { users: [], messages: [] };
let activeContact = null; // nome do contato atual
let pollTimer = null;
let lastMessageCount = 0;

// ===== UTILITÁRIOS =====
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function getInitials(name) {
  return name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Hoje';
  if (d.toDateString() === yesterday.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

// ===== FILE SYSTEM =====
async function selectFolder() {
  try {
    directoryHandle = await window.showDirectoryPicker({
      mode: 'readwrite',
      startIn: 'documents'
    });
    return true;
  } catch (err) {
    if (err.name !== 'AbortError') {
      console.error(err);
      showError('Não foi possível acessar a pasta. Use o Chrome ou Edge.');
    }
    return false;
  }
}

async function readData() {
  if (!directoryHandle) return null;

  try {
    const fileHandle = await directoryHandle.getFileHandle(DATA_FILE, { create: true });
    const file = await fileHandle.getFile();
    const text = await file.text();

    if (!text || text.trim() === '') {
      return { users: [], messages: [] };
    }
    return JSON.parse(text);
  } catch (err) {
    console.error('Erro ao ler dados:', err);
    return { users: [], messages: [] };
  }
}

async function writeData(newData) {
  if (!directoryHandle) return false;

  try {
    const fileHandle = await directoryHandle.getFileHandle(DATA_FILE, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(newData, null, 2));
    await writable.close();
    return true;
  } catch (err) {
    console.error('Erro ao gravar dados:', err);
    showToast('Erro ao salvar. Verifique permissões da pasta.');
    return false;
  }
}

// ===== DADOS =====
async function loadData() {
  const loaded = await readData();
  if (loaded) {
    data = loaded;
    // Garante que o usuário atual está na lista
    if (currentUser && !data.users.find(u => u.name === currentUser)) {
      data.users.push({
        name: currentUser,
        lastSeen: new Date().toISOString()
      });
      await writeData(data);
    }
  }
}

async function refreshData() {
  const loaded = await readData();
  if (!loaded) return;

  const hadNew = loaded.messages.length > lastMessageCount;
  data = loaded;
  lastMessageCount = data.messages.length;

  // Atualiza lastSeen do usuário atual
  const me = data.users.find(u => u.name === currentUser);
  if (me) {
    me.lastSeen = new Date().toISOString();
    // Não grava a cada poll para não sobrecarregar — grava só de vez em quando
  }

  renderContacts();
  if (activeContact) {
    renderMessages(activeContact);
  }

  updateStatusBar();
}

// ===== MENSAGENS =====
async function sendMessage(text) {
  if (!text.trim() || !activeContact) return;

  const msg = {
    id: generateId(),
    from: currentUser,
    to: activeContact,
    text: text.trim(),
    time: new Date().toISOString()
  };

  data.messages.push(msg);

  // Atualiza lastSeen
  let me = data.users.find(u => u.name === currentUser);
  if (!me) {
    me = { name: currentUser, lastSeen: msg.time };
    data.users.push(me);
  } else {
    me.lastSeen = msg.time;
  }

  // Garante que o destinatário existe na lista
  if (!data.users.find(u => u.name === activeContact) && activeContact !== 'Grupo Geral') {
    data.users.push({ name: activeContact, lastSeen: null });
  }

  await writeData(data);
  lastMessageCount = data.messages.length;
  renderMessages(activeContact);
  renderContacts();
}

function getConversation(contactName) {
  if (contactName === 'Grupo Geral') {
    return data.messages.filter(m => m.to === 'Grupo Geral' || m.from === 'Grupo Geral');
  }
  return data.messages.filter(m =>
    (m.from === currentUser && m.to === contactName) ||
    (m.from === contactName && m.to === currentUser)
  );
}

function getLastMessage(contactName) {
  const conv = getConversation(contactName);
  return conv.length ? conv[conv.length - 1] : null;
}

// ===== RENDER =====
function renderContacts() {
  const list = document.getElementById('contactsList');
  const search = (document.getElementById('searchInput')?.value || '').toLowerCase();

  // Contatos = todos os usuários + Grupo Geral
  let contacts = [{ name: 'Grupo Geral', isGroup: true }];

  data.users
    .filter(u => u.name !== currentUser)
    .forEach(u => contacts.push(u));

  // Também inclui pessoas que já enviaram mensagem mas ainda não estão em users
  data.messages.forEach(m => {
    if (m.from !== currentUser && m.from !== 'Grupo Geral' && !contacts.find(c => c.name === m.from)) {
      contacts.push({ name: m.from });
    }
    if (m.to !== currentUser && m.to !== 'Grupo Geral' && !contacts.find(c => c.name === m.to)) {
      contacts.push({ name: m.to });
    }
  });

  if (search) {
    contacts = contacts.filter(c => c.name.toLowerCase().includes(search));
  }

  // Ordena: Grupo primeiro, depois por última mensagem
  contacts.sort((a, b) => {
    if (a.name === 'Grupo Geral') return -1;
    if (b.name === 'Grupo Geral') return 1;
    const la = getLastMessage(a.name);
    const lb = getLastMessage(b.name);
    if (!la && !lb) return a.name.localeCompare(b.name);
    if (!la) return 1;
    if (!lb) return -1;
    return new Date(lb.time) - new Date(la.time);
  });

  list.innerHTML = contacts.map(c => {
    const last = getLastMessage(c.name);
    const isActive = activeContact === c.name;
    const preview = last
      ? (last.from === currentUser ? 'Você: ' : '') + last.text
      : 'Nenhuma mensagem ainda';
    const time = last ? formatTime(last.time) : '';

    return `
      <div class="contact-item ${isActive ? 'active' : ''}" onclick="openChat('${c.name.replace(/'/g, "\\'")}')">
        <div class="avatar-wrapper">
          <div class="avatar">${c.isGroup ? '👥' : getInitials(c.name)}</div>
        </div>
        <div class="contact-info">
          <div class="contact-top">
            <span class="contact-name">${c.name}</span>
            <span class="contact-time">${time}</span>
          </div>
          <div class="contact-bottom">
            <span class="contact-preview">${escapeHtml(preview)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderMessages(contactName) {
  const container = document.getElementById('chatMessages');
  const conv = getConversation(contactName);

  if (conv.length === 0) {
    container.innerHTML = `
      <div class="empty-chat" style="height:100%;">
        <div class="big-icon">💬</div>
        <h2>Nenhuma mensagem ainda</h2>
        <p>Envie a primeira mensagem para começar a conversa.</p>
      </div>
    `;
    return;
  }

  let html = '';
  let lastDate = '';

  conv.forEach(msg => {
    const dateLabel = formatDate(msg.time);
    if (dateLabel !== lastDate) {
      html += `<div class="date-separator"><span>${dateLabel}</span></div>`;
      lastDate = dateLabel;
    }

    const isOut = msg.from === currentUser;
    const showName = contactName === 'Grupo Geral' && !isOut;

    html += `
      <div class="message ${isOut ? 'outgoing' : 'incoming'}">
        ${showName ? `<div class="sender-name">${escapeHtml(msg.from)}</div>` : ''}
        <div>${escapeHtml(msg.text)}</div>
        <div class="meta">${formatTime(msg.time)}</div>
      </div>
    `;
  });

  container.innerHTML = html;
  container.scrollTop = container.scrollHeight;
}

function openChat(name) {
  activeContact = name;
  document.getElementById('emptyState').style.display = 'none';
  document.getElementById('activeChat').style.display = 'flex';

  document.getElementById('chatContactName').textContent = name;
  document.getElementById('chatContactAvatar').textContent = name === 'Grupo Geral' ? '👥' : getInitials(name);
  document.getElementById('chatStatus').textContent = name === 'Grupo Geral' ? 'Grupo da sala' : 'Conversa privada';

  renderMessages(name);
  renderContacts();

  // Foco no input
  document.getElementById('messageInput').focus();
}

function updateStatusBar() {
  const el = document.getElementById('statusBar');
  if (!el) return;
  const others = data.users.filter(u => u.name !== currentUser).length;
  el.innerHTML = `
    <span>Pasta conectada • ${data.messages.length} mensagens</span>
    <span class="online-count">${others} contato${others !== 1 ? 's' : ''}</span>
  `;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ===== SETUP =====
function showError(msg) {
  const el = document.getElementById('setupError');
  el.textContent = msg;
  el.classList.add('show');
}

async function startChat() {
  const nameInput = document.getElementById('userName');
  const name = nameInput.value.trim();

  if (!name || name.length < 2) {
    showError('Digite um nome com pelo menos 2 caracteres.');
    return;
  }

  if (name.toLowerCase() === 'grupo geral') {
    showError('Esse nome é reservado. Escolha outro.');
    return;
  }

  // Verifica suporte
  if (!window.showDirectoryPicker) {
    showError('Seu navegador não suporta acesso a pastas. Use o Google Chrome ou Microsoft Edge.');
    return;
  }

  const ok = await selectFolder();
  if (!ok) return;

  currentUser = name;

  // Carrega ou cria os dados
  await loadData();

  // Adiciona o usuário se ainda não existir
  if (!data.users.find(u => u.name === currentUser)) {
    data.users.push({
      name: currentUser,
      lastSeen: new Date().toISOString()
    });
    await writeData(data);
  }

  lastMessageCount = data.messages.length;

  // Troca de tela
  document.getElementById('setupScreen').style.display = 'none';
  document.getElementById('app').classList.add('active');

  document.getElementById('myName').textContent = currentUser;
  document.getElementById('myAvatar').textContent = getInitials(currentUser);

  renderContacts();
  updateStatusBar();

  // Inicia o polling
  pollTimer = setInterval(refreshData, POLL_INTERVAL);

  showToast('Conectado! Conversas sincronizadas pela pasta.');
}

// ===== EVENTOS =====
document.addEventListener('DOMContentLoaded', () => {
  // Enter no nome
  document.getElementById('userName').addEventListener('keydown', e => {
    if (e.key === 'Enter') startChat();
  });

  // Enviar mensagem
  const input = document.getElementById('messageInput');
  const sendBtn = document.getElementById('sendBtn');

  function trySend() {
    const text = input.value;
    if (text.trim()) {
      sendMessage(text);
      input.value = '';
    }
  }

  sendBtn.addEventListener('click', trySend);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      trySend();
    }
  });

  // Busca
  document.getElementById('searchInput')?.addEventListener('input', renderContacts);
});

// Permite chamar openChat do HTML
window.openChat = openChat;
window.startChat = startChat;
