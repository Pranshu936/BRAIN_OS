export function checkDocType(filePath: File) {
    return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e: ProgressEvent<FileReader>) => {
            const arr = (new Uint8Array(e.target?.result as ArrayBuffer)).subarray(0, 4);
            let header = "";
            for (let i = 0; i < arr.length; i++) {
                header += arr[i].toString(16);
            }

            switch (header) {
                case "89504e47": // PNG
                case "47494638": // GIF
                case "ffd8ffe0": // JPEG
                case "ffd8ffe1": // JPEG
                case "ffd8ffe2": // JPEG
                case "ffd8ffe3": // JPEG
                case "ffd8ffe8": // JPEG
                    resolve("image");
                    break;
                // Text files are harder to detect with magic numbers as they lack a specific, universal binary signature.
                default:
                    // Fallback to the potentially spoofable file.type for text files
                    if (filePath.type.startsWith('text/')) {
                        resolve("text");
                    } else {
                        resolve("unknown");
                    }
                    break;
            }
        }

        reader.onerror = reject;

        // Read only the first few bytes (e.g., 4 bytes)
        reader.readAsArrayBuffer(filePath.slice(0, 4));
    })
}