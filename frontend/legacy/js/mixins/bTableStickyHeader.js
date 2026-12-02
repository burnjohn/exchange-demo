export default {
    data() {
        return {
            stickyTables: [],
            rafId: null,
            onScrollHandler: null,
        }
    },

    mounted() {
        this.initStickyHeaders();

        this.onScrollHandler = this.onScroll.bind(this);

        window.addEventListener('scroll', this.onScrollHandler);

        window.addEventListener('resize', this.onScrollHandler);

        this.onScroll();
    },

    updated() {
        this.$nextTick(() => {
            this.initStickyHeaders();
            this.onScroll();
        });
    },

    beforeDestroy() {
        window.removeEventListener('scroll', this.onScrollHandler);
        window.removeEventListener('resize', this.onScrollHandler);

        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
        }

        this.cleanupStickyHeaders();
    },

    methods: {
        cleanupStickyHeaders() {
            this.stickyTables.forEach(item => {
                item.rows.forEach(row => {
                    row.style.transform = '';
                    row.style.willChange = '';
                });
            });

            this.stickyTables = [];
        },

        initStickyHeaders() {
            const tables = this.$el.querySelectorAll('.b-table');

            if (!tables.length) {
                return;
            }

            const nextTables = [];

            tables.forEach(table => {

                const thead = table.tHead;

                if (!thead) {
                    return;
                }

                /*
                 * ВСЕ header rows:
                 * - обычный header
                 * - thead-top
                 * - grouped headers
                 * - filter rows inside thead
                 */
                const headerRows = [
                    ...thead.children
                ].filter(row => {
                    return row.tagName === 'TR';
                });

                /*
                 * legacy b-table-top-row inside tbody
                 */
                const topRow = [...(table.tBodies[0]?.children ?? [])].find(row => {
                    return row.classList.contains('b-table-top-row');
                });

                if (topRow) {
                    headerRows.push(topRow);
                }

                headerRows.forEach((row, index) => {

                    Object.assign(row.style, {
                        position: 'relative',
                        // zIndex: String(100 - index),
                        zIndex: '5',
                        willChange: 'transform',
                        background: '#fff',
                    });
                });

                nextTables.push({
                    table,
                    rows: headerRows,
                });
            });

            this.stickyTables = nextTables;
        },

        onScroll() {
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
            }

            this.rafId = requestAnimationFrame(() => {
                this.updateStickyHeaders();
            });
        },

        updateStickyHeaders() {

            this.stickyTables.forEach(item => {

                if (!item.table || !item.rows?.length) {
                    return;
                }

                const rect = item.table.getBoundingClientRect();

                /*
                 * table ушла выше viewport
                 */
                const offset = rect.top < 0 ? Math.abs(rect.top) : 0;

                item.rows.forEach(row => {
                    row.style.transform = `translateY(${offset}px)`;
                });
            });
        },
    }
}

