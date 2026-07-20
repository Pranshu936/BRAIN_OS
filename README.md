# 🧠 BrainOS

> An AI-powered knowledge retrieval and memory management system that monitors your work activity and enables semantic search across your entire digital history.

<p align="center">
  <img src="https://via.placeholder.com/800x400.png?text=BrainOS+Banner" alt="BrainOS Banner">
</p>

## 📖 Overview

**BrainOS** is an intelligent, AI-powered knowledge retrieval and memory management system. It silently monitors your digital work activity and indexes it locally, empowering you to perform lightning-fast semantic searches across your entire digital history. By leveraging AI to understand context, BrainOS ensures you never lose a thought, a link, or a piece of text again.

### ✨ Key Features

- 🤖 **AI-Powered Knowledge Retrieval:** Uses artificial intelligence to understand context, ensuring you retrieve exactly what you need, not just keyword matches.
- 🧠 **Memory Management System:** Automatically organizes and stores your digital footprints securely.
- 🔒 **Privacy-First & Local:** Your data stays on your machine. All indexing and search operations are performed locally.
- 🔍 **Semantic Search:** Find what you're looking for by meaning utilizing advanced vector search (`sqlite-vec`).
- 🧩 **Multi-Component Architecture:** A robust backend, a beautiful Electron-based desktop app, a background daemon, and a handy browser extension.
- ⚡ **High Performance:** Built with Next.js, Electron, and a Python backend for maximum efficiency.

## 🏗️ Architecture

BrainOS is composed of four main interconnected modules:

| Module | Description | Tech Stack |
| :--- | :--- | :--- |
| **Desktop App** (`/desktop`) | The main user interface for searching and managing your digital memory. | Electron, Next.js, React, TailwindCSS, `better-sqlite3` |
| **Backend** (`/backend`) | Python-based local server that handles advanced semantic processing. | Python, Alembic |
| **Daemon** (`/daemon`) | Background service that continuously monitors system activity. | Node.js |
| **Extension** (`/extension`) | Browser extension (Manifest V3) that captures web activity. | HTML/JS/CSS |

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed on your system:
- [Node.js](https://nodejs.org/) (v18+)
- [Python](https://www.python.org/) (3.10+)
- [npm](https://www.npmjs.com/) or [Bun](https://bun.sh/)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/brain-os.git
   cd brain-os
   ```

2. **Setup Backend:**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows use `venv\Scripts\activate`
   pip install -r requirements.txt
   alembic upgrade head
   ```

3. **Setup Desktop App:**
   ```bash
   cd ../desktop
   npm install
   ```

4. **Setup Daemon:**
   ```bash
   cd ../daemon
   npm install
   ```

### Running Locally

To run the full suite locally, you'll need to start the components. The desktop app can be launched via:

```bash
cd desktop
npm run start
```
*(This uses concurrently to launch Next.js and Electron)*

## 🖼️ Screenshots

<div align="center">
  <img src="https://via.placeholder.com/400x250.png?text=Search+Interface" alt="Search Interface" width="45%">
  <img src="https://via.placeholder.com/400x250.png?text=Settings+Panel" alt="Settings Panel" width="45%">
</div>

## 🛠️ Development

For building the desktop app into a distributable format:
```bash
cd desktop
npm run dist
```
This builds the Next.js app and packages it into an executable using `electron-builder`.

## 🤝 Contributing

Contributions are what make the open-source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

## 📧 Contact

**Orbit Studio** - orbitstudio@gmail.com

Project Link: [https://github.com/your-username/brain-os](https://github.com/your-username/brain-os)
