/* Loads one whitelisted markdown article and renders it in the site theme. */
(() => {
    const articles = {
        'articles/capstone-intuitive-physics.md': { category: 'NYU MS Capstone', date: 'December 2026', read: '5 min' },
        'articles/language-highway.md': { category: 'LLM Research', date: 'December 2026', read: '6 min', code: 'https://github.com/NYUMSProjects/LanguageHighway' },
        'articles/birdclef-2026.md': { category: 'Audio ML', date: 'June 2026', read: '10 min' },
        'articles/adversarial-cognitive-manipulation.md': { category: 'Cognitive Science', date: 'June 2026', read: '12 min', code: 'https://github.com/NYUMSProjects/InterpretableAdversarialManipulation' },
        'articles/nyc-street-fix.md': { category: 'AI Agent', date: 'April 2026', read: '8 min' },
        'articles/physics-video-generation.md': { category: 'Generative AI', date: 'December 2025', read: '9 min', code: 'https://github.com/NYUMSProjects/PhysVideoGenerator' },
        'articles/entity-labelling.md': { category: 'NLP', date: 'July 2025', read: '8 min' },
        'articles/auto-regexify.md': { category: 'NLP', date: 'July 2025', read: '6 min' },
        'articles/sms-classification.md': { category: 'Deep Learning', date: 'July 2025', read: '12 min' },
        'articles/merchant-categorization.md': { category: 'ML', date: 'October 2024', read: '10 min' }
    };

    const content = document.getElementById('article-content');
    const title = document.getElementById('article-title');

    // Mobile menu, same behaviour as the homepage
    const hamburger = document.querySelector('.hamburger');
    const menu = document.querySelector('.nav-menu');
    const setMenu = open => {
        hamburger.classList.toggle('active', open);
        menu.classList.toggle('active', open);
    };
    hamburger.addEventListener('click', event => {
        event.stopPropagation();
        setMenu(!menu.classList.contains('active'));
    });
    document.addEventListener('click', event => {
        if (!menu.contains(event.target) || event.target.closest('a')) setMenu(false);
    });

    const showStatus = (heading, message) => {
        title.textContent = heading;
        const status = document.createElement('div');
        status.className = 'article-status';
        const text = document.createElement('p');
        text.textContent = message;
        status.appendChild(text);
        content.replaceChildren(status);
    };

    // Works on parsed nodes, so code samples are never altered.
    const sanitize = html => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('script, iframe, object, embed, form, style, link, meta, base').forEach(node => node.remove());
        doc.querySelectorAll('*').forEach(node => {
            [...node.attributes].forEach(attr => {
                const value = attr.value.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
                const unsafeUrl = ['href', 'src', 'xlink:href', 'action', 'formaction'].includes(attr.name)
                    && /^(javascript|vbscript|data):/.test(value);
                if (attr.name.startsWith('on') || unsafeUrl) node.removeAttribute(attr.name);
            });
        });
        return [...doc.body.childNodes];
    };

    const telemetry = meta => {
        const strip = document.getElementById('article-telemetry');
        const add = (label, value, href) => {
            const item = document.createElement(href ? 'a' : 'span');
            if (href) {
                item.href = href;
                item.target = '_blank';
                item.rel = 'noopener noreferrer';
            }
            const name = document.createElement('b');
            name.textContent = label;
            item.append(name, value);
            strip.appendChild(item);
        };
        add('Date', meta.date);
        add('Reading time', meta.read);
        if (meta.code) add('Code', 'View on GitHub ↗', meta.code);
        strip.hidden = false;
    };

    const dressCode = () => {
        content.querySelectorAll('pre > code').forEach(code => {
            const lang = (code.className.match(/language-(\w+)/) || [])[1];
            if (lang && window.hljs?.getLanguage(lang)) {
                code.innerHTML = window.hljs.highlight(code.textContent, { language: lang }).value;
            }
            const frame = document.createElement('div');
            frame.className = 'code-frame';
            const bar = document.createElement('div');
            bar.className = 'code-bar';
            const name = document.createElement('span');
            name.textContent = lang || 'text';
            const copy = document.createElement('button');
            copy.type = 'button';
            copy.className = 'code-copy';
            copy.textContent = 'Copy';
            copy.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(code.textContent);
                    copy.textContent = 'Copied';
                } catch {
                    copy.textContent = 'Copy failed';
                }
                setTimeout(() => { copy.textContent = 'Copy'; }, 1600);
            });
            bar.append(name, copy);
            const pre = code.parentElement;
            pre.tabIndex = 0;
            pre.replaceWith(frame);
            frame.append(bar, pre);
        });
    };

    const path = new URLSearchParams(location.search).get('article');
    const meta = Object.hasOwn(articles, path) ? articles[path] : null;
    if (!meta) {
        showStatus('Article not found', 'Go back to the portfolio and pick a project from there.');
        return;
    }

    fetch(path)
        .then(response => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.text();
        })
        .then(markdown => {
            content.replaceChildren(...sanitize(window.marked.parse(markdown)));

            // The page header shows the title, so it isn't repeated in the body
            const heading = content.querySelector('h1');
            const name = heading ? heading.textContent : 'Article';
            heading?.remove();
            title.textContent = name;
            document.title = `${name} | Abhishek Bakshi`;
            document.getElementById('article-category').textContent = meta.category;
            telemetry(meta);

            window.renderArticleFigures(content);
            dressCode();
            content.querySelectorAll('table').forEach(table => {
                if (table.closest('.table-scroll')) return;
                const wrap = document.createElement('div');
                wrap.className = 'table-scroll';
                table.replaceWith(wrap);
                wrap.appendChild(table);
            });
        })
        .catch(error => {
            console.error('Error loading article:', error);
            showStatus('Article could not be loaded', 'Check your connection and reload the page.');
        });
})();
