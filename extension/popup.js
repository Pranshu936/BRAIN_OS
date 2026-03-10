document.addEventListener("DOMContentLoaded", async () => {
    const status = document.getElementById("status");
    const uplink = document.getElementById("uplink-status");
    const progress = document.getElementById("progress");

    // Initial state
    status.innerText = "CONNECTING_TO_DESKTOP...";

    try {
        const res = await fetch("http://localhost:3456/api/pair");
        const data = await res.json();
        const token = data.token;

        if (token) {
            // Success Logic
            status.innerText = "LINK_ESTABLISHED";
            status.style.color = "var(--green)";

            uplink.innerText = "SYNCHRONIZED";
            uplink.style.color = "var(--green)";

            progress.style.animation = "none";
            progress.style.width = "100%";
            progress.style.background = "var(--green)";

            chrome.storage.local.set({ brainosToken: token });

            setTimeout(() => {
                window.close();
            }, 3600000);
        } else {
            handleError("AUTH_REJECTED");
        }

    } catch (err) {
        handleError("DESKTOP_OFFLINE");
    }

    function handleError(msg) {
        status.innerText = msg;
        status.style.color = "var(--red)";

        uplink.innerText = "ERROR";
        uplink.style.color = "var(--red)";

        progress.style.animation = "none";
        progress.style.width = "0%";
    }
});