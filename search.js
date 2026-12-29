class PriceSearcher {
    #phoneticCache = new WeakMap();

    constructor(products) {
        this.products = products;
    }

    plainKey(text) {
        return text.toLowerCase()
            .normalize('NFD').replace(/\p{M}/gu, '')
            .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    phoneticKey(text) {
        return this.plainKey(text)
            .replace(/ph/g, 'f').replace(/gh/g, 'g').replace(/sh|ch/g, 'C')
            .replace(/ll/g, 'y').replace(/qu/g, 'k')
            .replace(/([a-zC])\1+/g, '$1')
            .replace(/gu(?=[ei])/g, 'g').replace(/[gj]/g, 'j')
            .replace(/c(?=[ei])/g, 's').replace(/[zs]/g, 's').replace(/[cq]/g, 'k')
            .replace(/v/g, 'b').replace(/w/g, 'u').replace(/h/g, '')
            .replace(/y\b/g, 'i')
            .replace(/\bs(?=[^aeiou\s0-9])/g, 'es');
    }

    keysOf(product) {
        let cached = this.#phoneticCache.get(product);
        if (!cached) {
            const plain = this.plainKey(product.name);
            const phonetic = this.phoneticKey(product.name);
            cached = {
                plain: plain,
                plainWords: plain.split(' '),
                full: phonetic,
                words: phonetic.split(' '),
                options: product.options.map(option => this.plainKey(option))
            };
            this.#phoneticCache.set(product, cached);
        }
        return cached;
    }

    sortByPriority(list) {
        return list.slice().sort((a, b) => b.priority - a.priority);
    }

    search(text) {
        const query = this.plainKey(text);
        if (!query)
            return {main: [], similar: [], optionMatches: new Map()};

        const found = new Set();
        const byName = [];
        const byOption = [];
        const optionMatches = new Map();

        this.products.forEach(product => {
            const keys = this.keysOf(product);
            if (keys.plain.startsWith(query) || keys.plainWords.some(word => word.startsWith(query))) {
                byName.push(product);
                found.add(product);
                return;
            }
            if (query.length >= 2) {
                const matched = product.options.filter((option, index) => keys.options[index].startsWith(query));
                if (matched.length > 0) {
                    byOption.push(product);
                    found.add(product);
                    optionMatches.set(product, matched);
                }
            }
        });

        const similar = this.searchSimilar(text, found);
        const main = [...this.sortByPriority(byName), ...this.sortByPriority(byOption)];
        if (found.size === 0 && similar.length === 0)
            return {main: [], similar: this.searchAbbreviation(text), optionMatches};
        return {main, similar, optionMatches};
    }

    prefixDistance(query, target, limit) {
        const maxLength = Math.min(target.length, query.length + limit);
        let beforePrevious = null;
        let previous = Array.from({length: maxLength + 1}, (_, j) => j);
        for (let i = 1; i <= query.length; i++) {
            const current = [i];
            for (let j = 1; j <= maxLength; j++) {
                const cost = query[i - 1] === target[j - 1] ? 0 : 1;
                current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
                if (i > 1 && j > 1 && query[i - 1] === target[j - 2] && query[i - 2] === target[j - 1])
                    current[j] = Math.min(current[j], beforePrevious[j - 2] + 1);
            }
            beforePrevious = previous;
            previous = current;
        }
        return Math.min(...previous);
    }

    searchSimilar(text, found) {
        const queryKey = this.phoneticKey(text);
        const length = queryKey.replace(/ /g, '').length;
        if (length < 3)
            return [];

        const limit = length <= 4 ? 0 : (length <= 7 ? 1 : 2);
        const maxDistance = found.size > 0 ? 0 : limit;
        const groups = Array.from({length: 6}, () => []);
        this.products.forEach(product => {
            if (found.has(product))
                return;
            const keys = this.keysOf(product);
            const targets = queryKey.includes(' ') ? [keys.full] : keys.words;
            let bestGroup = groups.length;
            for (const target of targets) {
                if (target[0] !== queryKey[0])
                    continue;
                const distance = this.prefixDistance(queryKey, target, limit);
                if (distance <= maxDistance)
                    bestGroup = Math.min(bestGroup, distance * 2 + (target.length <= queryKey.length + distance ? 0 : 1));
            }
            if (bestGroup < groups.length)
                groups[bestGroup].push(product);
        });
        return groups.flatMap(group => this.sortByPriority(group));
    }

    skippedLetters(query, word) {
        if (query[0] !== word[0])
            return -1;
        let position = 0;
        for (const letter of query) {
            position = word.indexOf(letter, position);
            if (position === -1)
                return -1;
            position++;
        }
        return position - query.length;
    }

    searchAbbreviation(text) {
        const query = this.plainKey(text).replace(/ /g, '');
        if (query.length < 3)
            return [];

        const groups = [];
        this.products.forEach(product => {
            let best = -1;
            for (const word of this.keysOf(product).plainWords) {
                const skipped = this.skippedLetters(query, word);
                if (skipped !== -1 && (best === -1 || skipped < best))
                    best = skipped;
            }
            if (best !== -1)
                (groups[best] ??= []).push(product);
        });
        return groups.filter(Boolean).flatMap(group => this.sortByPriority(group));
    }
}

class PriceParser {
    static parse(text) {
        const result = {updated: null, products: []};
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line)
                continue;
            if (line.startsWith('#')) {
                const match = line.match(/^#\s*updated\s*=\s*(.+)$/i);
                if (match) {
                    const date = new Date(match[1].trim());
                    if (!isNaN(date))
                        result.updated = date;
                }
                continue;
            }
            const parts = line.split(';');
            const productName = parts[0].trim();
            if (parts.length < 2 || !productName || productName.toLowerCase() === 'producto')
                continue;
            const price = Number(parts[1].replace(/\D/g, ''));
            const type = Number(parts[2]);
            const priority = Number(parts[3]);
            result.products.push({
                name: productName,
                price: isFinite(price) ? price : 0,
                type: isFinite(type) ? type : 0,
                priority: isFinite(priority) ? priority : 0,
                options: (parts[4] || '').split(',').map(option => option.trim()).filter(Boolean)
            });
        }
        return result;
    }
}
