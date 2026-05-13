export function detectSessionTypeCounts(session = []) {
    const counts = {
        coding: 0,
        browsing: 0,
        writing: 0,
    };

    for (const item of session) {
        if (item?.command) {
            counts.coding += 1;
        } else if (item?.type === "BROWSER_CONTEXT") {
            counts.browsing += 1;
        } else if (["CREATED", "MODIFIED", "DELETED"].includes(item?.type)) {
            counts.writing += 1;
        }
    }

    return counts;
}

export function decideSessionType(counts) {
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
    if (total === 0) return "browsing";

    const [mainType, mainCount] = Object.entries(counts).reduce((best, current) => (
        current[1] > best[1] ? current : best
    ));

    return mainCount / total >= 0.6 ? mainType : "mixed";
}
