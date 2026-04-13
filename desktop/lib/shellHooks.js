import path from "path";
import os from "os";
import fs from "fs";

export const MARKER = "BrainOS command capture";

/**
 * On Windows, Documents can be redirected by OneDrive/Group Policy.
 * We read it from the registry via PowerShell to get the real path.
 * Falls back to the conventional location if the shell call fails.
 */
async function getWindowsDocumentsPath() {
    try {
        const { execSync } = await import("child_process");
        const result = execSync(
            `powershell -NoProfile -Command "[Environment]::GetFolderPath('MyDocuments')"`,
            { encoding: "utf8", timeout: 5000 }
        ).trim();
        if (result && fs.existsSync(path.dirname(result))) return result;
    } catch {
        // fall through
    }
    return path.join(os.homedir(), "Documents");
}

export const ShellHooks = {
    bash: {
        getProfiles: () => [
            path.join(os.homedir(), ".bashrc"),
            path.join(os.homedir(), ".bash_profile")
        ],
        snippet: (logPath) => `
# ${MARKER} — do not remove
__brainos_capture() {
    local __exit=$?
    local __cmd
    __cmd=$(HISTTIMEFORMAT='' builtin history 1 2>/dev/null | sed -E 's/^[[:space:]]*[0-9]+[[:space:]]*//')
    local __ts
    __ts=$(date +%s%3N 2>/dev/null || echo 0)
    printf '%s|%s|%s|%s\\n' "$__ts" "$__exit" "$PWD" "$__cmd" >> "${logPath}" 2>/dev/null
}
# Prepend so we run before any existing PROMPT_COMMAND entries
if [[ "$PROMPT_COMMAND" != *"__brainos_capture"* ]]; then
    PROMPT_COMMAND="__brainos_capture\${PROMPT_COMMAND:+;$PROMPT_COMMAND}"
fi
`
    },
    zsh: {
        getProfiles: () => [
            path.join(process.env.ZDOTDIR || os.homedir(), ".zshrc")
        ],
        snippet: (logPath) => `
# ${MARKER} — do not remove
__brainos_capture() {
    local __exit=$?
    local __cmd
    __cmd=$(fc -ln -1 2>/dev/null | sed -E 's/^[[:space:]]+//')
    local __ts
    __ts=$(date +%s%3N 2>/dev/null || echo 0)
    printf '%s|%s|%s|%s\\n' "$__ts" "$__exit" "$PWD" "$__cmd" >> "${logPath}" 2>/dev/null
}
autoload -Uz add-zsh-hook 2>/dev/null
add-zsh-hook precmd __brainos_capture
`
    },
    fish: {
        getProfiles: () => [
            path.join(os.homedir(), ".config", "fish", "functions", "__brainos_capture.fish")
        ],
        snippet: (logPath) => `
# ${MARKER} — do not remove
function __brainos_capture --on-event fish_postexec
    set __ts (date +%s%3N 2>/dev/null; or echo 0)
    set __exit $status
    printf '%s|%s|%s|%s\\n' "$__ts" "$__exit" "$PWD" "$argv[1]" >> "${logPath}" 2>/dev/null
end
`
    },
    powershell: {
        getProfiles: async () => {
            const docsDir = await getWindowsDocumentsPath();
            return [
                path.join(docsDir, "PowerShell", "Microsoft.PowerShell_profile.ps1"),        // PS 7+
                path.join(docsDir, "WindowsPowerShell", "Microsoft.PowerShell_profile.ps1"), // PS 5
            ];
        },
        snippet: (logPath) => `
# ${MARKER} — do not remove
function __BrainOS-Capture {
    $__ts  = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $__exit = if ($global:LASTEXITCODE -ne $null) { $global:LASTEXITCODE } else { 0 }
    $__cwd  = (Get-Location).ProviderPath
    $__last = Get-History -Count 1 -ErrorAction SilentlyContinue
    if ($__last) {
        $__cmd = $__last.CommandLine -replace '[|]', '\\|'
        "$__ts|$__exit|$__cwd|$__cmd" | Add-Content -Path "${logPath}" -Encoding UTF8 -ErrorAction SilentlyContinue
    }
}

$__BrainOS_existingPrompt = $null
if (Test-Path Function:\\prompt) {
    $__BrainOS_existingPrompt = (Get-Item Function:\\prompt).ScriptBlock
}
function prompt {
    __BrainOS-Capture
    if ($script:__BrainOS_existingPrompt) {
        & $script:__BrainOS_existingPrompt
    } else {
        "PS $($executionContext.SessionState.Path.CurrentLocation)$('>' * ($nestedPromptLevel + 1)) "
    }
}
`
    }
};
