# Multi-Version Wiki System with Optimistic Concurrency Control (OCC)

An enterprise-grade, high-performance Wiki API backend engine featuring schema migration architectures, advanced MongoDB data aggregation frameworks, full-text ranking searches, and strict transactional data safety guarantees through **Optimistic Concurrency Control (OCC)**.

---

## 🚀 Core Architecture Features

- **Atomic Optimistic Concurrency Control (OCC):** Guarantees zero write-collision histories using atomic version-fencing checks via `findOneAndUpdate` and `$inc` operators.
- **Dynamic Data Aggregation Matrices:** Computes heavy-set intersections (Tag Co-occurrences) and page modification history velocity metrics instantly using the MongoDB Aggregation framework.
- **Dual-Tier Adaptive Schema Migration:** Features both an automated asynchronous multi-document bulk migration worker script and a resilient on-read lazy interceptor layout for legacy author profiles.
- **High-Relevance Context Search:** Full-text context indexing equipped with text-score weighting arrays and dynamic sub-tag query array cross-filtering maps.

---

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js v18+ |
| Framework | Express.js (REST API) |
| Database | MongoDB v6.0+ |
| ORM | Mongoose |
| Containerization | Docker & Docker Compose |

---

## 📂 Project Structure

```
├── config/
│   └── db.js                      # MongoDB Mongoose Client Pool Factory
├── controllers/
│   └── documentController.js      # Core Transactional API Handlers & Pipelines
├── models/
│   └── Document.js                # Specialized Data Constraints & Text Index Schema
├── routes/
│   └── documentRoutes.js          # Express API Endpoint Route Configurations
├── scripts/
│   └── migrate_author_schema.js   # Background Schema Modernization Worker Script
├── .gitignore
├── docker-compose.yml             # Infrastructure Stack Orchestration Layout
├── Dockerfile                     # Multi-Stage Build Compilations Vector
├── package.json                   # Dependency Manifest
└── server.js                      # Application Entry Point
```

---

## ⚙️ Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/sai1432-ss/mongoDB_Concurrency
cd mongoDB_Concurrency
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/wiki_db
```

### 3. Start with Docker

```bash
# Bring up database and backend layers
docker-compose up -d --build

# Verify containers are healthy
docker-compose ps
```

---

## 📡 API Reference

### Document Management

| Method | Endpoint | Description | Payload |
|---|---|---|---|
| `POST` | `/api/documents` | Create Document | Requires `title`, `content`, `authorName`, `authorEmail`. Returns Version 1 record. |
| `GET` | `/api/documents/:slug` | Read Document | Fetches by slug. Activates lazy schema interceptor for stale author structures. |
| `PUT` | `/api/documents/:slug` | Atomic OCC Update | Requires client model `version`. Returns `409 Conflict` on concurrent write collision. |
| `DELETE` | `/api/documents/:slug` | Delete Document | Removes target resource from the database. |

### Search & Analytics

#### Full-Text Search

```
GET /api/documents/search?q=<query>&tags=<comma_separated_tags>
```

Sorts results by `$meta: "textScore"` weighting and enforces tag intersection filters.

#### Top Edited Pages

```
GET /api/analytics/most-edited
```

Evaluates `revision_history` array size per document and returns the top 10 most-edited entries.

#### Tag Co-occurrence Matrix

```
GET /api/analytics/tag-cooccurrence
```

Computes sub-tag pairing counts across overlapping document spaces, sorted by frequency descending.

---

## 🛠️ Schema Migration Script

To run bulk schema migrations independently of the active server:

```bash
node scripts/migrate_author_schema.js
```