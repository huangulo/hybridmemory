# Hybrid Memory System

A dual-layer memory system for AI Agents, combining structured facts (SQLite) with semantic understanding (LanceDB/Vector).

## Architecture

- **Core:** Node.js scripts for Ingestion, Retrieval, and Maintenance.
- **Dashboard:** A web interface to view and manage memories.
- **API:** Simple Express API to expose memory data.

## Directory Structure

- `core/`: The brain. Scripts running on the Agent server.
- `dashboard/`: The face. Express app running on the visualization server.

## Setup (Dashboard)

1. `cd dashboard`
2. `npm install`
3. Copy `.env.example` to `.env` and configure.
4. `node server.js`

## Setup (Core)

1. Ensure Node.js is installed.
2. Configure `memory-config.js` (if applicable) or environment variables.
3. Run ingestion scripts via Cron or Agent triggers.
