// ═══════════════════════════════════════════
//  LANGUAGE SYSTEM
// ═══════════════════════════════════════════

let currentLang = 'es';

async function loadLang(lang) {
    try {
        const res = await fetch(`./locales/${lang}/${lang}.json`);
        if (!res.ok) throw new Error('Language file not found');

        const translations = await res.json();

        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (translations[key] !== undefined) {
                el.innerHTML = translations[key];
            }
        });

        document.documentElement.lang = lang;
        currentLang = lang;

        // Re-render all chapters after lang change
        document.querySelectorAll('[data-chapter]').forEach(article => {
            const folder = article.dataset.chapter;
            const container = article.querySelector('.chapter-content');
            if (folder && container) renderChapter(folder, container);
        });

    } catch (error) {
        console.error('Error loading language:', error);
    }
}

function setLang(lang) {
    localStorage.setItem('lang', lang);

    const btnEs = document.getElementById('btn-es');
    const btnEn = document.getElementById('btn-en');

    if (lang === 'en') {
        document.body.classList.add('lang-en');
        btnEs?.classList.remove('active');
        btnEn?.classList.add('active');
        btnEs?.setAttribute('aria-pressed', 'false');
        btnEn?.setAttribute('aria-pressed', 'true');
    } else {
        document.body.classList.remove('lang-en');
        btnEs?.classList.add('active');
        btnEn?.classList.remove('active');
        btnEs?.setAttribute('aria-pressed', 'true');
        btnEn?.setAttribute('aria-pressed', 'false');
    }

    loadLang(lang);
}


// ═══════════════════════════════════════════
//  CHAPTER RENDERER
// ═══════════════════════════════════════════

/**
 * Builds a DOM element from a content block descriptor.
 *
 * Supported block types:
 *   p            → <p> — normal paragraph. Supports inline spans via "spans" array.
 *   whisper      → <p class="whisper"> — faded inner voice
 *   scream       → <span class="scream"> — single explosive moment (use once per chapter)
 *   divider      → <div class="distort"> — section break
 *   broken-quote → <blockquote class="broken-quote"> — poetic standalone thought
 *   letter       → <div class="letter-block"> — document/note/message inside the story
 *   margin-note  → wraps next sibling; floats a note to the right (see CSS)
 *   horror       → <p class="horror"> — gothic lettering moment
 *   blood        → <p> with <span class="blood"> — pulsing wound text
 *   fragment     → <span class="fragment"> — cold monospace fragment
 *   redacted     → inline <span class="redacted"> inside a <p>
 *
 * Inline formatting inside "text":
 *   Wrap any word/phrase with {bold:text}, {strike:text}, {redacted:text},
 *   {whisper:text}, {blood:text}, {glitch:text} — the renderer will convert these.
 *
 * Example block:
 *   { "type": "p", "text": "Me despertaba y todo {bold:pesaba}." }
 *   { "type": "whisper", "text": "nada llegaba del todo." }
 *   { "type": "scream", "text": "NO PUEDO MÁS" }
 *   { "type": "broken-quote", "text": "Quería tanto que saliera bien..." }
 *   { "type": "letter", "date": "sin fecha", "text": "...", "sign": "— yo" }
 *   { "type": "divider" }
 */

function parseInline(text) {
    if (!text) return '';
    return text
        .replace(/\{bold:([^}]+)\}/g, '<span class="bold">$1</span>')
        .replace(/\{strike:([^}]+)\}/g, '<span class="strike">$1</span>')
        .replace(/\{redacted:([^}]+)\}/g, '<span class="redacted">$1</span>')
        .replace(/\{whisper:([^}]+)\}/g, '<span class="whisper">$1</span>')
        .replace(/\{blood:([^}]+)\}/g, '<span class="blood">$1</span>')
        .replace(/\{glitch:([^}]+)\}/g, '<span class="glitch-text" data-text="$1">$1</span>');
}

function buildBlock(block) {
    const t = block.type;

    if (t === 'p') {
        const el = document.createElement('p');
        el.innerHTML = parseInline(block.text);
        return el;
    }

    if (t === 'whisper') {
        const el = document.createElement('p');
        el.innerHTML = `<span class="whisper">${parseInline(block.text)}</span>`;
        return el;
    }

    if (t === 'scream') {
        const el = document.createElement('span');
        el.className = 'scream';
        el.setAttribute('aria-label', 'grito');
        el.innerHTML = parseInline(block.text);
        return el;
    }

    if (t === 'divider') {
        const el = document.createElement('div');
        el.className = 'distort';
        el.setAttribute('aria-hidden', 'true');
        el.textContent = block.text || '— · — · — · — · — · — · — · — · — · —';
        return el;
    }

    if (t === 'broken-quote') {
        const el = document.createElement('blockquote');
        el.className = 'broken-quote';
        const p = document.createElement('p');
        p.innerHTML = parseInline(block.text);
        const glitch = document.createElement('span');
        glitch.className = 'glitch-line';
        glitch.textContent = block.tag || '// fragmento';
        el.appendChild(p);
        el.appendChild(glitch);
        return el;
    }

    if (t === 'letter') {
        const el = document.createElement('div');
        el.className = 'letter-block';
        if (block.date) {
            const date = document.createElement('span');
            date.className = 'letter-date';
            date.textContent = block.date;
            el.appendChild(date);
        }
        const body = document.createElement('p');
        body.innerHTML = parseInline(block.text);
        el.appendChild(body);
        if (block.sign) {
            const sign = document.createElement('span');
            sign.className = 'letter-sign';
            sign.textContent = block.sign;
            el.appendChild(sign);
        }
        return el;
    }

    if (t === 'horror') {
        const el = document.createElement('p');
        el.className = 'horror';
        el.innerHTML = parseInline(block.text);
        return el;
    }

    if (t === 'blood') {
        const el = document.createElement('p');
        el.innerHTML = `<span class="blood">${parseInline(block.text)}</span>`;
        return el;
    }

    if (t === 'fragment') {
        const el = document.createElement('p');
        el.innerHTML = `<span class="fragment">${parseInline(block.text)}</span>`;
        return el;
    }

    if (t === 'margin-note') {
        // Returns a wrapper — margin note floats via CSS on the next sibling
        const el = document.createElement('p');
        const note = document.createElement('span');
        note.className = 'margin-note';
        note.setAttribute('aria-hidden', 'true');
        note.textContent = block.text;
        el.appendChild(note);
        if (block.after) el.innerHTML += parseInline(block.after);
        return el;
    }

    // Fallback: unknown type renders as plain paragraph
    console.warn(`[chapter-renderer] Unknown block type: "${t}"`);
    const el = document.createElement('p');
    el.innerHTML = parseInline(block.text || '');
    return el;
}

async function renderChapter(folder, container) {
    try {
        const res = await fetch(`chapters/${folder}/${currentLang}.json`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        container.innerHTML = '';

        if (!Array.isArray(data.content)) {
            throw new Error('content debe ser un array de bloques');
        }

        data.content.forEach(block => {
            const el = buildBlock(block);
            if (el) container.appendChild(el);
        });

    
        const titleEl = container.closest('[data-chapter]')?.querySelector('.chapter-title');
        const numEl = container.closest('[data-chapter]')?.querySelector('.chapter-num');

        if (titleEl && data.chapter_title) titleEl.textContent = data.chapter_title;
        if (numEl && data.chapter_num) numEl.textContent = data.chapter_num;

        console.log(`✅ Capítulo ${folder} (${currentLang}) cargado`);

    } catch (e) {
        console.error(`❌ Error cargando ${folder}/${currentLang}:`, e);
        container.innerHTML = `<p style="color:#ff6b6b;">Error al cargar el capítulo.</p>`;
    }
}


// ═══════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
    const savedLang = localStorage.getItem('lang') ||
        (navigator.language.startsWith('es') ? 'es' : 'en');

    setLang(savedLang);

    document.documentElement.classList.add('lang-ready');
});