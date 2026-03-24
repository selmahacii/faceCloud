# FaceCloud Architecture & Workflows

##  System Architecture

```mermaid
graph TD
    User((User))
    
    subgraph Frontend [Next.js Web App - Port 3000]
        UI[React Components - shadcn/ui]
        Hooks[Custom Hooks: useFaceMesh, usePointCloud, useWebSocket]
        Store[Zustand Auth Store]
        ThreeJS[Three.js Point Cloud Renderer]
    end
    
    subgraph Backend [Next.js API & Services]
        AuthAPI[Auth API - JWT/Bcrypt]
        SessionAPI[Recording Session Management]
        ExportAPI[Cloud Export: JSON, CSV, PLY]
        Prisma[Prisma ORM]
    end
    
    subgraph Realtime [Room Service - Port 3003]
        SocketServer[Node.js Socket.io Server]
        RoomLogic[Room & Member Management]
    end
    
    Database[(SQLite Database)]
    
    User <--> UI
    UI <--> Hooks
    Hooks <--> AuthAPI
    Hooks <--> SessionAPI
    Hooks <--> ExportAPI
    Hooks <--> SocketServer
    
    AuthAPI <--> Prisma
    SessionAPI <--> Prisma
    ExportAPI <--> Prisma
    Prisma <--> Database
    SocketServer <--> RoomLogic
```

##  Database Schema (Prisma)

```mermaid
erDiagram
    USER ||--o{ RECORDING_SESSION : owns
    RECORDING_SESSION ||--o{ FRAME_DATA : contains
    
    USER {
        string id PK
        string email UK
        string username UK
        string hashedPassword
        boolean isActive
        datetime createdAt
    }
    
    RECORDING_SESSION {
        string id PK
        string userId FK
        string title
        int frameCount
        int durationMs
        float fps
        boolean isPublic
        datetime createdAt
    }
    
    FRAME_DATA {
        string id PK
        string sessionId FK
        int frameIndex
        int timestampMs
        string landmarks "JSON Data"
    }
```

##  Real-time Communication Flow

```mermaid
sequenceDiagram
    participant C1 as Client A
    participant S as Room Service (WS)
    participant C2 as Client B
    
    Note over C1, C2: WebSocket Connection Established
    
    C1->>S: join { roomId: "ROOM1", userId: "A", username: "Alice" }
    S-->>C1: room-state { members: [] }
    
    C2->>S: join { roomId: "ROOM1", userId: "B", username: "Bob" }
    S-->>C2: room-state { members: [{ userId: "A", ... }] }
    S-->>C1: user-joined { userId: "B", username: "Bob" }
    
    Loop Every 50ms (Capture & Stream)
        C1->>S: frame { landmarks: [...], timestamp: 123 }
        S-->>C2: frame { userId: "A", landmarks: [...], timestamp: 123 }
        
        C2->>S: frame { landmarks: [...], timestamp: 125 }
        S-->>C1: frame { userId: "B", landmarks: [...], timestamp: 125 }
    end
    
    C2->>S: leave
    S-->>C1: user-left { userId: "B" }
```

##  Core Workflows

### 1. Face Capture & 3D Visualization
1. **Camera Initialization**: Access webcam via `navigator.mediaDevices.getUserMedia`.
2. **Landmark Extraction**: Process video frames through `MediaPipe Face Mesh` to get 468 3D landmarks.
3. **Point Cloud Rendering**: Pass landmarks to `Three.js` BufferGeometry and update vertex positions in real-time.
4. **Environment Sync**: Apply current visualization mode (Scatter, Wire, Depth).

### 2. Session Recording & Storage
1. **Start Trigger**: Initialize locally stored frame array and start high-resolution timer.
2. **Buffer Accumulation**: On every processed frame, stringify landmark data and push to buffer.
3. **End Trigger**: Stop timer and calculate final metadata (FPS, Duration).
4. **Persistence**: Send batch of frames to `/api/sessions` where Prisma saves to SQLite.

### 3. Data Export Workflow
1. **Request**: User selects a session and format (JSON, CSV, PLY).
2. **Serialization**: Server retrieves all `FrameData` for the session.
3. **Conversion**:
    - **JSON**: Raw structured data.
    - **CSV**: Tabular landmark coordinates.
    - **PLY**: Generate 3D point cloud file format for external software (Blender, MeshLab).
4. **Delivery**: Binary stream sent to client for browser download.

---

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

Copyright © 2026 **Selma Haci Développement**

