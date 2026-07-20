import { BACKEND_PORT } from './config.js';
import { initThreads } from './threads.js';
import { renderProfileScreen } from './profile.js';

const main = document.querySelector('main');
const baseUrl = `http://localhost:${BACKEND_PORT}`;
let cleanupDashboard = null;

const THREAD_CACHE_KEY = 'latestThreadCache';

const getCachedThread = () => {
  try {
    const raw = localStorage.getItem(THREAD_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const setCachedThread = (thread) => {
  try {
    localStorage.setItem(THREAD_CACHE_KEY, JSON.stringify(thread));
  } catch {
    // no-op for storage failures
  }
};

const parseHashRoute = () => {
  const h = (window.location.hash || '').replace(/^#\/?/, '');
  if (!h) return { type: 'dashboard' };
  if (h === 'profile') return { type: 'profile-self' };
  if (h.startsWith('profile=')) return { type: 'profile', userId: h.slice('profile='.length) };
  if (h.startsWith('thread=')) return { type: 'thread', threadId: h.slice('thread='.length) };
  return { type: 'dashboard' };
};

const clear = (node) => { while (node.firstChild) node.removeChild(node.firstChild); };
const el = (tag, attrs = {}, children = []) => {
  const n = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'className') n.className = v;
    else if (k === 'innerText') n.innerText = v;
    else n.setAttribute(k, v);
  });
  children.forEach((c) => n.appendChild(c));
  return n;
};

const formField = (labelText, inputNode) => {
  const row = el('div', { className: 'form-field' });
  const lab = el('label', { className: 'form-label', innerText: labelText });
  lab.setAttribute('for', inputNode.id);
  row.appendChild(lab);
  row.appendChild(inputNode);
  return row;
};

const showError = (msg) => {
  const old = document.getElementById('error-container');
  if (old) old.remove();
  const close = el('button', { id: 'error-close', type: 'button', innerText: 'x' });
  const text = el('div', { innerText: msg });
  const box = el('div', { id: 'error-container' }, [close, text]);
  close.addEventListener('click', () => box.remove());
  document.body.appendChild(box);
};

const parseJsonResponse = (response) => response.text().then((text) => {
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      return Promise.reject(new Error(
        response.ok ? 'Invalid JSON from server' : `Request failed (${response.status})`,
      ));
    }
  }
  if (!response.ok) {
    const msg = (data && data.error) ? data.error : `Request failed (${response.status})`;
    return Promise.reject(new Error(msg));
  }
  if (data && data.error) return Promise.reject(new Error(data.error));
  return data;
});

const apiPost = (path, body) => fetch(`${baseUrl}${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
}).then(parseJsonResponse);

const token = () => localStorage.getItem('token');
const authHeaders = () => ({ Authorization: `Bearer ${token()}` });

const apiPostAuth = (path, body) => {
  if (!navigator.onLine) return Promise.reject(new Error('You are offline.'));
  return fetch(`${baseUrl}${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...authHeaders() },
  body: JSON.stringify(body),
}).then(parseJsonResponse);
};

const apiGet = (path, query = '') => fetch(`${baseUrl}${path}${query ? `?${query}` : ''}`, {
  method: 'GET',
  headers: { 'Content-Type': 'application/json', ...authHeaders() },
}).then(parseJsonResponse);

const apiDelete = (path, query = '', body) => {
  if (!navigator.onLine) return Promise.reject(new Error('You are offline.'));
  const q = query ? `?${query}` : '';
  return fetch(`${baseUrl}${path}${q}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).then(parseJsonResponse);
};

const apiPut = (path, query, body) => {
  if (!navigator.onLine) return Promise.reject(new Error('You are offline.'));
  const q = query ? `?${query}` : '';
  return fetch(`${baseUrl}${path}${q}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body || {}),
  }).then(parseJsonResponse);
};

const readAuthPayload = (data) => {
  if (!data || typeof data !== 'object') return null;
  const tokenValue = typeof data.token === 'string' ? data.token : null;
  const fromTop = data.userId != null ? data.userId : data.id;
  const fromNested = data.user && (data.user.userId != null ? data.user.userId : data.user.id);
  const userIdValue = fromTop != null ? fromTop : fromNested;
  if (!tokenValue || userIdValue == null) return null;
  return { tokenValue, userIdValue };
};

const renderDashboard = (route = null) => {
  if (cleanupDashboard) {
    cleanupDashboard();
    cleanupDashboard = null;
  }
  clear(main);
  const headerRow = el('div', { className: 'dashboard-toolbar' });
  const create = el('button', { id: 'create-thread-button', type: 'button', innerText: 'Create' });
  const getUserId = () => localStorage.getItem('userId');
  const openProfile = (uid) => {
    const me = getUserId();
    const target = String(uid) === String(me) ? '#profile' : `#profile=${uid}`;
    if (window.location.hash !== target) window.location.hash = target;
    return renderProfileScreen({
    main,
    clear,
    el,
    apiGet,
    apiPut,
    showError,
    userId: uid,
    viewerId: getUserId(),
    onBack: () => {
      window.location.hash = '';
      renderDashboard();
    },
  });
  };
  const logout = el('button', { id: 'logout-button', type: 'button', innerText: 'Logout' });
  const avatar = el('button', { id: 'avatar-label', type: 'button', innerText: 'My profile' });
  avatar.addEventListener('click', () => {
    const uid = getUserId();
    openProfile(uid);
  });
  logout.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    renderLogin();
  });
  headerRow.appendChild(create);
  headerRow.appendChild(avatar);
  headerRow.appendChild(logout);

  const left = el('div', { id: 'thread-list-container' });
  const right = el('div', { id: 'thread-container' });
  const bodyRow = el('div', { className: 'dashboard-body' }, [left, right]);
  const layout = el('div', { id: 'dashboard-container' }, [headerRow, bodyRow]);
  main.appendChild(layout);

  const threads = initThreads({
    el,
    clear,
    apiGet,
    apiPut,
    apiDelete,
    apiPostAuth,
    showError,
    left,
    right,
    getUserId,
    openProfile,
    onThreadOpen: (tid) => {
      const target = `#thread=${tid}`;
      if (window.location.hash !== target) window.location.hash = target;
    },
    onThreadLoaded: setCachedThread,
    getCachedThread,
  });
  cleanupDashboard = threads.destroy || null;
  const newThreadIdFromResponse = (res) => {
    if (res == null) return null;
    if (typeof res.id === 'number') return res.id;
    if (typeof res.threadId === 'number') return res.threadId;
    if (res.thread && typeof res.thread.id === 'number') return res.thread.id;
    return null;
  };

  const renderCreateThread = () => {
    bodyRow.classList.add('create-thread-screen');
    left.style.display = 'none';
    clear(right);
    const panel = el('div', { className: 'create-thread-panel panel-card' });
    panel.appendChild(el('h2', { className: 'panel-heading', innerText: 'Create thread' }));
    panel.appendChild(el('p', { className: 'panel-hint', innerText: 'Posts appear in the thread list. Private threads are only visible to you and admins.' }));
    const title = el('input', { id: 'create-thread-title', type: 'text', placeholder: 'Title' });
    const bodyField = el('textarea', { id: 'create-thread-body', placeholder: 'Write your question or discussion…' });
    const titleRow = formField('Title', title);
    const bodyFieldRow = formField('Body', bodyField);
    const priv = el('input', { id: 'create-thread-private', type: 'checkbox' });
    const privRow = el('div', { className: 'form-checkbox-row' });
    const privLab = el('label', { className: 'checkbox-label' });
    privLab.appendChild(priv);
    privLab.appendChild(el('span', { innerText: ' Private thread' }));
    privRow.appendChild(privLab);
    const submit = el('button', { id: 'create-thread-submit', type: 'button', innerText: 'Submit' });
    submit.addEventListener('click', () => {
      apiPostAuth('/thread', { title: title.value, content: bodyField.value, isPublic: !priv.checked })
        .then((res) => {
          bodyRow.classList.remove('create-thread-screen');
          left.style.display = '';
          const newId = newThreadIdFromResponse(res);
          return threads.initialLoad().then(() => {
            if (newId != null) return threads.loadAndShowThread(newId);
            return Promise.resolve();
          });
        })
        .catch((e) => {
          bodyRow.classList.remove('create-thread-screen');
          left.style.display = '';
          showError(e.message);
        });
    });
    panel.appendChild(titleRow);
    panel.appendChild(bodyFieldRow);
    panel.appendChild(privRow);
    panel.appendChild(submit);
    right.appendChild(panel);
  };

  create.addEventListener('click', () => renderCreateThread());

  const preferredThreadId = route && route.type === 'thread' ? route.threadId : null;
  threads.initialLoad(preferredThreadId).then(() => {
    if (route && route.type === 'profile-self') openProfile(getUserId());
    if (route && route.type === 'profile' && route.userId) openProfile(route.userId);
  });
};

const renderRegister = () => {
  if (cleanupDashboard) {
    cleanupDashboard();
    cleanupDashboard = null;
  }
  clear(main);
  const email = el('input', { id: 'register-email', type: 'text', placeholder: 'email@example.com' });
  const name = el('input', { id: 'register-name', type: 'text', placeholder: 'Display name' });
  const pw = el('input', { id: 'register-password', type: 'password', placeholder: 'Password' });
  const pw2 = el('input', { id: 'register-confirm-password', type: 'password', placeholder: 'Confirm password' });
  const submit = el('button', { id: 'register-submit', type: 'button', innerText: 'Register' });
  const back = el('button', { type: 'button', className: 'btn-secondary', innerText: 'Back to login' });
  back.addEventListener('click', () => renderLogin());
  submit.addEventListener('click', () => {
    if (pw.value !== pw2.value) return showError('Passwords do not match.');
    const em = email.value.trim();
    const nm = name.value.trim();
    if (!em || !pw.value || !nm) return showError('Please fill in all fields.');
    apiPost('/auth/register', { email: em, password: pw.value, name: nm })
      .then((data) => {
        const auth = readAuthPayload(data);
        if (!auth) return showError('Invalid response from server.');
        localStorage.setItem('token', auth.tokenValue);
        localStorage.setItem('userId', String(auth.userIdValue));
        renderDashboard(parseHashRoute());
      })
      .catch((e) => showError(e.message));
  });
  const regCard = el('div', { className: 'auth-card' });
  regCard.appendChild(el('h2', { className: 'auth-title', innerText: 'Create account' }));
  const regAct = el('div', { className: 'auth-actions' });
  regAct.appendChild(submit);
  regAct.appendChild(back);
  regCard.appendChild(formField('Email', email));
  regCard.appendChild(formField('Name', name));
  regCard.appendChild(formField('Password', pw));
  regCard.appendChild(formField('Confirm password', pw2));
  regCard.appendChild(regAct);
  main.appendChild(el('div', { className: 'auth-shell' }, [regCard]));
};

const renderLogin = () => {
  if (cleanupDashboard) {
    cleanupDashboard();
    cleanupDashboard = null;
  }
  clear(main);
  const email = el('input', { id: 'login-email', type: 'text', placeholder: 'email@example.com' });
  const pw = el('input', { id: 'login-password', type: 'password', placeholder: 'Password' });
  const submit = el('button', { id: 'login-submit', type: 'button', innerText: 'Log in' });
  const toRegister = el('button', { id: 'register-link', type: 'button', className: 'btn-secondary', innerText: 'Create account' });
  toRegister.addEventListener('click', () => renderRegister());
  submit.addEventListener('click', () => {
    const em = email.value.trim();
    const pwVal = pw.value;
    if (!em || !pwVal) return showError('Please enter email and password.');
    apiPost('/auth/login', { email: em, password: pwVal })
      .then((data) => {
        const auth = readAuthPayload(data);
        if (!auth) return showError('Invalid response from server.');
        localStorage.setItem('token', auth.tokenValue);
        localStorage.setItem('userId', String(auth.userIdValue));
        renderDashboard(parseHashRoute());
      })
      .catch((e) => showError(e.message));
  });
  const logCard = el('div', { className: 'auth-card' });
  logCard.appendChild(el('h2', { className: 'auth-title', innerText: 'Log in' }));
  const logAct = el('div', { className: 'auth-actions' });
  logAct.appendChild(submit);
  logAct.appendChild(toRegister);
  logCard.appendChild(formField('Email', email));
  logCard.appendChild(formField('Password', pw));
  logCard.appendChild(logAct);
  main.appendChild(el('div', { className: 'auth-shell' }, [logCard]));
};

if (token()) renderDashboard(parseHashRoute());
else renderLogin();

window.addEventListener('hashchange', () => {
  if (!token()) return;
  return renderDashboard(parseHashRoute());
});