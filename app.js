//wrap everything in an IIFE to prevent global scope pollution

(function() {
    
    //configuration imported from config.js
    const API_KEY      = CONFIG.API_KEY;
    const ACCESS_TOKEN = CONFIG.ACCESS_TOKEN;
    const BASE_URL     = CONFIG.BASE_URL;
    const IMG_BASE     = CONFIG.IMG_BASE;

    // state management
    let activeIndex   = -1;
    let selectedMovie = null;
    let controller    = null;
    const cache       = new Map();
    const MAX_CACHE_SIZE = 50; //cache limit to prevent memory leaks

    //DOM references
    const searchInput   = document.getElementById('search-input');
    const resultList    = document.getElementById('result-list');
    const resultHeader  = document.getElementById('results-header');
    const statusBar     = document.getElementById('status-bar');
    const detailEmpty   = document.getElementById('detail-empty');
    const detailContent = document.getElementById('detail-content');
    const template      = document.getElementById('result-template');
    const searchWrap    = searchInput.closest('[data-loading]');

    //debounce function with a cancel method
    function debounce(func, delay) {
        let timeoutId;
        const debounced = (...args) => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => func(...args), delay);
        };
        debounced.cancel = () => clearTimeout(timeoutId);
        return debounced;
    }

    //XSS hardening
    function buildHighlightedTitle(title, query) {
        const container = document.createElement('span');
        if (!query) { container.textContent = title; return container; }

        const idx = title.toLowerCase().indexOf(query.toLowerCase());
        if (idx === -1) { container.textContent = title; return container; }

        container.appendChild(document.createTextNode(title.slice(0, idx)));

        const match = document.createElement('span');
        match.className = 'highlight';
        match.textContent = title.slice(idx, idx + query.length);
        container.appendChild(match);

        container.appendChild(document.createTextNode(title.slice(idx + query.length)));
        return container;
    }

    async function fetchJSON(url, signal = null) {
        const res = await fetch(url, {
            signal,
            headers: {
                'Authorization': `Bearer ${ACCESS_TOKEN}`,
                'accept': 'application/json'
            }
        });
        if (!res.ok) throw new Error(`API Error: ${res.status}`);
        return res.json();
    }

    function getImageUrl(path, size = 'w500') {
        return path ? `${IMG_BASE}/${size}${path}` : null;
    }

    function setActive(idx) {
        activeIndex = idx;
        const items = document.querySelectorAll('.result-item');
        items.forEach((el, i) => {
            el.classList.toggle('active', i === idx);
            if (i === idx) el.scrollIntoView({ block: 'nearest' });
        });
    }

    function selectMovie(idx, currentList) {
        const movie = currentList[idx];
        if (!movie) return;
        setActive(idx);
        selectedMovie = movie;
        loadMovieDetails(movie);
    }

    //rendering for each movie component
    function renderResults(movies, query) {
        activeIndex = -1; // FIX: Reset active index on new render

        if (!movies.length) {
            resultList.innerHTML = '';
            resultHeader.textContent = 'NO RESULTS';
            return;
        }

        const frag = new DocumentFragment();

        //retrieves movie information
        movies.forEach((movie, i) => {
            const clone   = template.content.cloneNode(true);
            const item    = clone.querySelector('.result-item');
            const titleEl = clone.querySelector('.result-title');
            const meta    = clone.querySelector('.result-meta');
            const rating  = clone.querySelector('.result-rating');
            const imgSlot = clone.querySelector('.result-poster-placeholder');

            //highlights titles
            titleEl.appendChild(buildHighlightedTitle(movie.title, query));

            const year = movie.release_date ? movie.release_date.split('-')[0] : 'N/A';
            meta.textContent = `${year}`;
            rating.textContent = movie.vote_average ? `★ ${movie.vote_average.toFixed(1)}` : '';

            //handles posters
            if (movie.poster_path) {
                const img = document.createElement('img');
                img.className = 'result-poster';
                img.src = getImageUrl(movie.poster_path, 'w92');
                img.alt = movie.title;
                imgSlot.replaceWith(img);
            }

            item.dataset.idx = i;
            item.addEventListener('click', () => selectMovie(i, movies));

            frag.appendChild(clone);
        });

        resultList.innerHTML = '';
        resultList.appendChild(frag);
        resultHeader.textContent = `${movies.length} RESULT${movies.length !== 1 ? 'S' : ''}`;
    }

    //provides detail functionality and builds the detail page
    async function loadMovieDetails(movie) {
        detailEmpty.style.display = 'none';
        detailContent.classList.remove('visible');
        void detailContent.offsetWidth;
        detailContent.classList.add('visible');

        //clears content
        document.getElementById('detail-backdrop-wrap').innerHTML = '';
        document.getElementById('detail-poster-wrap').innerHTML   = '';
        document.getElementById('detail-cast').innerHTML          = '';
        document.getElementById('detail-trailer').innerHTML       = '';
        document.getElementById('detail-badges').innerHTML        = '';

        document.getElementById('detail-title').textContent    = movie.title;
        document.getElementById('detail-overview').textContent = movie.overview || 'No overview available.';

        //gives information about the movie and badge logic
        const year = movie.release_date ? movie.release_date.split('-')[0] : 'N/A';
        const yearBadge = document.createElement('span');
        yearBadge.className = 'badge accent';
        yearBadge.textContent = year;
        document.getElementById('detail-badges').appendChild(yearBadge);

        //retains placeholders while retrieving movie details
        const bdWrap = document.getElementById('detail-backdrop-wrap');
        if (movie.backdrop_path) {
            const img = document.createElement('img');
            img.className = 'detail-backdrop';
            img.src = getImageUrl(movie.backdrop_path, 'w1280');
            bdWrap.appendChild(img);
        } else {
            bdWrap.innerHTML = '<div class="detail-backdrop-placeholder"></div>';
        }

        const posterWrap = document.getElementById('detail-poster-wrap');
        if (movie.poster_path) {
            const img = document.createElement('img');
            img.className = 'detail-poster';
            img.src = getImageUrl(movie.poster_path, 'w500');
            posterWrap.appendChild(img);
        } else {
            posterWrap.innerHTML = '<div class="detail-poster-placeholder"></div>';
        }

        const [detailsRes, creditsRes, videosRes] = await Promise.allSettled([
            fetchJSON(`${BASE_URL}/movie/${movie.id}?language=en-US`),
            fetchJSON(`${BASE_URL}/movie/${movie.id}/credits?language=en-US`),
            fetchJSON(`${BASE_URL}/movie/${movie.id}/videos?language=en-US`)
        ]);

        //use DocumentFragment for badges
        if (detailsRes.status === 'fulfilled' && detailsRes.value.genres?.length) {
            const badgeFrag = new DocumentFragment();
            detailsRes.value.genres.forEach(g => {
                const badge = document.createElement('span');
                badge.className = 'badge accent';
                badge.textContent = g.name;
                badgeFrag.appendChild(badge);
            });
            document.getElementById('detail-badges').appendChild(badgeFrag);
        }

        //renders movie cast information
        const castGrid = document.getElementById('detail-cast');

        //use DocumentFragment for cast
        if (creditsRes.status === 'fulfilled') {
            const cast = creditsRes.value.cast.slice(0, 6);

            if (cast.length) {
                const castFrag = new DocumentFragment();
                cast.forEach(actor => {
                    const item = document.createElement('div');
                    item.className = 'cast-item';

                    const avatar = document.createElement('div');
                    avatar.className = 'cast-avatar';

                    if (actor.profile_path) {
                        const img = document.createElement('img');
                        img.src = getImageUrl(actor.profile_path, 'w185');
                        img.alt = actor.name;
                        avatar.appendChild(img);
                    } else {
                        avatar.textContent = actor.name.charAt(0);
                    }

                    const name = document.createElement('div');
                    name.className = 'cast-name';
                    name.textContent = actor.name;

                    const char = document.createElement('div');
                    char.className = 'cast-char';
                    char.textContent = actor.character;

                    item.appendChild(avatar);
                    item.appendChild(name);
                    item.appendChild(char);
                    castFrag.appendChild(item);
                });
                castGrid.appendChild(castFrag);
            } else {
                castGrid.innerHTML = '<p class="trailer-failed">No cast information available.</p>';
            }
        } else {
            castGrid.innerHTML = '<p class="trailer-failed">Failed to load cast.</p>';
        }

        //trailer detail and provides a link for the 'watch trailer' button
        const trailerEl = document.getElementById('detail-trailer');

        if (videosRes.status === 'fulfilled') {
            const trailer = videosRes.value.results.find(v => v.site === 'YouTube' && v.type === 'Trailer');

            if (trailer) {
                const btn = document.createElement('button');
                btn.className = 'trailer-btn';
                btn.textContent = 'Watch Trailer';
                btn.onclick = () => window.open(`https://www.youtube.com/watch?v=${trailer.key}`, '_blank');
                trailerEl.appendChild(btn);
            } else {
                trailerEl.innerHTML = '<p class="trailer-failed">Trailer unavailable.</p>';
            }
        } else {
            trailerEl.innerHTML = '<p class="trailer-failed">Failed to load trailer.</p>';
        }
    }

    //search function
    async function performSearch(query) {

        //cancels previous request if it's still pending
        if (controller) controller.abort();
        controller = new AbortController();

        searchWrap.dataset.loading = 'true';
        statusBar.textContent = 'searching...';

        try {
            //verify cache
            if (cache.has(query)) {
                renderResults(cache.get(query), query);
                statusBar.textContent = `${cache.get(query).length} RESULTS · CACHE HIT`;
                return;
            }

            //API fetch
            const data = await fetchJSON(
                `${BASE_URL}/search/movie?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`,
                controller.signal
            );

            const results = data.results || [];

            //enforce cache size limit
            if (cache.size >= MAX_CACHE_SIZE) {
                const oldestKey = cache.keys().next().value;
                cache.delete(oldestKey);
            }

            // set cache
            cache.set(query, results);
            renderResults(results, query);
            statusBar.textContent = `${results.length} RESULTS · NETWORK`;

        } catch (err) {
            if (err.name === 'AbortError') return;
            console.error('Search failed:', err);
            statusBar.textContent = 'error fetching data';
            resultList.innerHTML = '';
        } finally {
            searchWrap.dataset.loading = 'false';
        }
    }

//abstracted debounced search
    const debouncedSearch = debounce((q) => performSearch(q), 300);

//event listeners
    searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim();

        if (!q) {
            debouncedSearch.cancel(); //cancel any pending searches
            resultList.innerHTML = '';
            resultHeader.textContent = 'RESULTS';
            statusBar.textContent = 'ready';
            detailEmpty.style.display = 'flex';
            detailContent.classList.remove('visible');
            return;
        }

        debouncedSearch(q);
    });

//navigation option
    searchInput.addEventListener('keydown', e => {
        const items = document.querySelectorAll('.result-item');
        if (!items.length) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const next = activeIndex < items.length - 1 ? activeIndex + 1 : 0;
            setActive(next);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const prev = activeIndex > 0 ? activeIndex - 1 : items.length - 1;
            setActive(prev);
        } else if (e.key === 'Enter' && activeIndex >= 0) {
            e.preventDefault();
            const list = cache.get(searchInput.value.trim()) || [];
            if (list.length) selectMovie(activeIndex, list);
        } else if (e.key === 'Escape') {
            searchInput.value = '';
            resultList.innerHTML = '';
            resultHeader.textContent = 'RESULTS';
            statusBar.textContent = 'ready';
            detailEmpty.style.display = 'flex';
            detailContent.classList.remove('visible');
            activeIndex = -1; //reset activeIndex on escape
        }
    });

})();