import { fileToDataUrl } from './helpers.js';

// Milestone 5: profile loading + thread list rendering
export function renderProfileScreen({
  main,
  clear,
  el,
  apiGet,
  apiPut,
  showError,
  userId,
  viewerId,
  onBack,
}) {
  clear(main);
  const root = el('div', { id: 'profile-container' });
  const topBar = el('div', { className: 'profile-top-bar' });
  const back = el('button', { id: 'profile-back', type: 'button', innerText: 'Back' });
  back.addEventListener('click', () => onBack());
  const avatar = el('button', { id: 'avatar-label', type: 'button', innerText: 'My profile' });
  avatar.addEventListener('click', () => renderProfileScreen({
    main,
    clear,
    el,
    apiGet,
    apiPut,
    showError,
    userId: viewerId,
    viewerId,
    onBack,
  }));
  topBar.appendChild(back);
  topBar.appendChild(avatar);
  const header = el('div', { className: 'profile-header-block' });
  const nameEl = el('h2', { className: 'profile-display-name', innerText: 'Loading...' });
  const metaEl = el('div', { className: 'profile-meta' });
  const permissionWrap = el('div', { className: 'profile-permission-section' });
  const updateWrap = el('div', { className: 'profile-update-section' });
  const threadsSection = el('div', { className: 'profile-threads-section' });
  const threadsHeading = el('h3', { className: 'profile-threads-heading', innerText: 'Threads by this user' });
  const threadsWrap = el('div', { id: 'profile-thread-list' }, [el('p', { className: 'profile-threads-loading', innerText: 'Loading threads…' })]);
  threadsSection.appendChild(threadsHeading);
  threadsSection.appendChild(threadsWrap);
  header.appendChild(nameEl);
  header.appendChild(metaEl);
  header.appendChild(permissionWrap);
  header.appendChild(updateWrap);
  root.appendChild(topBar);
  root.appendChild(header);
  root.appendChild(threadsSection);
  main.appendChild(root);

  const fetchThreadIdPages = (start, acc) => apiGet('/threads', `start=${encodeURIComponent(String(start))}`)
    .then((ids) => {
      if (!Array.isArray(ids) || ids.length === 0) return acc;
      const next = acc.concat(ids);
      if (ids.length < 5) return next;
      return fetchThreadIdPages(start + ids.length, next);
    });

  const countComments = (tid) => apiGet('/comments', `threadId=${encodeURIComponent(String(tid))}`)
    .then((cs) => (Array.isArray(cs) ? cs.length : 0))
    .catch(() => 0);

  const fieldRow = (labelText, inputNode, forId) => {
    const row = el('div', { className: 'profile-field' });
    const lab = el('label', { className: 'profile-field-label', innerText: labelText });
    if (forId) lab.setAttribute('for', forId);
    row.appendChild(lab);
    row.appendChild(inputNode);
    return row;
  };

  const renderThreads = (threads) => {
    clear(threadsWrap);
    if (threads.length === 0) {
      threadsWrap.appendChild(el('p', { className: 'profile-threads-empty', innerText: 'No threads yet.' }));
      return;
    }
    threads.forEach((t) => {
      const card = el('article', { className: 'profile-thread-container' });
      const title = el('div', { className: 'profile-thread-title', innerText: t.title || '' });
      const content = el('div', { className: 'profile-thread-content', innerText: t.content || '' });
      const stats = el('div', { className: 'profile-thread-stats' });
      const likes = el('div', { className: 'profile-thread-likes', innerText: String(Array.isArray(t.likes) ? t.likes.length : 0) });
      const comments = el('div', { className: 'profile-thread-comments', innerText: String(t.commentCount || 0) });
      stats.appendChild(el('span', { className: 'profile-thread-stat-prefix', innerText: 'Likes ' }));
      stats.appendChild(likes);
      stats.appendChild(el('span', { className: 'profile-thread-stat-gap', innerText: ' · Comments ' }));
      stats.appendChild(comments);
      card.appendChild(title);
      card.appendChild(content);
      card.appendChild(stats);
      threadsWrap.appendChild(card);
    });
  };

  Promise.all([
    apiGet('/user', `userId=${encodeURIComponent(String(userId))}`),
    apiGet('/user', `userId=${encodeURIComponent(String(viewerId))}`),
    fetchThreadIdPages(0, []),
  ])
    .then(([u, me, ids]) => {
      nameEl.innerText = `${u.name || ''}`;
      const isSelf = String(userId) === String(viewerId);
      metaEl.innerText = '';
      if (u.email && !isSelf) metaEl.appendChild(el('p', { className: 'profile-meta-email', innerText: u.email }));
      if (u.image) {
        const pic = el('img', { className: 'profile-avatar-large', alt: '' });
        pic.setAttribute('src', u.image);
        metaEl.appendChild(pic);
      }
      permissionWrap.innerText = '';
      updateWrap.innerText = '';
      const viewerIsAdmin = me && me.admin === true;
      avatar.style.display = isSelf ? 'none' : '';
      if (viewerIsAdmin && !isSelf) {
        permissionWrap.appendChild(el('h3', { className: 'profile-section-title', innerText: 'Admin: account role' }));
        permissionWrap.appendChild(el('p', { className: 'profile-section-hint', innerText: 'Set whether this user is a normal user or an admin.' }));
        const sel = el('select', { id: 'user-permission' });
        const optUser = el('option', { value: 'false', innerText: 'User' });
        const optAdmin = el('option', { value: 'true', innerText: 'Admin' });
        sel.appendChild(optUser);
        sel.appendChild(optAdmin);
        sel.value = u.admin === true ? 'true' : 'false';
        const btnRow = el('div', { className: 'profile-permission-actions' });
        const btn = el('button', { id: 'user-permission-submit', type: 'button', innerText: 'Update' });
        btn.addEventListener('click', () => {
          const turnon = sel.value === 'true';
          apiPut('/user/admin', '', { userId, turnon })
            .then(() => renderProfileScreen({
              main,
              clear,
              el,
              apiGet,
              apiPut,
              showError,
              userId,
              viewerId,
              onBack,
            }))
            .catch((e) => showError(e.message));
        });
        permissionWrap.appendChild(sel);
        btnRow.appendChild(btn);
        permissionWrap.appendChild(btnRow);
      }
      if (isSelf) {
        const emailIn = el('input', { id: 'profile-update-email', type: 'text', value: u.email || '' });
        const pwIn = el('input', { id: 'profile-update-password', type: 'password', placeholder: 'Leave blank to keep current password' });
        const nameIn = el('input', { id: 'profile-update-name', type: 'text', value: u.name || '' });
        const imgIn = el('input', { id: 'profile-update-image', type: 'file', accept: 'image/png,image/jpeg,image/jpg' });
        const submit = el('button', { id: 'profile-update-submit', type: 'button', innerText: 'Save profile' });
        submit.addEventListener('click', () => {
          const payload = {};
          const email = emailIn.value.trim();
          const password = pwIn.value;
          const name = nameIn.value.trim();
          if (email) payload.email = email;
          if (password) payload.password = password;
          if (name) payload.name = name;
          const file = imgIn.files && imgIn.files[0] ? imgIn.files[0] : null;
          const reload = () => renderProfileScreen({
            main,
            clear,
            el,
            apiGet,
            apiPut,
            showError,
            userId,
            viewerId,
            onBack,
          });
          const put = (img) => apiPut('/user', '', { ...payload, image: img });
          const done = () => reload();
          if (!file) return apiPut('/user', '', payload).then(done).catch((e) => showError(e.message));
          fileToDataUrl(file)
            .then((dataUrl) => put(dataUrl).then(done))
            .catch((e) => showError(e.message));
        });
        updateWrap.appendChild(el('h3', { className: 'profile-section-title', innerText: 'Edit your profile' }));
        updateWrap.appendChild(el('p', { className: 'profile-section-hint', innerText: 'Change your details below, then save.' }));
        updateWrap.appendChild(fieldRow('Email', emailIn, 'profile-update-email'));
        updateWrap.appendChild(fieldRow('New password', pwIn, 'profile-update-password'));
        updateWrap.appendChild(fieldRow('Display name', nameIn, 'profile-update-name'));
        updateWrap.appendChild(fieldRow('Profile image', imgIn, 'profile-update-image'));
        updateWrap.appendChild(submit);
      }
      const targetThreads = ids;
      return Promise.all(targetThreads.map((tid) => apiGet('/thread', `id=${encodeURIComponent(String(tid))}`).catch(() => null)))
        .then((details) => details.filter(Boolean))
        .then((all) => all.filter((t) => String(t.creatorId != null ? t.creatorId : t.creator) === String(userId)));
    })
    .then((threads) => Promise.all(threads.map((t) => countComments(t.id).then((cc) => ({ ...t, commentCount: cc })) )))
    .then((threads) => renderThreads(threads))
    .catch((e) => showError(e.message));
}

