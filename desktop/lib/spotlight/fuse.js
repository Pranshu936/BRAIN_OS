import Fuse from "fuse.js";

let fuse = null;

export function initializeSearch(apps) {
    fuse = new Fuse(apps, {
        keys: [
            {
                name: "name",
                weight: 0.7,
            },
            {
                name: "aliases",
                weight: 0.3,
            },
        ],

        threshold: 0.25,

        includeScore: true,

        shouldSort: true,

        ignoreLocation: true,

        findAllMatches: true,

        minMatchCharLength: 1,
    });
}

export function searchApps(query) {
    if (!query.trim()) return [];

    return fuse
        .search(query)
        .sort((a, b) => a.score - b.score)
        .slice(0, 6)
        .map((r) => r.item);
}