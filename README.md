# 🛡️ CRUZE VPN - Production Client

**CRUZE VPN** is a commercial-grade, high-performance desktop VPN client built with **Electron** and **WireGuard**. It combines a state-of-the-art UI with deep system integration to provide a seamless, secure connection experience.

![Cruze VPN Banner](assets/icon.png)

## 💎 Key Features

- **Elite UI/UX**: A stunning Charcoal & Emerald design featuring glassmorphism, smooth animations, and a real-time connection status ring.
- **Manual Config Management**: Import your own `.conf` files via a native Windows dialog. No pre-bundled configs required—you are in total control.
- **Real-Time Geolocation**: Automatically detects city, country, and flags for any imported server using the FreeIPAPI.
- **Zero-Setup VPN Engine**: Includes a built-in, silent WireGuard installer. The app ensures the engine is ready before connecting.
- **Production Guard**: Single-instance lock prevents multiple copies from running, and a "Deep Memory Flush" ensures the app stays light on your RAM.
- **Branded Experience**: Suppresses native OS notifications in favor of custom-branded CRUZE VPN alerts.

## 🚀 Quick Start

### For Users
1. Download the [Latest Release](https://github.com/abhiyanpa/CRUZE-VPN/releases/latest) (**release.zip**).
2. Unzip the folder to your preferred location.
3. Run **CRUZE VPN.exe** as Administrator.
4. Click the **"+"** icon in the Server tab to add your WireGuard configuration.
5. Hit the **Power** button to connect.

### For Developers
1. Clone the repository:
   ```bash
   git clone https://github.com/abhiyanpa/CRUZE-VPN.git
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run in development mode:
   ```bash
   npm start
   ```
4. Build the production installer:
   ```bash
   ./Generate_Setup.bat
   ```

## 🛠️ Technology Stack
- **Framework**: Electron
- **VPN Engine**: WireGuard (NT-based)
- **Styling**: Vanilla CSS (Custom Design System)
- **Geolocation**: FreeIPAPI
- **Distribution**: Electron-Builder / NSIS

## 🔒 Security
CRUZE VPN requires **Administrative Privileges** to manage network interfaces and create secure tunnels. All IPC channels are strictly isolated for security.

## 📄 License
MIT License
