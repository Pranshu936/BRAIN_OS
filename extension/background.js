chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

    if (msg.type === "GET_TOKEN") {

        fetch("http://localhost:3456/api/pair")
            .then(res => res.json())
            .then(data => {
                sendResponse({ token: data.token });
            });

        return true;
    }

});