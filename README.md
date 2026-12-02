# British Auction RFQ System

An RFQ (Request for Quotation) system where suppliers compete in a **British Auction (reverse auction)**. Buyers create an RFQ, suppliers submit quotes, the lowest total price ranks L1, and bids near the end extend the auction automatically. A **forced close time** is a hard limit that no extension can cross.

## Architecture (HLD)

![HLD architecture](docs/hld-architecture.png)

## Database Schema

![Database schema](docs/db-schema.png)

Table definitions: [`backend/schema.sql`](backend/schema.sql)

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite, plain JavaScript, plain CSS, React Router |
| Backend | Node.js 22+ + Express 5 (ES modules) |
| Database | PostgreSQL, accessed with `pg` (plain SQL, no ORM) |

## Project Structure

```
backend/
├── server.js                  Express app, middleware, error handler, starts the server
├── db.js                      PostgreSQL pool, type parsers, runs schema.sql on startup
├── schema.sql                 Tables, constraints and indexes
├── routes/rfqs.js             Maps the 4 URLs to service functions
└── services/auctionService.js Business logic: ranking, triggers, extension, status, logs
frontend/
├── vite.config.js             Dev server + proxy /api → http://localhost:5000
└── src/
    ├── main.jsx, App.jsx      Entry point, sidebar layout and routes
    ├── api.js                 All calls to the backend
    ├── utils.js               Labels, formatting, countdown helper
    ├── index.css              Black-and-white theme
    └── pages/                 AuctionList, CreateRfq, AuctionDetails (with quote form)
docs/                          HLD and database schema diagrams
```
## Auction Rules

- **Status** is calculated from the times: Upcoming → Active → Closed, or Force Closed when the auction ended at the forced close time.
- **Ranking:** only each supplier's latest bid counts, sorted by total price (freight + origin + destination). Ties go to the earlier bid.
- **Revisions:** a supplier can bid again, but only lower than their current bid.
- **Extension:** if the trigger happens in the last X minutes before close, the close time moves by Y minutes, never past the forced close time.

## Setup

**1. Database**

```powershell
psql -U postgres -c "CREATE DATABASE british_auction;"
```

**2. Backend** 

```powershell
cd backend
Copy-Item .env.example .env   
npm install
npm run dev                   
```

**3. Frontend** 

```powershell
cd frontend
npm install
npm run dev                    
```

## Future Improvements

- **Authentication and roles:** login for buyers and suppliers, so a supplier is identified by account instead of name and can only edit their own quotes.
- **Real-time updates:** WebSockets instead of polling, so new bids and extensions appear instantly for everyone.
- **Notifications:** email alerts when a supplier is outbid or an auction is extended or closed.
- **Sealed bidding option:** suppliers see only their own rank, not competitors' prices.
- **Database migrations:** a migration tool instead of running `schema.sql` on startup.
- **Docker setup:** one `docker compose up` to start the database, backend and frontend.
