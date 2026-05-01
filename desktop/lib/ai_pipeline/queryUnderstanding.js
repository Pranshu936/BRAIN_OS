const STOPWORDS = new Set([
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "did", "do",
    "does", "for", "from", "give", "had", "has", "have", "how", "i", "in",
    "is", "it", "me", "my", "of", "on", "or", "please", "show", "that",
    "the", "this", "to", "was", "were", "what", "when", "where", "which",
    "who", "with", "work", "worked", "working", "you",
]);

const TIME_WORDS = new Set([
    "today", "yesterday", "tomorrow", "tonight", "morning", "afternoon",
    "evening", "week", "month", "year", "monday", "tuesday", "wednesday",
    "thursday", "friday", "saturday", "sunday", "last", "this", "ago",
]);

const DAY_INDEX = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
};

const TIME_PATTERNS = [
    /\b(today|yesterday|tomorrow|tonight)\b/i,
    /\b(my|the|past)\s+week\b/i,
    /\b(this|last|next)\s+(week|month|year)\b/i,
    /\b(last|this|next)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    /\b\d{1,2}(:\d{2})?\s*(am|pm)\b/i,
    /\b(at|around|before|after|since|until|between)\s+\d{1,2}/i,
    /\b\d+\s+(minute|minutes|hour|hours|day|days|week|weeks|month|months)\s+ago\b/i,
];

export function understandQuery(query, knownEntities = {}) {
    const normalized = String(query || "").trim();
    const lower = normalized.toLowerCase();
    const timeRange = extractTimeRange(normalized);
    const filenameMatches = extractFilenamePatterns(normalized);
    const entities = extractEntities(normalized, knownEntities);
    const keywords = extractKeywords(normalized);
    const intent = classifyIntent(lower, {
        hasTime: Boolean(timeRange),
        hasFileSignal: filenameMatches.length > 0 || entities.files.length > 0,
    });

    return {
        original: normalized,
        lower,
        timeRange,
        filenameMatches,
        entities,
        intent,
        keywords,
    };
}

export function extractTimeRange(query, now = new Date()) {
    if (!TIME_PATTERNS.some((pattern) => pattern.test(query))) return null;

    const lower = query.toLowerCase();
    const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const endOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const today = startOfDay(now);

    if (/\byesterday\b/.test(lower)) {
        const from = new Date(today);
        from.setDate(from.getDate() - 1);
        return { from_ms: from.getTime(), to_ms: today.getTime() - 1, label: "yesterday" };
    }

    if (/\btoday\b/.test(lower)) {
        return { from_ms: today.getTime(), to_ms: now.getTime(), label: "today" };
    }

    if (/\b(this|my|the|past) week\b/.test(lower)) {
        const from = new Date(today);
        const diff = (from.getDay() + 6) % 7;
        from.setDate(from.getDate() - diff);
        return { from_ms: from.getTime(), to_ms: now.getTime(), label: "this week" };
    }

    if (/\blast week\b/.test(lower)) {
        const thisMonday = new Date(today);
        thisMonday.setDate(thisMonday.getDate() - ((thisMonday.getDay() + 6) % 7));
        const from = new Date(thisMonday);
        from.setDate(from.getDate() - 7);
        return { from_ms: from.getTime(), to_ms: thisMonday.getTime() - 1, label: "last week" };
    }

    const lastDay = lower.match(/\blast\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
    if (lastDay) {
        const from = startOfDay(previousDay(now, DAY_INDEX[lastDay[1]]));
        const to = endOfDay(from);
        return { from_ms: from.getTime(), to_ms: to.getTime() - 1, label: lastDay[0] };
    }

    const exactTime = lower.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
    if (exactTime) {
        let hour = Number(exactTime[1]);
        const minute = Number(exactTime[2] || 0);
        if (exactTime[3] === "pm" && hour < 12) hour += 12;
        if (exactTime[3] === "am" && hour === 12) hour = 0;
        const from = new Date(today);
        from.setHours(hour, minute, 0, 0);
        return { from_ms: from.getTime(), to_ms: from.getTime() + 60 * 60 * 1000, label: exactTime[0] };
    }

    return { from_ms: null, to_ms: null, label: "time-based query" };
}

function previousDay(now, targetDay) {
    const date = new Date(now);
    const diff = (date.getDay() - targetDay + 7) || 7;
    date.setDate(date.getDate() - diff);
    return date;
}

function extractFilenamePatterns(query) {
    const matches = new Set();
    const filePattern = /\b[\w .-]+\.[a-z0-9]{1,10}\b/gi;
    for (const match of query.matchAll(filePattern)) {
        matches.add(match[0].trim());
    }

    if (/[\\/]/.test(query)) {
        for (const token of query.split(/\s+/)) {
            if (/[\\/]/.test(token)) matches.add(token.replace(/[",]/g, ""));
        }
    }

    return [...matches];
}

function extractEntities(query, knownEntities) {
    const lower = query.toLowerCase();
    const dirs = [];
    const files = [];
    const extensions = [];

    for (const dir of knownEntities.topDirs || []) {
        if (dir && lower.includes(dir.toLowerCase())) dirs.push(dir);
    }

    for (const file of knownEntities.fileNames || []) {
        if (file && lower.includes(file.toLowerCase())) files.push(file);
    }

    for (const ext of query.matchAll(/\.[a-z0-9]{1,10}\b/gi)) {
        extensions.push(ext[0].toLowerCase());
    }

    return { dirs, files, extensions };
}

function classifyIntent(lower, signals) {
    const intents = [];

    if (signals.hasTime) intents.push("recall_activity");
    if (signals.hasFileSignal || /\b(where is|find|locate)\b/.test(lower)) intents.push("find_file");
    if (/\b(what was i doing|what did i work on|show me|worked on)\b/.test(lower)) {
        intents.push("recall_activity");
    }

    if (intents.length === 0) intents.push("topic_search");
    if (!intents.includes("topic_search") && !signals.hasFileSignal && !signals.hasTime) {
        intents.push("topic_search");
    }

    return {
        primary: intents[0],
        secondary: [...new Set(intents.slice(1))],
        all: [...new Set(intents)],
    };
}

export function extractKeywords(query) {
    return [...new Set(
        query
            .toLowerCase()
            .replace(/[^\w.+#-]+/g, " ")
            .split(/\s+/)
            .map((token) => token.trim())
            .filter((token) => token.length > 1)
            .filter((token) => !STOPWORDS.has(token))
            .filter((token) => !TIME_WORDS.has(token))
    )].slice(0, 12);
}
