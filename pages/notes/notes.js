const api = require('../../utils/api');
const date = require('../../utils/date');
const format = require('../../utils/format');
const media = require('../../utils/media');
const demo = require('../../utils/demo');

Page({
  data: {
    statusBarHeight: 24,
    topScrim: 0,
    loading: true,
    guest: false,
    error: '',
    tab: 'notes',
    moods: format.MOODS,
    notes: [],
    todos: [],
    content: '',
    mood: '🥰',
    charCount: 0,
    draftTime: '',
    savingNote: false,
    savingTodo: false,
    todoInput: '',
    totalTodos: 0,
    doneTodos: 0,
    todoPct: 0
  },

  onLoad() {
    this.setData({ statusBarHeight: getApp().globalData.statusBarHeight || 24 });
  },

  onPageScroll(e) {
    const y = e.scrollTop || 0;
    const value = y < 6 ? 0 : Math.min(1, (y - 6) / 34);
    const rounded = Math.round(value * 10) / 10;
    if (rounded !== this.data.topScrim) this.setData({ topScrim: rounded });
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar();
    if (tabBar) tabBar.setData({ selected: 3 });
    const app = getApp();
    const requested = app.globalData.notesTab;
    if (requested) {
      this.setData({ tab: requested });
      app.globalData.notesTab = '';
    }
    this.load(false);
  },

  onHide() {
    this.saveDraft(true);
  },

  onUnload() {
    this.saveDraft(true);
  },

  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh());
  },

  async load(force) {
    const app = getApp();
    const session = await app.sessionOrGuest();
    if (!session) {
      this.loadDemo();
      return;
    }

    try {
      const [notesRes, todosRes] = await Promise.all([
        api.get('/api/notes'),
        api.get('/api/todos')
      ]);
      const rawNotes = notesRes.notes || [];
      const signed = await media.signAll(rawNotes.map((item) => item.avatarUrl));
      const notes = rawNotes.map((item) =>
        Object.assign({}, item, {
          avatarUrl: (item.avatarUrl && signed[item.avatarUrl]) || api.assetUrl(item.avatarUrl),
          time: date.relTime(item.createdAt)
        })
      );
      const todos = this.sortTodos(todosRes.todos || []);
      const done = todos.filter((item) => item.done).length;

      this.setData({
        loading: false,
        error: '',
        guest: false,
        notes,
        todos,
        totalTodos: todos.length,
        doneTodos: done,
        todoPct: todos.length ? Math.round((done / todos.length) * 100) : 0
      });
      this._loaded = true;

      if (!this.data.content && !this._editorDirty) {
        this.loadDraft();
      }
    } catch (error) {
      if (error.status === 401) return;
      if (!this._loaded) this.setData({ loading: false, error: error.message });
      else wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  retry() {
    this.load(true);
  },

  loadDemo() {
    this._loaded = true;
    this.setData(Object.assign({ loading: false, error: '', guest: true }, demo.notes()));
  },

  needLogin() {
    if (!this.data.guest) return false;
    wx.showModal({
      title: '这是演示数据',
      content: '登录后才能发送留言或修改清单。',
      confirmText: '去登录',
      cancelText: '先看看',
      success: (res) => {
        if (res.confirm) wx.navigateTo({ url: '/pages/login/login' });
      }
    });
    return true;
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' });
  },

  sortTodos(list) {
    return list.slice().sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return Number(b.id) - Number(a.id);
    });
  },

  pickTab(event) {
    const tab = event.currentTarget.dataset.tab;
    if (tab && tab !== this.data.tab) this.setData({ tab });
  },

  /* ---------------------------------------------------------- 留言 */

  async loadDraft() {
    if (this.data.guest) return;
    try {
      const res = await api.get('/api/draft');
      if (this._editorDirty || this.data.content) return;
      if (res.draft && res.draft.content) {
        this.setData({
          content: res.draft.content,
          mood: res.draft.mood || '🥰',
          charCount: res.draft.content.length,
          draftTime: this.hhmm(res.draft.updatedAt)
        });
      }
    } catch (error) {
      /* 草稿拉不到就算了 */
    }
  },

  hhmm(timestamp) {
    const beijing = date.beijingDate(new Date(timestamp || Date.now()));
    return `${date.pad(beijing.getUTCHours())}:${date.pad(beijing.getUTCMinutes())}`;
  },

  onContent(event) {
    const content = event.detail.value;
    this._editorDirty = true;
    this.setData({ content, charCount: content.length });
    this.scheduleDraft();
  },

  pickMood(event) {
    const mood = event.currentTarget.dataset.mood;
    this._editorDirty = true;
    this.setData({ mood });
    this.scheduleDraft();
  },

  scheduleDraft() {
    clearTimeout(this._draftTimer);
    this._draftTimer = setTimeout(() => this.saveDraft(true), 900);
  },

  async saveDraft(silent) {
    if (this.data.guest) return;
    if (!this._editorDirty) return;
    clearTimeout(this._draftTimer);
    const content = this.data.content;
    try {
      await api.post('/api/draft', { content, mood: this.data.mood });
      this._editorDirty = false;
      this.setData({ draftTime: this.hhmm() });
      if (!silent) wx.showToast({ title: content ? '草稿已保存' : '草稿已清空', icon: 'none' });
    } catch (error) {
      if (!silent) wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  manualDraft() {
    if (this.needLogin()) return;
    this._editorDirty = true;
    this.saveDraft(false);
  },

  clearDraft() {
    if (!this.data.content) return;
    wx.showModal({
      title: '清空这封草稿？',
      content: '写下的内容会被清掉，网页和 App 里的草稿也会同步清空。',
      confirmText: '清空',
      confirmColor: '#d83a52',
      success: async (modal) => {
        if (!modal.confirm) return;
        try {
          await api.del('/api/draft');
          this._editorDirty = false;
          this.setData({ content: '', charCount: 0, draftTime: '' });
          wx.showToast({ title: '清空了', icon: 'none' });
        } catch (error) {
          wx.showToast({ title: error.message, icon: 'none' });
        }
      }
    });
  },

  async sendNote() {
    if (this.needLogin()) return;
    if (this.data.savingNote) return;
    const content = String(this.data.content || '').trim();
    if (!content) {
      wx.showToast({ title: '写点什么再发送吧', icon: 'none' });
      return;
    }

    this.setData({ savingNote: true });
    try {
      const res = await api.post('/api/notes', { content, mood: this.data.mood });
      const signed = await media.signAll([res.note.avatarUrl]);
      const note = Object.assign({}, res.note, {
        avatarUrl: (res.note.avatarUrl && signed[res.note.avatarUrl]) || api.assetUrl(res.note.avatarUrl),
        time: '刚刚'
      });
      await api.del('/api/draft').catch(() => {});
      this._editorDirty = false;
      this.setData({
        savingNote: false,
        notes: [note].concat(this.data.notes),
        content: '',
        charCount: 0,
        draftTime: ''
      });
      getApp().markDirty({ home: true });
      wx.showToast({ title: '说给 TA 听啦 💌', icon: 'none' });
    } catch (error) {
      this.setData({ savingNote: false });
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  deleteNote(event) {
    if (this.needLogin()) return;
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.showModal({
      title: '删除这条留言？',
      content: '网页和 App 里也会一起消失。',
      confirmText: '删除',
      confirmColor: '#d83a52',
      success: async (modal) => {
        if (!modal.confirm) return;
        try {
          await api.del(`/api/notes/${id}`);
          this.setData({ notes: this.data.notes.filter((item) => Number(item.id) !== Number(id)) });
          getApp().markDirty({ home: true });
          wx.showToast({ title: '删掉了', icon: 'none' });
        } catch (error) {
          wx.showToast({ title: error.message, icon: 'none' });
        }
      }
    });
  },

  /* ---------------------------------------------------------- 清单 */

  onTodoInput(event) {
    this.setData({ todoInput: event.detail.value });
  },

  async addTodo() {
    if (this.needLogin()) return;
    if (this.data.savingTodo) return;
    const content = String(this.data.todoInput || '').trim();
    if (!content) return;
    this.setData({ savingTodo: true });
    try {
      const res = await api.post('/api/todos', { content });
      const todos = this.sortTodos([res.todo].concat(this.data.todos));
      const done = todos.filter((item) => item.done).length;
      this.setData({
        savingTodo: false,
        todoInput: '',
        todos,
        totalTodos: todos.length,
        doneTodos: done,
        todoPct: Math.round((done / todos.length) * 100)
      });
      getApp().markDirty({ home: true });
      wx.showToast({ title: '记下啦 🌷', icon: 'none' });
    } catch (error) {
      this.setData({ savingTodo: false });
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  async toggleTodo(event) {
    if (this.needLogin()) return;
    const id = event.currentTarget.dataset.id;
    const todo = this.data.todos.find((item) => Number(item.id) === Number(id));
    if (!todo) return;
    try {
      const res = await api.patch(`/api/todos/${id}`, { done: !todo.done });
      const todos = this.sortTodos(
        this.data.todos.map((item) => (Number(item.id) === Number(id) ? res.todo : item))
      );
      const done = todos.filter((item) => item.done).length;
      this.setData({
        todos,
        totalTodos: todos.length,
        doneTodos: done,
        todoPct: todos.length ? Math.round((done / todos.length) * 100) : 0
      });
      getApp().markDirty({ home: true });
      if (res.todo.done) wx.showToast({ title: '又完成一件 💗', icon: 'none' });
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  deleteTodo(event) {
    if (this.needLogin()) return;
    const id = event.currentTarget.dataset.id;
    if (!id) return;
    wx.showModal({
      title: '删掉这件事？',
      content: '网页和 App 里也会一起消失。',
      confirmText: '删除',
      confirmColor: '#d83a52',
      success: async (modal) => {
        if (!modal.confirm) return;
        try {
          await api.del(`/api/todos/${id}`);
          const todos = this.data.todos.filter((item) => Number(item.id) !== Number(id));
          const done = todos.filter((item) => item.done).length;
          this.setData({
            todos,
            totalTodos: todos.length,
            doneTodos: done,
            todoPct: todos.length ? Math.round((done / todos.length) * 100) : 0
          });
          getApp().markDirty({ home: true });
          wx.showToast({ title: '删掉了', icon: 'none' });
        } catch (error) {
          wx.showToast({ title: error.message, icon: 'none' });
        }
      }
    });
  }
});
