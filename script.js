(() => {
    const KEY = 'todo-list-v1';
    const $ = (id) => document.getElementById(id);
    const form = $('form'), input = $('input'), list = $('list'), empty = $('empty'),
        count = $('count'), error = $('error'), clearBtn = $('clear');

    let tasks = load();
    let filter = 'all';
    let justAdded = [];

    function load() {
        try {
            const data = JSON.parse(localStorage.getItem(KEY));
            if (Array.isArray(data)) {
                return data
                    .filter(t => t && typeof t.text === 'string')
                    .map(t => ({ id: String(t.id), text: t.text, done: !!t.done }));
            }
        } catch (e) { }
        return [];
    }
    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch (e) { }
    }
    const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

    function plural(n, one, few, many) {
        const m10 = n % 10, m100 = n % 100;
        if (m10 === 1 && m100 !== 11) return one;
        if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
        return many;
    }

    function render() {
        const visible = tasks.filter(t =>
            filter === 'all' ? true : filter === 'done' ? t.done : !t.done);

        list.textContent = '';
        for (const t of visible) {
            const li = document.createElement('li');
            li.dataset.id = t.id;
            li.className = (t.done ? 'done' : '') + (justAdded.includes(t.id) ? ' enter' : '');

            const cb = document.createElement('input');
            cb.type = 'checkbox'; cb.checked = t.done; cb.id = 'c-' + t.id;
            cb.setAttribute('aria-label', 'Выполнено: ' + t.text);

            const label = document.createElement('span');
            label.className = 'text'; label.textContent = t.text;

            const del = document.createElement('button');
            del.type = 'button'; del.className = 'del'; del.textContent = '×';
            del.setAttribute('aria-label', 'Удалить задачу: ' + t.text);

            const edit = document.createElement('button');
            edit.type = 'button'; edit.className = 'edit-btn'; edit.textContent = '✎';
            edit.setAttribute('aria-label', 'Изменить задачу: ' + t.text);

            const parts = [cb, label, edit, del];
            if (filter === 'all') {
                const h = document.createElement('button');
                h.type = 'button'; h.className = 'handle'; h.textContent = '⋮⋮';
                h.setAttribute('aria-label', 'Переместить задачу: ' + t.text + ' (перетащите или нажмите стрелки вверх и вниз)');
                parts.unshift(h);
            }
            li.append(...parts);
            list.append(li);
        }
        justAdded = [];

        renderMeta();
    }

    function renderMeta() {
        const left = tasks.filter(t => !t.done).length;
        const visible = tasks.filter(t =>
            filter === 'all' ? true : filter === 'done' ? t.done : !t.done);
        empty.hidden = visible.length > 0;
        list.hidden = visible.length === 0;
        empty.textContent = tasks.length === 0 ? 'Задач пока нет. Добавьте первую!'
            : filter === 'done' ? 'Выполненных задач пока нет.' : 'Все задачи выполнены 🎉';
        count.textContent = left + ' ' + plural(left, 'активная', 'активные', 'активных');
        clearBtn.hidden = !tasks.some(t => t.done);
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim().replace(/\s+/g, ' ');
        if (!text) {
            error.textContent = 'Введите текст задачи.';
            input.focus();
            return;
        }
        error.textContent = '';
        const task = { id: newId(), text, done: false };
        justAdded = [task.id];
        tasks.unshift(task);
        input.value = '';
        save(); render(); input.focus();
    });
    input.addEventListener('input', () => { error.textContent = ''; });

    list.addEventListener('click', (e) => {
        const li = e.target.closest('li'); if (!li) return;
        if (e.target.closest('.del')) removeTasks([li.dataset.id]);
        else if (e.target.closest('.edit-btn')) startEdit(li);
    });
    list.addEventListener('change', (e) => {
        const li = e.target.closest('li'); if (!li || e.target.type !== 'checkbox') return;
        const t = tasks.find(t => t.id === li.dataset.id);
        if (!t) return;
        t.done = e.target.checked;
        save();
        li.classList.toggle('done', t.done);
        e.target.classList.remove('pop'); void e.target.offsetWidth; e.target.classList.add('pop');
        if (filter === 'all') renderMeta();
        else { collapse(li); setTimeout(render, 260); }
    });

    document.querySelector('.filters').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-filter]'); if (!b) return;
        filter = b.dataset.filter;
        document.querySelectorAll('.filters button').forEach(x =>
            x.setAttribute('aria-pressed', String(x === b)));
        render();
    });

    clearBtn.addEventListener('click', () => {
        removeTasks(tasks.filter(t => t.done).map(t => t.id));
    });

    $('date').textContent = new Date().toLocaleDateString('ru-RU',
        { weekday: 'long', day: 'numeric', month: 'long' });

    /* Удаление с анимацией и отменой */
    const toast = $('toast'), toastMsg = $('toastMsg'), undoBtn = $('undo');
    let lastRemoved = [], toastTimer;

    function collapse(li) {
        li.style.height = li.offsetHeight + 'px';
        li.style.overflow = 'hidden';
        li.getBoundingClientRect();
        li.classList.add('removing');
        li.style.height = '0px';
    }

    function removeTasks(ids) {
        const removed = [];
        tasks = tasks.filter((t, i) => {
            if (!ids.includes(t.id)) return true;
            removed.push({ task: t, index: i });
            return false;
        });
        if (!removed.length) return;
        save();
        const lis = [...list.children].filter(li => ids.includes(li.dataset.id));
        lis.forEach(collapse);
        setTimeout(render, lis.length ? 260 : 0);
        lastRemoved = removed;
        toastMsg.textContent = removed.length === 1 ? 'Задача удалена' : 'Удалено задач: ' + removed.length;
        toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('show'), 6000);
    }

    undoBtn.addEventListener('click', () => {
        for (const { task, index } of lastRemoved) tasks.splice(Math.min(index, tasks.length), 0, task);
        justAdded = lastRemoved.map(r => r.task.id);
        lastRemoved = [];
        toast.classList.remove('show');
        save(); render();
    });

    /* Редактирование */
    function startEdit(li) {
        if (li.classList.contains('editing')) return;
        const t = tasks.find(x => x.id === li.dataset.id);
        const span = li.querySelector('.text');
        if (!t || !span) return;
        const inp = document.createElement('input');
        inp.type = 'text'; inp.className = 'edit'; inp.value = t.text; inp.maxLength = 200;
        inp.setAttribute('aria-label', 'Изменить текст задачи');
        li.classList.add('editing');
        span.replaceWith(inp);
        inp.focus(); inp.select();
        let finished = false;
        const finish = (commit, refocus) => {
            if (finished) return;
            finished = true;
            const v = inp.value.trim().replace(/\s+/g, ' ');
            if (commit && v) t.text = v;
            save(); render();
            if (refocus) {
                const row = [...list.children].find(x => x.dataset.id === t.id);
                const b = row && row.querySelector('.edit-btn');
                if (b) b.focus();
            }
        };
        inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); finish(true, true); }
            else if (e.key === 'Escape') { e.preventDefault(); finish(false, true); }
        });
        inp.addEventListener('blur', () => finish(true, false));
    }
    list.addEventListener('dblclick', (e) => {
        const s = e.target.closest('.text');
        if (s) startEdit(s.closest('li'));
    });

    /* Перетаскивание */
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let drag = null;

    function flip(items, change) {
        const before = new Map(items.map(el => [el, el.getBoundingClientRect().top]));
        change();
        if (reduceMotion) return;
        for (const el of items) {
            const d = before.get(el) - el.getBoundingClientRect().top;
            if (!d) continue;
            el.style.transition = 'none';
            el.style.transform = 'translateY(' + d + 'px)';
            el.getBoundingClientRect();
            el.style.transition = 'transform .2s ease';
            el.style.transform = '';
            setTimeout(() => { el.style.transition = ''; }, 220);
        }
    }

    function syncOrder() {
        const order = [...list.children].map(x => x.dataset.id);
        tasks.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
        save();
    }

    list.addEventListener('pointerdown', (e) => {
        const h = e.target.closest('.handle');
        if (!h || e.button > 0) return;
        const li = h.closest('li');
        e.preventDefault();
        h.setPointerCapture(e.pointerId);
        drag = { li, startY: e.clientY, top0: li.offsetTop };
        li.classList.add('dragging');
    });

    list.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const li = drag.li;
        const place = () => {
            li.style.transform = 'translateY(' + (e.clientY - drag.startY - (li.offsetTop - drag.top0)) + 'px)';
        };
        place();
        const r = li.getBoundingClientRect(), mid = r.top + r.height / 2;
        const prev = li.previousElementSibling, next = li.nextElementSibling;
        const others = [...list.children].filter(x => x !== li);
        if (prev && mid < prev.getBoundingClientRect().top + prev.offsetHeight / 2) {
            flip(others, () => list.insertBefore(li, prev)); place();
        } else if (next && mid > next.getBoundingClientRect().top + next.offsetHeight / 2) {
            flip(others, () => list.insertBefore(next, li)); place();
        }
    });

    function endDrag() {
        if (!drag) return;
        const li = drag.li;
        drag = null;
        li.classList.remove('dragging');
        if (!reduceMotion) {
            li.style.transition = 'transform .2s ease';
            setTimeout(() => { li.style.transition = ''; }, 220);
        }
        li.style.transform = '';
        syncOrder();
    }
    list.addEventListener('pointerup', endDrag);
    list.addEventListener('pointercancel', endDrag);


    /* Переключение темы */
    const THEME_KEY = 'todo-theme';
    let animTimer;
    const root = document.documentElement, themeBtn = $('theme');
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const currentTheme = () => root.dataset.theme || (mq.matches ? 'dark' : 'light');
    function paintThemeBtn() {
        const dark = currentTheme() === 'dark';
        const label = dark ? 'Включить светлую тему' : 'Включить тёмную тему';
        themeBtn.textContent = dark ? '☀️' : '🌙';
        themeBtn.setAttribute('aria-label', label);
        themeBtn.title = label;
    }
    themeBtn.addEventListener('click', () => {
        const next = currentTheme() === 'dark' ? 'light' : 'dark';
        root.classList.add('theme-anim');
        clearTimeout(animTimer);
        animTimer = setTimeout(() => root.classList.remove('theme-anim'), 450);
        root.dataset.theme = next;
        try { localStorage.setItem(THEME_KEY, next); } catch (e) { }
        paintThemeBtn();
    });
    mq.addEventListener('change', paintThemeBtn);
    paintThemeBtn();

    render();
})();
