import { setupThreadComments } from './threadComments.js';

export function initThreads({
  el, clear, apiGet, apiPut, apiDelete, apiPostAuth, showError, left, right, getUserId, openProfile,
  onThreadOpen, onThreadLoaded, getCachedThread,
}) {
  const threadIdsFromResponse = (data) => (!data ? [] : Array.isArray(data) ? data
    : Array.isArray(data.threads) ? data.threads : Array.isArray(data.threadIds) ? data.threadIds : []);
  const creatorIdOf = (t) => (t.creatorId != null ? t.creatorId : t.creator);
  const threadLocked = (t) => t.locked === true || t.isLocked === true;
  const userLikesThread = (thread, uid) => {
    if (uid == null) return false;
    const L = thread.likes;
    if (!Array.isArray(L)) return false;
    const u = String(uid);
    return L.some((x) => String(x) === u);
  };
  const userWatchesThread = (thread, uid) => {
    if (uid == null) return false;
    if (thread.watching === true) return true;
    const W = thread.watchees || thread.watchers || thread.watchedBy;
    if (!Array.isArray(W)) return false;
    const u = String(uid);
    return W.some((x) => String(x) === u);
  };
  const state = {
    start: 0,
    threadIds: [],
    hasMore: true,
    isFetching: false,
    inEditScreen: false,
    currentThreadId: null,
    currentLikeCount: 0,
    currentCommentCount: 0,
    watchedCommentCounts: new Map(),
    livePollTimer: null,
    notifyPollTimer: null,
  };
  const getUserName = (userId) => apiGet('/user', `userId=${encodeURIComponent(String(userId))}`)
    .then((u) => u.name || 'Unknown');

  const renderEditThread = (thread) => {
    state.inEditScreen = true;
    clear(right);
    const box = el('div', { id: 'edit-thread-container', className: 'panel-card edit-thread-panel' });
    box.appendChild(el('h2', { className: 'panel-heading', innerText: 'Edit thread' }));
    const tIn = el('input', { id: 'edit-thread-title', type: 'text' });
    tIn.value = thread.title || '';
    const bIn = el('textarea', { id: 'edit-thread-body' });
    bIn.value = thread.content || '';
    const priv = el('input', { id: 'edit-thread-private', type: 'checkbox' });
    priv.checked = thread.isPublic === false;
    const loc = el('input', { id: 'edit-thread-locked', type: 'checkbox' });
    loc.checked = threadLocked(thread);
    const submit = el('button', { id: 'edit-thread-submit', type: 'button', innerText: 'Save changes' });
    submit.addEventListener('click', () => {
      apiPut('/thread', '', {
        id: thread.id,
        title: tIn.value,
        content: bIn.value,
        isPublic: !priv.checked,
        lock: loc.checked,
      })
        .then(() => loadAndShowThread(thread.id))
        .catch((e) => showError(e.message));
    });
    const lt = el('label', { className: 'form-label', innerText: 'Title' });
    lt.setAttribute('for', 'edit-thread-title');
    const rT = el('div', { className: 'form-field' });
    rT.appendChild(lt);
    rT.appendChild(tIn);
    const lb = el('label', { className: 'form-label', innerText: 'Body' });
    lb.setAttribute('for', 'edit-thread-body');
    const rB = el('div', { className: 'form-field' });
    rB.appendChild(lb);
    rB.appendChild(bIn);
    const lp = el('label', { className: 'checkbox-label' });
    lp.appendChild(priv);
    lp.appendChild(el('span', { innerText: ' Private (only you and admins)' }));
    const ll = el('label', { className: 'checkbox-label' });
    ll.appendChild(loc);
    ll.appendChild(el('span', { innerText: ' Locked (no likes or new comments)' }));
    box.appendChild(rT);
    box.appendChild(rB);
    box.appendChild(lp);
    box.appendChild(ll);
    box.appendChild(submit);
    right.appendChild(box);
  };

  let loadAndShowThread;

  const renderThreadView = (thread) => {
    state.inEditScreen = false;
    clear(right);
    const tid = thread.id;
    state.currentThreadId = tid;
    const uid = getUserId();
    const creator = creatorIdOf(thread);
    const locked = threadLocked(thread);
    const actions = el('div', { className: 'thread-toolbar' });
    const title = el('div', { id: 'thread-title', innerText: thread.title || '' });
    const author = el('button', { id: 'thread-author', type: 'button', innerText: '' });
    const bodyEl = el('div', { id: 'thread-body', innerText: thread.content || '' });
    const la = thread.likes;
    const likesEl = el('div', { id: 'thread-likes', innerText: String(Array.isArray(la) ? la.length : 0) });
    state.currentLikeCount = Array.isArray(la) ? la.length : 0;
    const detail = el('article', { className: 'thread-detail panel-card' });
    detail.appendChild(actions);
    detail.appendChild(title);
    detail.appendChild(author);
    detail.appendChild(bodyEl);
    const likesRow = el('div', { className: 'thread-likes-row' });
    likesRow.appendChild(el('span', { className: 'thread-likes-label', innerText: 'Likes' }));
    likesRow.appendChild(likesEl);
    detail.appendChild(likesRow);
    right.appendChild(detail);
    if (openProfile && creator != null) {
      author.style.cursor = 'pointer';
      author.addEventListener('click', () => openProfile(creator));
    }
    setupThreadComments(right, {
      el, clear, apiGet, apiPut, apiPostAuth, showError, getUserId, thread, locked, loadAndShowThread, openProfile,
    });
    apiGet('/comments', `threadId=${encodeURIComponent(String(tid))}`)
      .then((cs) => { state.currentCommentCount = Array.isArray(cs) ? cs.length : 0; })
      .catch(() => {});

    const addLikeWatch = () => {
      if (locked) return;
      const liked = userLikesThread(thread, uid);
      const watched = userWatchesThread(thread, uid);
      const likeBtn = el('button', { id: 'thread-like-toggle', type: 'button', innerText: liked ? 'Unlike' : 'Like' });
      const watchBtn = el('button', { id: 'thread-watch-toggle', type: 'button', innerText: watched ? 'Unwatch' : 'Watch' });
      likeBtn.addEventListener('click', () => {
        const turnon = !userLikesThread(thread, uid);
        apiPut('/thread/like', '', { id: tid, turnon })
          .then(() => loadAndShowThread(tid))
          .catch((e) => showError(e.message));
      });
      watchBtn.addEventListener('click', () => {
        const turnon = !userWatchesThread(thread, uid);
        apiPut('/thread/watch', '', { id: tid, turnon })
          .then(() => loadAndShowThread(tid))
          .catch((e) => showError(e.message));
      });
      actions.appendChild(likeBtn);
      actions.appendChild(watchBtn);
    };

    apiGet('/user', `userId=${encodeURIComponent(String(uid))}`)
      .then((me) => {
        const isAdmin = me.admin === true;
        const isCreator = creator != null && String(creator) === String(uid);
        if (isAdmin || isCreator) {
          const editBtn = el('button', { id: 'thread-edit-button', type: 'button', innerText: 'Edit' });
          const delBtn = el('button', { id: 'thread-delete-button', type: 'button', innerText: 'Delete' });
          editBtn.addEventListener('click', () => renderEditThread(thread));
          delBtn.addEventListener('click', () => {
            apiDelete('/thread', '', { id: tid })
              .then(() => initialLoad().then(() => {
                if (state.threadIds.length > 0) return loadAndShowThread(state.threadIds[0]);
                clear(right);
                return Promise.resolve();
              }))
              .catch((e) => showError(e.message));
          });
          actions.appendChild(editBtn);
          actions.appendChild(delBtn);
        }
        addLikeWatch();
      })
      .catch(() => { addLikeWatch(); });

    if (creator != null) getUserName(creator).then((n) => { author.innerText = n; }).catch(() => {});
  };

  loadAndShowThread = (id, options = {}) => {
    const { updateHash = false } = options;
    if (updateHash && onThreadOpen) onThreadOpen(id);
    return apiGet('/thread', `id=${encodeURIComponent(String(id))}`)
    .then((data) => {
      if (onThreadLoaded) onThreadLoaded(data);
      renderThreadView(data);
    })
    .catch((e) => {
      if (!navigator.onLine && getCachedThread) {
        const cached = getCachedThread();
        if (cached) {
          renderThreadView(cached);
          return;
        }
      }
      showError(e.message);
    });
  };

  const threadListItem = (id) => {
    const box = el('div', { className: 'list-thread-container' });
    const tTitle = el('div', { className: 'list-thread-title', innerText: '' });
    const tDate = el('div', { className: 'list-thread-date', innerText: '' });
    const tAuthor = el('div', { className: 'list-thread-author', innerText: '' });
    const tLikes = el('div', { className: 'list-thread-likes', innerText: '' });
    let cid = null;
    if (openProfile) {
      tAuthor.style.cursor = 'pointer';
      tAuthor.addEventListener('click', (e) => {
        e.stopPropagation();
        if (cid != null) openProfile(cid);
      });
    }
    [tTitle, tDate, tAuthor, tLikes].forEach((c) => box.appendChild(c));
    box.addEventListener('click', () => loadAndShowThread(id, { updateHash: true }));
    apiGet('/thread', `id=${encodeURIComponent(String(id))}`)
      .then((thread) => {
        box.classList.add(thread.isPublic === false ? 'list-thread-private' : 'list-thread-public');
        tTitle.innerText = thread.title || '';
        const created = thread.createdAt || thread.created;
        tDate.innerText = created ? new Date(created).toLocaleString() : '';
        const l = thread.likes;
        tLikes.innerText = String(Array.isArray(l) ? l.length : 0);
        cid = creatorIdOf(thread);
        if (cid != null) return getUserName(cid).then((n) => { tAuthor.innerText = n; });
        return Promise.resolve();
      })
      .catch(() => {
        tTitle.innerText = 'Private thread';
        box.classList.add('list-thread-private');
      });
    return box;
  };

  const renderThreadList = () => {
    clear(left);
    const listWrap = el('div', { className: 'thread-list-inner' });
    state.threadIds.forEach((tid) => listWrap.appendChild(threadListItem(tid)));
    left.appendChild(listWrap);
    if (state.hasMore) {
      const more = el('button', { id: 'list-more-button', type: 'button', innerText: 'More' });
      more.addEventListener('click', () => loadMore());
      left.appendChild(more);
      left.appendChild(el('div', { id: 'list-loading-indicator', innerText: 'Loading more threads...' }));
    }
  };

  const loadMore = () => {
    if (!state.hasMore || state.isFetching) return Promise.resolve();
    state.isFetching = true;
    return apiGet('/threads', `start=${encodeURIComponent(String(state.start))}`)
      .then((data) => {
        const ids = threadIdsFromResponse(data);
        if (!ids.length) {
          state.hasMore = false;
          return;
        }
        state.threadIds = state.threadIds.concat(ids);
        state.start += ids.length;
        state.hasMore = ids.length >= 5;
      })
      .catch((e) => showError(e.message))
      .finally(() => {
        state.isFetching = false;
        renderThreadList();
      });
  };

  const installInfiniteScroll = () => {
    left.addEventListener('scroll', () => {
      const nearBottom = left.scrollTop + left.clientHeight >= left.scrollHeight - 30;
      if (nearBottom) loadMore();
    });
  };

  const initialLoad = (preferredThreadId = null) => apiGet('/threads', 'start=0')
    .then((data) => {
      const ids = threadIdsFromResponse(data);
      state.threadIds = ids;
      state.start = ids.length;
      state.hasMore = ids.length >= 5;
      renderThreadList();
      if (preferredThreadId != null) return loadAndShowThread(preferredThreadId, { updateHash: false });
      if (ids.length > 0) return loadAndShowThread(ids[0], { updateHash: false });
      return Promise.resolve();
    })
    .catch((e) => {
      if (preferredThreadId != null) return loadAndShowThread(preferredThreadId, { updateHash: false });
      if (!navigator.onLine && getCachedThread) {
        const cached = getCachedThread();
        if (cached) {
          renderThreadView(cached);
          return Promise.resolve();
        }
      }
      showError(e.message);
      return Promise.resolve();
    });

  installInfiniteScroll();

  const getNotifyRoot = () => {
    let root = document.getElementById('push-notification-container');
    if (!root) {
      root = el('div', { id: 'push-notification-container' });
      document.body.appendChild(root);
    }
    return root;
  };

  const showPushNotification = (text) => {
    const root = getNotifyRoot();
    const item = el('div', { className: 'push-note', innerText: text });
    root.appendChild(item);
    setTimeout(() => {
      if (item.parentNode) item.parentNode.removeChild(item);
    }, 4500);
  };

  const pollLiveUpdate = () => {
    if (!state.currentThreadId || state.inEditScreen) return;
    const tid = state.currentThreadId;
    Promise.all([
      apiGet('/thread', `id=${encodeURIComponent(String(tid))}`),
      apiGet('/comments', `threadId=${encodeURIComponent(String(tid))}`),
    ])
      .then(([t, cs]) => {
        const likes = Array.isArray(t.likes) ? t.likes.length : 0;
        const comments = Array.isArray(cs) ? cs.length : 0;
        if (likes !== state.currentLikeCount || comments !== state.currentCommentCount) {
          loadAndShowThread(tid);
        }
      })
      .catch(() => {});
  };

  const pollPushNotifications = () => {
    const uid = getUserId();
    if (!uid) return;
    apiGet('/user', `userId=${encodeURIComponent(String(uid))}`)
      .then((me) => {
        const watching = Array.isArray(me.threadsWatching) ? me.threadsWatching : [];
        return Promise.all(watching.map((tid) => apiGet('/comments', `threadId=${encodeURIComponent(String(tid))}`)
          .then((cs) => ({ tid, count: Array.isArray(cs) ? cs.length : 0 }))
          .catch(() => null)));
      })
      .then((rows) => {
        (rows || []).filter(Boolean).forEach(({ tid, count }) => {
          const key = String(tid);
          const prev = state.watchedCommentCounts.get(key);
          if (prev !== undefined && count > prev) showPushNotification(`Thread ${tid} has a new comment`);
          state.watchedCommentCounts.set(key, count);
        });
      })
      .catch(() => {});
  };

  state.livePollTimer = setInterval(pollLiveUpdate, 3000);
  state.notifyPollTimer = setInterval(pollPushNotifications, 3000);

  const destroy = () => {
    if (state.livePollTimer) clearInterval(state.livePollTimer);
    if (state.notifyPollTimer) clearInterval(state.notifyPollTimer);
  };

  return { initialLoad, loadAndShowThread, renderThreadView, destroy };
}
