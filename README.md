 <div align="center">

# 💬 Syncore

<a href="https://syncore-frontend-alpha.vercel.app" target="_blank">
  🚀 Live Demo
</a>

### Real-Time Chat & Communication Platform

A modern full-stack messaging application built to bring people together through real-time conversations, group communication, file sharing, and audio/video calling.

**Connect. Communicate. Collaborate. — All in one place.**

[![Java](https://img.shields.io/badge/Java-21-orange?logo=openjdk)](https://www.oracle.com/java/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.2-brightgreen?logo=springboot)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev/)
[![MySQL](https://img.shields.io/badge/MySQL-Database-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![WebSocket](https://img.shields.io/badge/WebSocket-Real--Time%20Communication-purple)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
[![WebRTC](https://img.shields.io/badge/WebRTC-Audio%20%26%20Video-orange)](https://webrtc.org/)

</div>

---

## 📌 Overview

**Syncore** is a full-stack real-time communication platform designed to provide a smooth and interactive messaging experience.

The application allows users to create accounts, connect with other users, exchange messages, create group conversations, share files and media, and communicate through voice and video calls.

It combines a responsive React frontend with a Java Spring Boot backend, using WebSocket-based communication for real-time messaging and WebRTC for peer-to-peer calling functionality.

Syncore was developed as a full-stack portfolio project to demonstrate practical implementation of frontend development, backend engineering, authentication, database integration, and real-time communication technologies.

---

## ✨ Key Features

### 🔐 Authentication & Account Management
- User registration and sign-in.
- JWT-based authentication.
- Password-protected user accounts.
- Profile information management.
- Profile picture upload and removal.

### 💬 Real-Time Messaging
- One-to-one conversations.
- Real-time message delivery.
- Message editing and deletion.
- Reply to messages.
- Forward messages.
- Copy message content.
- Message reactions.
- Pin messages.
- Star messages.
- Message read receipts.
- Online presence indicators.

### 👥 Group Conversations
- Create group conversations.
- Add and manage group members.
- Group information and description management.
- Change and remove group profile pictures.
- Group invitation links.
- Group member and role management.
- Group messaging and read receipts.

### 📎 Media & File Sharing
- Share images and files.
- Send audio messages.
- Share PDF documents.
- Display link previews.
- Browse shared media, files, voice messages, and links.
- View and download shared documents.

### 📞 Voice & Video Communication
- Voice calling.
- Video calling.
- Microphone controls.
- Speaker controls.
- Camera controls.
- Screen sharing.
- Switch camera functionality.
- Call status indicators.

### ⚙️ Settings & Personalization
- Account settings.
- Profile editing.
- Light and dark themes.
- Privacy preferences.
- Online status visibility.
- Last-seen visibility.
- Read receipt preferences.
- Chat settings.

### 🔎 Conversation Management
- Search conversations.
- Search messages.
- Conversation details.
- Starred messages.
- Export chat.
- Clear conversation.

---

## 🖥️ Application Screenshots

The following screenshots showcase the actual Syncore application interface and its major features.

### 🏠 Authentication & Welcome

<table>
<tr>
<th width="50%">Welcome Page</th>
<th width="50%">Sign In</th>
</tr>
<tr>
<td align="center"><img src="Screenshots/welcome-page.png" width="480" alt="Syncore Welcome Page"></td>
<td align="center"><img src="Screenshots/sign-in.png" width="480" alt="Syncore Sign In"></td>
</tr>
<tr>
<th>Create Account</th>
<th>Application Overview</th>
</tr>
<tr>
<td align="center"><img src="Screenshots/account-creation.png" width="480" alt="Syncore Account Creation"></td>
<td align="center"><img src="Screenshots/features.png" width="480" alt="Syncore Application Features"></td>
</tr>
</table>

### 💬 One-to-One Messaging

<table>
<tr>
<th width="50%">Direct Conversation – Alex</th>
<th width="50%">Direct Conversation – Sunil</th>
</tr>
<tr>
<td align="center"><img src="Screenshots/alex-chat.png" width="480" alt="Syncore Direct Chat with Alex"></td>
<td align="center"><img src="Screenshots/sunil-chat.png" width="480" alt="Syncore Direct Chat"></td>
</tr>
</table>

### 👥 Group Conversations & Management

<table>
<tr>
<th width="50%">Group Conversation</th>
<th width="50%">Create New Group</th>
</tr>
<tr>
<td align="center"><img src="Screenshots/group-chat.png" width="480" alt="Syncore Group Conversation"></td>
<td align="center"><img src="Screenshots/new-group-creation.png" width="480" alt="Syncore Create New Group"></td>
</tr>
<tr>
<th>Group Options</th>
<th>Edit Group Details</th>
</tr>
<tr>
<td align="center"><img src="Screenshots/group-options.png" width="480" alt="Syncore Group Options"></td>
<td align="center"><img src="Screenshots/group-edit.png" width="480" alt="Syncore Edit Group Details"></td>
</tr>
</table>

### 📎 Media & File Sharing

<table>
<tr>
<th width="50%">Conversation with Link Preview</th>
<th width="50%">Shared Media and Documents</th>
</tr>
<tr>
<td align="center"><img src="Screenshots/media-conversation.png" width="480" alt="Syncore Link Preview"></td>
<td align="center"><img src="Screenshots/group-chat.png" width="480" alt="Syncore File Sharing"></td>
</tr>
</table>

### 📞 Voice & Video Calling

<table>
<tr>
<th width="50%">Voice Call Interface</th>
<th width="50%">Video Call Interface</th>
</tr>
<tr>
<td align="center"><img src="Screenshots/call.png" width="480" alt="Syncore Voice Call"></td>
<td align="center"><img src="Screenshots/video-call.png" width="480" alt="Syncore Video Call"></td>
</tr>
</table>

### 👤 Profile & Settings

<table>
<tr>
<th width="50%">Profile Editing</th>
<th width="50%">Account Settings</th>
</tr>
<tr>
<td align="center"><img src="Screenshots/edit-profile.png" width="480" alt="Syncore Edit Profile"></td>
<td align="center"><img src="Screenshots/setting.png" width="480" alt="Syncore Account Settings"></td>
</tr>
<tr>
<th colspan="2">Privacy Settings</th>
</tr>
<tr>
<td colspan="2" align="center">
<img src="Screenshots/privacy.png" width="480" alt="Syncore Privacy Settings">
</td>
</tr>
</table>

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, JavaScript, HTML5, CSS3 |
| Frontend Tooling | Vite |
| Backend | Java 21, Spring Boot |
| Security | Spring Security, JWT |
| ORM & Persistence | Spring Data JPA, Hibernate |
| Database | MySQL |
| Real-Time Messaging | WebSocket, STOMP |
| Audio & Video | WebRTC |
| HTTP Communication | REST APIs |
| Build Tool | Maven |
| API Integration | Axios |
| Version Control | Git, GitHub |

---

## 🏗️ Application Architecture

Syncore follows a frontend-backend architecture in which the React application communicates with the Spring Boot backend through REST APIs and real-time communication channels.

```text
                  SYNC ORE APPLICATION
                           |
             +-------------+-------------+
             |                           |
       REACT FRONTEND              SPRING BOOT BACKEND
             |                           |
       +-----+------+          +---------+----------+
       |            |          |                    |
    REST API    WebSocket   REST Controllers    WebSocket
       |            |          |                    |
       |            |          +---------+----------+
       |            |                    |
       |            |             Service Layer
       |            |                    |
       |            |           Repository Layer
       |            |                    |
       |            |                MySQL
       |            |
       +------------+
             |
       WebRTC Calling
       Voice / Video
```

**Communication flow:**

- **REST APIs:** Used for application operations and backend data exchange.
- **WebSocket with STOMP:** Used for real-time messaging and communication events.
- **JWT authentication:** Used to authenticate protected application requests.
- **Spring Data JPA and Hibernate:** Used for database persistence.
- **WebRTC:** Used for audio and video communication between participants.

---


---

## ☁️ Deployment Architecture

Syncore is deployed using cloud hosting platforms, with the frontend, backend, and database hosted separately.

```text
                 USERS / WEB BROWSERS
                         |
                         |
                 Vercel (Frontend)
                  React + Vite
                         |
              HTTPS REST API / WSS
                         |
                         |
                Render (Backend)
             Java 21 + Spring Boot
                         |
                +--------+--------+
                |                 |
           REST APIs          WebSocket
                |                 |
                +--------+--------+
                         |
                         |
                  MySQL Database
                    Filess.io
```

### Deployment Platforms

| Component | Platform | Technology |
|---|---|---|
| Frontend | Vercel | React 19, Vite |
| Backend | Render | Java 21, Spring Boot |
| Database | Filess.io | MySQL 8.4 |
| Real-Time Communication | Render | WebSocket, STOMP |
| Audio & Video Calling | Browser-to-browser | WebRTC |

### Live Deployment Links

- **Frontend:** [Open Syncore](https://syncore-frontend-alpha.vercel.app/)
- **Backend:** [Render Backend](https://syncore-sile.onrender.com/)

**Note:** The backend uses environment variables for database credentials, JWT configuration, and frontend origin settings. Sensitive credentials are not stored in the GitHub repository.


## 📂 Project Structure

The repository contains separate frontend and backend applications.

```text
Syncore/
│
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/
│   │   │   │   └── com/
│   │   │   │       └── connectnow/
│   │   │   └── resources/
│   │   │       └── application.properties
│   │   └── test/
│   ├── mvnw
│   ├── mvnw.cmd
│   └── pom.xml
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   ├── package.json
│   └── vite.config.js
│
├── docs/
│   └── screenshots/
│
├── .gitignore
└── README.md
```

*Note: The structure above highlights the main project directories. Individual source files and folders may vary as the application evolves.*

---

## ⚙️ Getting Started

Follow these instructions to run Syncore locally.

### 1. Prerequisites

Make sure the following software is installed:

- Java Development Kit (JDK) 21.
- Node.js and npm.
- MySQL Server.
- Git.
- A code editor such as Visual Studio Code or Spring Tool Suite.

### 2. Clone the Repository

```bash
git clone https://github.com/Sunilgowda2003/Syncore.git
```

Navigate to the project directory:

```bash
cd Syncore
```

### 3. Database Configuration

Start your MySQL server.

The backend is configured to use the following default database connection URL:

```text
jdbc:mysql://localhost:3306/connectnow_db?createDatabaseIfNotExist=true&serverTimezone=UTC
```

The database can be created automatically when the configured MySQL account has the necessary permissions.

### 4. Configure Backend Environment Variables

The backend reads its database and security configuration from environment variables.

Configure the following values in your IDE run configuration or operating system environment:

| Variable | Description |
|---|---|
| `DB_URL` | MySQL JDBC connection URL |
| `DB_USERNAME` | MySQL username |
| `DB_PASSWORD` | MySQL password |
| `JWT_SECRET` | Strong secret key used for JWT signing |
| `FRONTEND_URL` | Frontend origin, normally `http://localhost:5173` |
| `APP_UPLOAD_DIR` | Optional location for uploaded files |

Example local values:

```text
DB_URL=jdbc:mysql://localhost:3306/connectnow_db?createDatabaseIfNotExist=true&serverTimezone=UTC
DB_USERNAME=your_mysql_username
DB_PASSWORD=your_mysql_password
JWT_SECRET=your_long_random_secret
FRONTEND_URL=http://localhost:5173
APP_UPLOAD_DIR=./uploads
```

**Important:** These are configuration examples. Never commit real passwords, JWT secrets, or other credentials to GitHub.

### 5. Run the Backend

Open a terminal and navigate to the backend directory:

```bash
cd backend
```

Run the Spring Boot application using the Maven wrapper.

**Windows PowerShell:**

```powershell
.\mvnw.cmd spring-boot:run
```

The backend runs on:

```text
http://localhost:8080
```

### 6. Configure the Frontend

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Create a `.env.development` file in the frontend directory:

```env
VITE_API_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080/ws
```

Install the frontend dependencies:

```bash
npm install
```

### 7. Run the Frontend

Start the Vite development server:

```bash
npm run dev
```

Open the application in your browser:

```text
http://localhost:5173
```

The frontend and backend should now be running locally.

---

## 🔄 Real-Time Communication

Syncore uses multiple communication technologies to support its messaging and calling functionality.

### WebSocket & STOMP

WebSocket communication supports real-time application events and messaging without requiring repeated polling requests.

STOMP provides a messaging protocol over the WebSocket connection.

### WebRTC

WebRTC is used for real-time audio and video communication.

The calling interface includes microphone, speaker, camera, screen-sharing, and call-control options.

---

## 🔒 Security

Security is an important part of the Syncore application.

- JWT-based authentication.
- Spring Security integration.
- Protected backend operations.
- Authenticated user context for application operations.
- Configurable frontend origins for backend communication.
- Environment-based database and JWT configuration.

*Note: Syncore is a portfolio and demonstration project. It should not be considered a production security-certified communication service.*

---

## 📱 Responsive Design

The React frontend is designed to support different screen sizes and device layouts.

The interface has been tested at multiple viewport widths, including:

- 375px
- 430px
- 768px
- 780px

---

## 🚀 Future Improvements

Potential areas for future development include:

- Persistent cloud storage for uploaded images, videos, and files.
- Persistent cloud storage for uploaded media.
- Improved call reliability using production-ready signaling and TURN infrastructure.
- Additional notification capabilities.
- Performance and scalability improvements.
- Expanded automated testing.

---

## 👨‍💻 Developer

**Sunil J S**

BE – Computer Science and Engineering | Java Full Stack Developer

- LinkedIn: [Connect with me](https://www.linkedin.com/in/sunil-j-s-7b5435286/)
- GitHub: [View my repositories](https://github.com/Sunilgowda2003)

---

## ⭐ Support

If you find this project interesting, consider giving the repository a ⭐ on GitHub.

Your support and feedback are appreciated!

---

<div align="center">

### 💬 Syncore

**Your Space. Your People. Your Conversations.**

*Built with Java, Spring Boot, React, and a passion for full-stack development.*

</div>
