let lastURL = location.href;
let captured = false;

const BRAINOS_BROWSER_EVENT_URL = "http://127.0.0.1:3456/api/browser/events";

function extractPageData() {
    return {
        title: document.title,
        url: location.href,
        headings: [...document.querySelectorAll("h1,h2,h3")].map(e => e.innerText),
        code: [...document.querySelectorAll("pre code")].map(e => e.innerText),
        text: (document.body?.innerText ?? "").slice(0, 50000)
    };
}

async function sendPageData() {

    if (captured) return;

    captured = true;

    const pageData = extractPageData();

    try {

        const response = await fetch(BRAINOS_BROWSER_EVENT_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(pageData)
        });

        if (!response.ok) {
            captured = false;
            console.log("BrainOS browser event rejected:", response.status);
        }

    } catch (error) {
        captured = false;
        console.log("Send error:", error.message);
    }
}

function startBrainOSCapture() {

    window.addEventListener("load", () => {
        setTimeout(sendPageData, 2000);
    });

    setInterval(() => {

        if (location.href !== lastURL) {

            lastURL = location.href;
            captured = false;

            setTimeout(sendPageData, 1500);

        }

    }, 2000);

    let mutationTimer = null;

    const observer = new MutationObserver(() => {

        if (mutationTimer) return;

        mutationTimer = setTimeout(() => {
            mutationTimer = null;

            if (!captured) sendPageData();

        }, 2000);

    });

    if (document.body) {
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
}

startBrainOSCapture();
