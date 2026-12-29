const PRICES_URL = 'prices.txt';
const CACHE_KEY = 'prices-text';
const PAGE_SIZE = 40;

const searchInput = document.getElementById('searchInput');
const searchForm = document.getElementById('searchForm');
const clearButton = document.getElementById('clear');
const refreshButton = document.getElementById('refresh');
const updatedLabel = document.getElementById('updated');
const statusLabel = document.getElementById('status');
const resultsList = document.getElementById('results');
const moreButton = document.getElementById('more');
const emptyBlock = document.getElementById('empty');

let searcher = new PriceSearcher([]);
let currentResult = null;
let visibleCount = PAGE_SIZE;

const priceFormat = new Intl.NumberFormat('es-CO');
const dateFormat = new Intl.DateTimeFormat('es-CO', {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'});

const showStatus = message => {
    statusLabel.textContent = message || '';
    statusLabel.hidden = !message;
};

const applyPrices = text => {
    const parsed = PriceParser.parse(text);
    if (parsed.products.length === 0)
        throw new Error('empty');
    searcher = new PriceSearcher(parsed.products);
    updatedLabel.textContent = parsed.updated ? `Precios del ${dateFormat.format(parsed.updated)}` : 'Lista de precios cargada';
    updatedLabel.title = `${parsed.products.length} productos`;
    render();
};

const loadPrices = async () => {
    refreshButton.classList.add('spinning');
    try {
        const response = await fetch(`${PRICES_URL}?t=${Date.now()}`, {cache: 'no-store'});
        if (!response.ok)
            throw new Error(response.status);
        const text = await response.text();
        applyPrices(text);
        try { localStorage.setItem(CACHE_KEY, text); } catch (error) {}
        showStatus('');
    } catch (error) {
        let cached = null;
        try { cached = localStorage.getItem(CACHE_KEY); } catch (storageError) {}
        if (cached) {
            try {
                applyPrices(cached);
                showStatus('Sin conexión: te muestro la última lista guardada en este celular.');
            } catch (parseError) {
                updatedLabel.textContent = 'No se pudo leer la lista';
            }
        } else {
            updatedLabel.textContent = 'Sin lista de precios';
            showStatus('No pude cargar los precios. Revisa tu conexión e intenta de nuevo.');
        }
    } finally {
        refreshButton.classList.remove('spinning');
    }
};

const createCard = (product, matchedOptions) => {
    const item = document.createElement('li');
    item.className = 'card';

    const info = document.createElement('div');
    info.className = 'card-info';
    const name = document.createElement('p');
    name.className = 'card-name';
    name.textContent = product.name;
    info.appendChild(name);

    if (product.options.length > 0) {
        const chips = document.createElement('div');
        chips.className = 'chips';
        product.options.forEach(option => {
            const chip = document.createElement('span');
            chip.className = 'chip' + (matchedOptions && matchedOptions.includes(option) ? ' match' : '');
            chip.textContent = option;
            chips.appendChild(chip);
        });
        info.appendChild(chips);
    }

    const price = document.createElement('div');
    price.className = 'card-price';
    if (product.type === 2) {
        price.textContent = 'Precio variable';
        price.classList.add('special');
    } else if (product.price <= 0) {
        price.textContent = 'Sin precio';
        price.classList.add('special');
    } else {
        price.textContent = `$ ${priceFormat.format(product.price)}`;
    }

    item.append(info, price);
    return item;
};

const addTitle = text => {
    const title = document.createElement('li');
    title.className = 'group-title';
    title.textContent = text;
    resultsList.appendChild(title);
};

function render() {
    const query = searchInput.value;
    clearButton.hidden = query.length === 0;
    resultsList.textContent = '';

    if (!searcher.plainKey(query)) {
        currentResult = null;
        moreButton.hidden = true;
        emptyBlock.hidden = false;
        return;
    }

    currentResult = searcher.search(query);
    const {main, similar, optionMatches} = currentResult;
    const total = main.length + similar.length;
    emptyBlock.hidden = true;

    if (total === 0) {
        const none = document.createElement('li');
        none.className = 'none';
        none.textContent = 'No encontré ese producto';
        resultsList.appendChild(none);
        moreButton.hidden = true;
        return;
    }

    let shown = 0;
    main.slice(0, visibleCount).forEach(product => {
        resultsList.appendChild(createCard(product, optionMatches.get(product)));
        shown++;
    });
    if (similar.length > 0 && shown < visibleCount) {
        addTitle(main.length > 0 ? 'También parecidos' : 'Resultados parecidos');
        similar.slice(0, visibleCount - shown).forEach(product => {
            resultsList.appendChild(createCard(product));
            shown++;
        });
    }
    moreButton.hidden = shown >= total;
}

searchInput.addEventListener('input', () => {
    visibleCount = PAGE_SIZE;
    render();
});

searchForm.addEventListener('submit', event => {
    event.preventDefault();
    searchInput.blur();
});

clearButton.addEventListener('click', () => {
    searchInput.value = '';
    visibleCount = PAGE_SIZE;
    render();
    searchInput.focus();
});

moreButton.addEventListener('click', () => {
    visibleCount += PAGE_SIZE;
    render();
});

refreshButton.addEventListener('click', loadPrices);

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible')
        loadPrices();
});

if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('sw.js').catch(() => {});

loadPrices();
