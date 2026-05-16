export function generateAliases(name) {
    const lower = name.toLowerCase();

    const aliases = [lower];

    // acronym
    aliases.push(
        lower
            .split(/\s+/)
            .map((w) => w[0])
            .join("")
    );

    // vscode special handling
    if (lower.includes("visual studio code")) {
        aliases.push("vscode");
        aliases.push("vs code");
        aliases.push("code");
    }

    return aliases;
}