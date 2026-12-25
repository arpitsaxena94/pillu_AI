# Run Pillu AI locally with MySQL 8 (Windows)

This mode runs the complete Pillu web app and Spring Boot API on your Windows PC, with MySQL on that same PC. Render and Neon are not used by this local run.

## Requirements
- Java 17
- Maven
- Node.js / npm
- MySQL 8 running on port 3306

## Start
1. Download/clone the `local-mysql` branch.
2. Open PowerShell in the repository folder.
3. Run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\run-local.ps1
   ```
4. Enter your MySQL username (default: `root`) and password when prompted. The password is not written into the repository.
5. Optionally enter your Gemini API key. Without it, local database features can still start, but AI chat will not be available.
6. Open `http://localhost:8080`.

The local profile connects to `jdbc:mysql://localhost:3306/pillu_ai` and asks MySQL to create the `pillu_ai` database if it does not exist. Hibernate creates/updates the app tables on first startup.

## Android on the same Wi-Fi
- Keep the PC running and connected to the same Wi-Fi as the phone.
- Find the PC's current IPv4 address with `ipconfig`.
- Open `http://PC_LAN_IP:8080` on the phone (for example, if the PC still uses `192.168.1.58`, open `http://192.168.1.58:8080`).
- If Windows Firewall asks, allow Java/Maven on your private network, or add an inbound TCP rule for port 8080.
- This LAN HTTP setup is for local testing/use; browser PWA installation and background push may require HTTPS and are not guaranteed on a plain LAN address.

## Data and safety
- This creates a fresh local MySQL database. It does **not** copy old Neon records automatically.
- The old Neon project is not deleted or modified by this branch.
- Do not expose MySQL port 3306 to the public internet. Only the app on the PC should connect to it.
- Local data is stored in the MySQL data directory managed by your Windows MySQL installation. Back it up separately.
- The app uses Hibernate `ddl-auto=update`; it does not drop existing tables.

## Stop
Press `Ctrl+C` in the PowerShell window running Maven. MySQL can remain running.
