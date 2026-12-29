/*
 * Dark figures for article pages.
 *
 * In an article, write a fenced block with the language "viz" and a JSON spec:
 *
 *   ```viz
 *   {"type": "bars", "title": "...", "max": 100, "rows": [{"label": "A", "v": 42}]}
 *   ```
 *
 * Types: stats, flow, tree, bars, interval, range, stack, mixer, pairs, strip, orbit.
 * Plots get hover and keyboard tooltips plus a "View data" table built from the same numbers.
 */
(() => {
    const COLORS = { 1: 'var(--viz-1)', 2: 'var(--viz-2)', 3: 'var(--viz-3)', muted: 'var(--viz-muted)' };
    const SVG = 'http://www.w3.org/2000/svg';

    // All text goes through textContent, never innerHTML.
    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    };
    const svg = (tag, attrs, text) => {
        const node = document.createElementNS(SVG, tag);
        Object.entries(attrs || {}).forEach(([key, value]) => node.setAttribute(key, value));
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const color = key => COLORS[key] || COLORS[1];
    const minus = value => String(value).replace('-', '−');
    const fmt = (value, spec) => {
        if (value === null || value === undefined) return '–';
        const digits = spec.digits ?? 0;
        const sign = spec.signed && value > 0 ? '+' : '';
        return minus(sign + value.toFixed(digits)) + (spec.unit || '');
    };

    /* Tooltip ------------------------------------------------------------- */
    const tip = el('div', 'viz-tip');
    tip.setAttribute('role', 'status');
    document.body.appendChild(tip);

    const showTip = (lines, title, x, y) => {
        tip.replaceChildren(el('b', '', title));
        lines.forEach(line => {
            const row = el('div');
            if (line.color) row.style.setProperty('--c', line.color);
            row.append(el('strong', '', line.value), el('span', '', line.name));
            tip.appendChild(row);
        });
        tip.classList.add('is-on');
        const box = tip.getBoundingClientRect();
        tip.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - box.width - 8))}px`;
        tip.style.top = `${y + 18 + box.height > innerHeight ? Math.max(8, y - box.height - 14) : y + 18}px`;
    };
    const hideTip = () => tip.classList.remove('is-on');

    const attachTip = (node, title, lines) => {
        node.tabIndex = 0;
        node.setAttribute('role', 'img');
        node.setAttribute('aria-label', `${title}: ${lines.map(l => `${l.name} ${l.value}`).join(', ')}`);
        node.addEventListener('pointermove', e => showTip(lines, title, e.clientX, e.clientY));
        node.addEventListener('pointerleave', hideTip);
        node.addEventListener('focus', () => {
            if (!node.matches(':focus-visible')) return;
            const box = node.getBoundingClientRect();
            showTip(lines, title, box.left + box.width / 2, box.bottom - 12);
        });
        node.addEventListener('blur', hideTip);
    };
    addEventListener('scroll', hideTip, { passive: true });

    /* Row plots ----------------------------------------------------------- */
    const scale = spec => value => ((value - spec.min) / (spec.max - spec.min)) * 100;

    const gridLines = (track, spec, at) => {
        (spec.ticks || []).forEach(tick => {
            const line = el('span', `plot-grid${tick === 0 && spec.min < 0 ? ' is-zero' : ''}`);
            line.style.left = `${at(tick)}%`;
            track.appendChild(line);
        });
        (spec.refs || []).forEach(ref => {
            const line = el('span', 'plot-grid is-ref');
            line.style.left = `${at(ref.at)}%`;
            track.appendChild(line);
        });
    };

    const axis = (spec, at) => {
        const wrap = el('div', 'plot-axis');
        const ticks = el('div', 'plot-ticks');
        (spec.ticks || []).forEach(tick => {
            const label = el('span', '', fmt(tick, { ...spec, digits: spec.tickDigits ?? 0 }));
            label.style.left = `${at(tick)}%`;
            ticks.appendChild(label);
        });
        wrap.appendChild(ticks);
        if (spec.axis) wrap.appendChild(el('div', 'plot-caption', spec.axis));
        return wrap;
    };

    const refLabels = (spec, at) => {
        const wrap = el('div', 'plot-axis');
        const box = el('div', 'plot-ticks plot-reflabels');
        spec.refs.forEach(ref => {
            const left = at(ref.at);
            const label = el('span', left > 80 ? 'is-end' : left < 20 ? 'is-start' : '', ref.label);
            label.style.left = `${left}%`;
            box.appendChild(label);
        });
        wrap.appendChild(box);
        return wrap;
    };

    // Draws grouped rows. `draw(track, row, at)` adds the marks and returns the end label.
    const rowPlot = (spec, draw, tipLines, rowClass) => {
        const at = scale(spec);
        const plot = el('div', 'plot');
        if (spec.refs) plot.appendChild(refLabels(spec, at));
        let group;
        spec.rows.forEach(row => {
            if (row.group && row.group !== group) {
                group = row.group;
                plot.appendChild(el('div', 'plot-group', group));
            }
            const line = el('div', `plot-row ${rowClass || ''}`);
            const track = el('div', 'plot-track');
            gridLines(track, spec, at);
            const value = draw(track, row, at);
            line.append(el('div', 'plot-label', row.label), track, el('div', 'plot-value', value || ''));
            attachTip(line, row.group ? `${row.group}, ${row.label}` : row.label, tipLines(row));
            plot.appendChild(line);
        });
        plot.appendChild(axis(spec, at));
        return plot;
    };

    const place = (track, className, left, width, fill) => {
        const mark = el('span', className);
        mark.style.left = `${left}%`;
        if (width !== undefined) mark.style.width = `${width}%`;
        if (fill) mark.style.setProperty('--c', fill);
        track.appendChild(mark);
        return mark;
    };

    const legend = (series, shapeOf) => {
        const wrap = el('div', 'viz-legend');
        series.forEach((s, i) => {
            const item = el('span');
            const key = el('i', shapeOf(s, i));
            key.style.setProperty('--c', color(s.color ?? i + 1));
            item.append(key, document.createTextNode(s.name));
            wrap.appendChild(item);
        });
        return wrap;
    };

    const dataTable = (head, rows) => {
        const details = el('details', 'viz-data');
        details.appendChild(el('summary', '', 'View data'));
        const scroll = el('div', 'table-scroll');
        const table = el('table');
        const headRow = el('tr');
        head.forEach(text => headRow.appendChild(el('th', '', text)));
        const thead = el('thead');
        thead.appendChild(headRow);
        const tbody = el('tbody');
        rows.forEach(cells => {
            const tr = el('tr');
            cells.forEach(text => tr.appendChild(el('td', '', text)));
            tbody.appendChild(tr);
        });
        table.append(thead, tbody);
        scroll.appendChild(table);
        details.appendChild(scroll);
        return details;
    };
    const rowName = row => (row.group ? `${row.group}, ${row.label}` : row.label);

    /* Figure types -------------------------------------------------------- */
    const types = {
        stats(spec) {
            const wrap = el('div', 'readouts');
            spec.items.forEach(item => {
                const cell = el('div');
                cell.append(el('strong', '', item.v), el('span', '', item.l));
                wrap.appendChild(cell);
            });
            return [wrap];
        },

        flow(spec) {
            const steps = spec.steps;
            const list = el('ol', `flow${steps.length > 5 || spec.column ? ' is-column' : ''}`);
            list.style.setProperty('--n', steps.length);

            const route = svg('svg', { class: 'flow-route', viewBox: '0 0 100 84', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
            const points = steps.map((_, i) => [((i + 0.5) / steps.length) * 100, i % 2 ? 60 : 24]);
            const d = points.map(([x, y], i) => {
                if (!i) return `M${x},${y}`;
                const [px, py] = points[i - 1];
                const mid = (px + x) / 2;
                return `C${mid},${py} ${mid},${y} ${x},${y}`;
            }).join(' ');
            const defs = svg('defs');
            const gradient = svg('linearGradient', { id: 'flow-aurora', gradientUnits: 'userSpaceOnUse', x1: 0, x2: 100, y1: 0, y2: 0 });
            [['0', '#6ee7b7'], ['.5', '#7dd3fc'], ['1', '#a78bfa']].forEach(([offset, stop]) => gradient.appendChild(svg('stop', { offset, 'stop-color': stop })));
            defs.appendChild(gradient);
            route.append(defs, svg('path', { d }));

            steps.forEach((step, i) => {
                const item = el('li');
                item.append(el('span', 'flow-node', i + 1), el('span', 'flow-title', step.t));
                if (step.d) item.appendChild(el('span', 'flow-text', step.d));
                list.appendChild(item);
            });
            const wrap = el('div', 'flow-wrap');
            if (!list.classList.contains('is-column')) wrap.appendChild(route);
            wrap.appendChild(list);
            return [wrap];
        },

        tree(spec) {
            const build = (node, first) => {
                const item = el('li');
                const line = el('span', 'tree-node');
                if (node.on) line.appendChild(el('span', 'tree-on', node.on));
                line.appendChild(el('span', `tree-box${first ? ' is-start' : ''}${node.kind ? ` is-${node.kind}` : ''}`, node.t));
                item.appendChild(line);
                if (node.next) {
                    const list = el('ul');
                    node.next.forEach(child => list.appendChild(build(child)));
                    item.appendChild(list);
                }
                return item;
            };
            const root = el('ul', 'tree');
            root.appendChild(build(spec.root, true));
            return [root];
        },

        // One value per row, or one per series when `series` is set.
        bars(input) {
            const spec = { min: 0, ...input };
            const series = spec.series;
            const valuesOf = row => (series ? row.v : [row.v]);
            const plot = rowPlot(spec, (track, row, at) => {
                valuesOf(row).forEach((value, i) => {
                    if (value === null) return;
                    const fill = series ? color(series[i].color ?? i + 1) : color(spec.focus ? (row.focus ? 3 : 'muted') : 1);
                    const pair = series ? (i ? ' is-low' : ' is-high') : '';
                    place(track, `plot-bar${pair}`, 0, at(value), fill);
                    if (series) {
                        const label = place(track, 'plot-num', at(value));
                        label.textContent = fmt(value, spec);
                        label.style.marginLeft = '7px';
                        label.style.top = `calc(50% ${i ? '+' : '-'} 8px)`;
                    }
                });
                return series ? '' : fmt(row.v, spec);
            }, row => valuesOf(row).map((value, i) => ({
                name: series ? series[i].name : spec.measure || '',
                value: fmt(value, spec) + (row.approx && i ? ' (approx.)' : ''),
                color: series && color(series[i].color ?? i + 1)
            })), series ? 'is-pair' : '');
            const head = ['', ...(series ? series.map(s => s.name) : [spec.measure || 'Value'])];
            return [plot, series && legend(series, () => ''),
                dataTable(head, spec.rows.map(row => [rowName(row), ...valuesOf(row).map(v => fmt(v, spec))]))];
        },

        // Estimate with an interval. Rows whose interval stays below or at zero are coloured.
        interval(spec) {
            const plot = rowPlot(spec, (track, row, at) => {
                const fill = color(row.clear ? 2 : 'muted');
                if (row.lo !== undefined) place(track, 'plot-link is-ci', at(row.lo), at(row.hi) - at(row.lo), fill);
                place(track, `plot-dot${row.lo === undefined ? ' is-hollow' : ''}`, at(row.v), undefined, fill);
                return fmt(row.v, spec);
            }, row => [
                { name: spec.measure, value: fmt(row.v, spec), color: color(row.clear ? 2 : 'muted') },
                { name: '95% interval', value: row.lo === undefined ? 'not available' : `${fmt(row.lo, spec)} to ${fmt(row.hi, spec)}` }
            ]);
            return [plot, legend(spec.keys, () => 'is-dot'),
                dataTable(['', spec.measure, '95% interval'], spec.rows.map(row => [
                    rowName(row), fmt(row.v, spec),
                    row.lo === undefined ? '–' : `${fmt(row.lo, spec)} to ${fmt(row.hi, spec)}`
                ]))];
        },

        // Several values on one row, joined by a line. `panels` repeats it side by side in rows.
        range(input) {
            const shapes = ['', ' is-diamond', ' is-square'];
            const series = input.series;
            const panels = input.panels || [input];
            const wrap = el('div', 'plot-panels');
            panels.forEach(panel => {
                const spec = { ...input, ...panel };
                const plot = rowPlot(spec, (track, row, at) => {
                    const known = row.v.filter(v => v !== null);
                    const lo = Math.min(...known);
                    const hi = Math.max(...known);
                    if (known.length > 1) place(track, 'plot-link', at(lo), at(hi) - at(lo));
                    if (spec.arrow) place(track, 'plot-arrow', at(row.v[1]));
                    row.v.forEach((value, i) => {
                        if (value === null) return;
                        place(track, `plot-dot${shapes[i]}`, at(value), undefined, color(series[i].color ?? i + 1));
                        if (spec.labels) {
                            const left = value === lo && (known.length > 1 || i === 0);
                            const label = place(track, `plot-num${left ? ' is-left' : ''}`, at(value));
                            label.textContent = fmt(value, spec);
                            label.style.marginLeft = left ? '-11px' : '11px';
                        }
                    });
                    return '';
                }, row => row.v.map((value, i) => ({ name: series[i].name, value: fmt(value, spec), color: color(series[i].color ?? i + 1) })).filter(l => l.value !== '–'));
                const box = el('div');
                box.style.setProperty('--track-value', spec.labels ? '1.5rem' : '0.5rem');
                if (panel.name) box.appendChild(el('div', 'plot-panel-title', panel.name));
                box.appendChild(plot);
                wrap.appendChild(box);
            });
            const rows = panels.flatMap(panel => panel.rows.map(row => [
                (panel.name ? `${panel.name}: ` : '') + rowName(row), ...row.v.map(v => fmt(v, input))
            ]));
            return [wrap, legend(series, (_, i) => ['is-dot', 'is-diamond', ''][i]), dataTable(['', ...series.map(s => s.name)], rows)];
        },

        stack(spec) {
            const plot = rowPlot(spec, (track, row, at) => {
                let start = 0;
                row.v.forEach((value, i) => {
                    if (!value) return;
                    const seg = place(track, `plot-seg${spec.series[i].hatch ? ' is-hatch' : ''}`, at(start), 0, color(spec.series[i].color ?? i + 1));
                    seg.style.width = `calc(${at(value)}% - 2px)`;
                    if (i === 0) seg.textContent = value;
                    start += value;
                });
                return row.v[2] ? String(row.v[2]) : '';
            }, row => row.v.map((value, i) => ({ name: spec.series[i].name, value: String(value), color: color(spec.series[i].color ?? i + 1) })));
            return [plot, legend(spec.series, () => ''),
                dataTable(['', ...spec.series.map(s => s.name)], spec.rows.map(row => [rowName(row), ...row.v]))];
        },

        mixer(spec) {
            const wrap = el('div', 'mixer');
            spec.rows.forEach(row => {
                const line = el('div', 'mixer-row');
                line.appendChild(el('b', '', row.label));
                row.chunks.forEach(([text, lane]) => {
                    const chip = el('span', 'mixer-chip', text);
                    chip.style.setProperty('--c', color(lane));
                    chip.title = spec.series[lane - 1].name;
                    line.appendChild(chip);
                });
                wrap.appendChild(line);
            });
            return [wrap, legend(spec.series, () => '')];
        },

        pairs(spec) {
            const wrap = el('div', 'pairs');
            wrap.setAttribute('role', 'img');
            wrap.setAttribute('aria-label', spec.rows.map((row, i) => `${row}: ${spec.cols[i]}`).join('; '));
            wrap.style.setProperty('--n', spec.cols.length);
            wrap.appendChild(el('span'));
            spec.cols.forEach(col => wrap.appendChild(el('span', 'pairs-col', col)));
            spec.rows.forEach((row, r) => {
                wrap.appendChild(el('span', 'pairs-row', row));
                spec.cols.forEach((col, c) => {
                    const cell = el('i', r === c ? 'is-on' : '');
                    cell.title = `${row}, ${col}${r === c ? ' (expected)' : ''}`;
                    wrap.appendChild(cell);
                });
            });
            return [wrap];
        },

        strip(spec) {
            const wrap = el('div', 'strip');
            const at = value => (value / spec.max) * 100;
            wrap.appendChild(el('span', 'strip-line'));
            const add = (className, x, text) => {
                const node = el('span', className, text);
                node.style.left = `${at(x)}%`;
                wrap.appendChild(node);
            };
            spec.cuts.forEach(cut => { add('strip-cut', cut.at); add('strip-text is-bottom', cut.at, cut.label); });
            spec.events.forEach(event => { add('strip-mark', event.at); add('strip-text is-top', event.at, event.label); });
            return [wrap];
        },

        orbit(spec) {
            const angles = [100, -35, 200, 30, 250];
            const wrap = el('div', 'orbit-wrap');
            const chart = svg('svg', { class: 'orbit', viewBox: '0 0 300 300', 'aria-hidden': 'true' });
            const defs = svg('defs');
            const sun = svg('linearGradient', { id: 'orbit-sun', x1: 0, y1: 0, x2: 1, y2: 1 });
            [['0', '#6ee7b7'], ['.5', '#7dd3fc'], ['1', '#a78bfa']].forEach(([offset, stop]) => sun.appendChild(svg('stop', { offset, 'stop-color': stop })));
            defs.appendChild(sun);
            chart.appendChild(defs);
            const n = spec.items.length;
            const radii = spec.items.map((_, i) => 68 + (i * 70) / Math.max(1, n - 1));
            radii.forEach(r => chart.appendChild(svg('circle', { class: 'ring', cx: 150, cy: 150, r })));
            chart.appendChild(svg('circle', { cx: 150, cy: 150, r: 42, fill: 'url(#orbit-sun)' }));
            chart.appendChild(svg('text', { x: 150, y: 154.5 }, spec.sun));
            const key = el('ol', 'orbit-key');
            spec.items.forEach((item, i) => {
                const angle = (angles[i] * Math.PI) / 180;
                const x = 150 + radii[i] * Math.cos(angle);
                const y = 150 + radii[i] * Math.sin(angle);
                chart.append(svg('circle', { class: 'planet', cx: x, cy: y, r: 13 }), svg('text', { class: 'planet-id', x, y: y + 4 }, i + 1));
                const line = el('li');
                const body = el('span');
                body.append(el('strong', '', item.t), el('span', '', item.d));
                line.append(el('b', '', i + 1), body);
                key.appendChild(line);
            });
            wrap.append(chart, key);
            return [wrap];
        }
    };

    window.renderArticleFigures = root => {
        root.querySelectorAll('pre > code.language-viz').forEach((code, index) => {
            let spec;
            try {
                spec = JSON.parse(code.textContent);
            } catch (error) {
                console.error('Invalid figure spec:', error);
                return;
            }
            if (!types[spec.type]) return;
            const figure = el('figure', 'viz');
            figure.appendChild(el('span', 'viz-id', `Fig ${String(index + 1).padStart(2, '0')}`));
            const caption = el('figcaption');
            caption.appendChild(el('div', 'viz-title', spec.title));
            if (spec.sub) caption.appendChild(el('div', 'viz-sub', spec.sub));
            figure.appendChild(caption);
            const [body, ...rest] = types[spec.type](spec);
            const holder = el('div', 'viz-body');
            holder.appendChild(body);
            figure.appendChild(holder);
            rest.filter(Boolean).forEach(node => figure.appendChild(node));
            if (spec.note) {
                const note = el('div', 'viz-note', spec.note);
                const data = figure.querySelector('.viz-data');
                data ? data.before(note) : figure.appendChild(note);
            }
            code.parentElement.replaceWith(figure);
        });
    };
})();
