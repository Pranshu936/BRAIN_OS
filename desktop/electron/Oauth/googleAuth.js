import { shell } from "electron";
import http from "http";
import url from "url";

export function startGoogleAuth() {

    // todo make the google port working 
    const PORT = 4850;
    const redirectUri = `http://localhost:${PORT}/callback`;

    const authUrl =
        "https://accounts.google.com/o/oauth2/v2/auth" +
        `?client_id=${process.env.GOOGLE_CLIENT_ID}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        "&response_type=code" +
        "&scope=openid%20email%20profile";

    const server = http.createServer((req, res) => {

        const query = url.parse(req.url, true).query;

        if (query.code) {
            const code = query.code;

            console.log("Google Auth Code:", code);

            res.end("Authentication successful. You can close this tab.");

            server.close();

            resolve(code);
        } else {
            res.end("Invalid Authentication Request");
            server.close();
            reject(new Error("Invalid Authentication Request"));
        }

    });

    server.listen(PORT, () => {
        shell.openExternal(authUrl);
    });
}