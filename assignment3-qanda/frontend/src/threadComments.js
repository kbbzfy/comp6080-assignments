import { commentAgo, commentsArrayFromPayload, orderedCommentRows } from './comments.js';

export function setupThreadComments(right, {
  el, clear, apiGet, apiPut, apiPostAuth, showError, getUserId, thread, locked, loadAndShowThread, openProfile,
}) {
  if (locked) return;
  const tid = thread.id;
  const uid = getUserId();
  const authorIdOf = (c) => (c.authorId != null ? c.authorId : (c.userId != null ? c.userId : c.creatorId));
  const userLikesComment = (c, u) => {
    if (u == null) return false;
    const L = c.likes;
    return Array.isArray(L) && L.some((x) => String(x) === String(u));
  };
  const rm = (id) => { const n = document.getElementById(id); if (n) n.remove(); };
  const openCommentModal = (edit, arg) => {
    const mid = edit ? 'comment-edit-container' : 'comment-reply-container';
    rm(mid);
    const modal = el('div', { id: mid, className: 'modal-overlay' });
    const inner = el('div', { className: 'modal-inner' });
    const ta = el('textarea', { id: edit ? 'comment-edit-text' : 'comment-reply-text' });
    if (edit) ta.value = arg.content || '';
    const btn = el('button', { id: edit ? 'comment-edit-submit' : 'comment-reply-submit', type: 'button', innerText: 'Comment' });
    btn.addEventListener('click', () => {
      const done = () => { modal.remove(); loadAndShowThread(tid); };
      if (edit) {
        const cid = arg.id;
        apiPut('/comment', `id=${encodeURIComponent(String(cid))}`, { id: cid, content: ta.value }).then(done).catch((e) => showError(e.message));
      } else {
        apiPostAuth('/comment', { threadId: tid, content: ta.value, parentCommentId: arg }).then(done).catch((e) => showError(e.message));
      }
    });
    inner.appendChild(ta);
    inner.appendChild(btn);
    modal.appendChild(inner);
    document.body.appendChild(modal);
  };
  const buildCommentRow = (c, depth, authorUser, me) => {
    const box = el('div', { className: 'list-comment-container' });
    box.style.paddingLeft = `${depth * 24}px`;
    let profile;
    if (authorUser && authorUser.image) {
      profile = el('img', { className: 'list-comment-profile', alt: '' });
      profile.setAttribute('src', authorUser.image);
    } else {
      profile = el('div', { className: 'list-comment-profile', innerText: (authorUser && authorUser.name) ? authorUser.name.charAt(0) : '?' });
    }
    const nameEl = el('div', { className: 'list-comment-author', innerText: authorUser ? (authorUser.name || '') : '' });
    const dateEl = el('div', { className: 'list-comment-date', innerText: commentAgo(c.createdAt || c.created) });
    const bodyEl = el('div', { className: 'list-comment-body', innerText: c.content || '' });
    const la = c.likes;
    const likesEl = el('div', { className: 'list-comment-likes', innerText: String(Array.isArray(la) ? la.length : 0) });
    const liked = userLikesComment(c, uid);
    const likeBtn = el('button', { className: 'comment-like-toggle', type: 'button', innerText: liked ? 'unlike' : 'like' });
    likeBtn.addEventListener('click', () => {
      const turnon = !userLikesComment(c, uid);
      apiPut('/comment/like', '', { id: c.id, turnon })
        .then(() => loadAndShowThread(tid)).catch((e) => showError(e.message));
    });
    const replyBtn = el('button', { className: 'comment-reply-button', type: 'button', innerText: 'reply' });
    replyBtn.addEventListener('click', () => openCommentModal(false, c.id));
    const aid = authorIdOf(c);
    if (openProfile && aid != null) {
      nameEl.style.cursor = 'pointer';
      nameEl.addEventListener('click', (e) => {
        e.stopPropagation();
        openProfile(aid);
      });
    }
    const canEdit = me && (me.admin === true || (aid != null && String(aid) === String(uid)));
    [profile, nameEl, dateEl, bodyEl, likesEl, likeBtn, replyBtn].forEach((n) => box.appendChild(n));
    if (canEdit) {
      const editBtn = el('button', { className: 'comment-edit-button', type: 'button', innerText: 'edit' });
      editBtn.addEventListener('click', () => openCommentModal(true, c));
      box.appendChild(editBtn);
    }
    return box;
  };
  const list = el('div', { id: 'comment-list-container' });
  const ta = el('textarea', { id: 'thread-comment-text' });
  const sub = el('button', { id: 'thread-comment-submit', type: 'button', innerText: 'Comment' });
  sub.addEventListener('click', () => {
    apiPostAuth('/comment', { threadId: tid, content: ta.value, parentCommentId: null })
      .then(() => loadAndShowThread(tid)).catch((e) => showError(e.message));
  });
  right.appendChild(list);
  right.appendChild(ta);
  right.appendChild(sub);
  Promise.all([
    apiGet('/user', `userId=${encodeURIComponent(String(uid))}`),
    apiGet('/comments', `threadId=${encodeURIComponent(String(tid))}`),
  ]).then(([me, data]) => {
    const raw = commentsArrayFromPayload(data);
    const rows = orderedCommentRows(raw);
    const ids = [...new Set(rows.map((r) => authorIdOf(r.comment)).filter((x) => x != null))];
    return Promise.all(ids.map((id) => apiGet('/user', `userId=${encodeURIComponent(String(id))}`)
      .then((u) => ({ id: String(id), u })))).then((pairs) => {
      const map = new Map(pairs.map((p) => [p.id, p.u]));
      clear(list);
      rows.forEach(({ comment, depth }) => {
        list.appendChild(buildCommentRow(comment, depth, map.get(String(authorIdOf(comment))), me));
      });
    });
  }).catch((e) => showError(e.message));
}
