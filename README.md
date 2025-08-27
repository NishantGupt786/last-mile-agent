# Last Mile Agent

An autonomous AI-powered delivery coordination system that resolves complex last-mile delivery disruptions using intelligent reasoning and operational tools.

[Watch the Demo Video](./assets/demo_video.mp4)

## Overview

The Last Mile Agent is a two-tier system combining a Python-based AI agent with a Node.js server to autonomously handle delivery operations. It excels at real-time traffic analysis, complex incident resolution, multi-channel customer communication, and dynamic route optimization, ensuring efficient and reliable deliveries.

-----

## Architecture

The system's architecture is designed for scalability and modularity, consisting of two primary tiers that communicate seamlessly.

  - **Agent Tier (Python)**: A sophisticated AI agent built with `LangGraph` that uses **Google Gemini** for intelligent reasoning, planning, and executing tasks.
  - **Server Tier (Node.js)**: A Model Context Protocol (MCP) server that provides a suite of operational tools for logistics, mediation, notifications, and data generation.
  - **Communication**: The agent and server interact using the **Model Context Protocol (MCP)**, allowing for robust and stateful communication.
  - **Database**: **PostgreSQL** with **Prisma ORM** is used for robust data persistence and management.

-----

## Technology Stack & Integrations

The agent leverages a powerful set of third-party APIs and services to perform its functions:

  - **Mapping & Routing**: **Google Maps API** is used for real-time traffic analysis, route mapping, and calculating estimated delivery times.
  - **AI Reasoning & Vision**: **Google Gemini Pro & Vision API** powers the agent's core reasoning engine and enables it to analyze image data, such as photos of damaged goods, to assess incidents.
  - **Notifications**: The system supports multi-channel notifications through services like **SMTP** for email and can be extended for others like **Twilio** for SMS.
  - **File Storage**: **AWS S3** is used for securely storing evidence files, such as images uploaded during incident reports.

-----

## Features

### 🚚 Logistics Management

  - Real-time traffic analysis and route optimization.
  - Alternative route calculation using the Google Maps API.
  - Delivery time estimation, factoring in merchant preparation time.
  - Safe drop-off location suggestions.

### 🔧 Incident Resolution

  - AI-powered evidence analysis using **Google Gemini Vision** to understand images.
  - Automated refund processing based on incident severity.
  - Intelligent workflows for escalation to human agents when necessary.
  - Comprehensive incident reporting and logging for pattern analysis.

### 📱 Communication System

  - Multi-channel notifications (email, SMS, chat) to keep all parties informed.
  - Automated communication with customers, merchants, and drivers.
  - Conversation recording and audit trails for quality assurance.

### 🧪 Testing & Development

  - AI-powered generation of realistic test data.
  - Simulation of complex delivery scenarios to test agent resilience.
  - Synthetic generation of users, orders, and incidents.

-----

## Quick Start

### Prerequisites

  - Node.js 18+
  - Python 3.9+
  - PostgreSQL database
  - Google Maps API key
  - Google Gemini API key
  - AWS S3 credentials (for file storage)
  - SMTP credentials (for email notifications)

### Installation

1.  **Clone the repository**

    ```bash
    git clone https://github.com/NishantGupt786/last-mile-agent.git
    cd last-mile-agent
    ```

2.  **Set up the MCP Server**

    ```bash
    cd mcp-server
    npm install
    ```

3.  **Configure environment variables**

    ```bash
    cp .env.example .env
    # Edit .env with your API keys and database URL
    ```

4.  **Set up the database**

    ```bash
    npx prisma migrate dev
    npx prisma generate
    ```

5.  **Set up the Python agent**

    ```bash
    cd ../agent
    pip install -r requirements.txt
    ```

### Running the System

1.  **Start the MCP Server**

    ```bash
    cd mcp-server
    npm run server:dev
    ```

2.  **Run the AI Agent**

    ```bash
    cd agent
    python client.py
    ```

-----

## Environment Variables

### Required Variables

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/lastmile

# Google Services
GOOGLE_MAPS_API_KEY=your_maps_api_key
GEMINI_API_KEY=your_gemini_api_key

# AWS S3
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1
AWS_S3_BUCKET=your_bucket_name

# Email
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
```

-----

## Project Structure

```
last-mile-agent/
├── agent/                  # Python AI agent
│   ├── client.py          # MCP client and user interface
│   ├── graph.py           # LangGraph agent implementation
│   └── mcp_config.json    # MCP configuration
├── mcp-server/            # Node.js MCP server
│   ├── src/
│   │   ├── tools/         # Tool implementations (APIs for Maps, Gemini, etc.)
│   │   ├── config/        # Configuration management
│   │   ├── utils.ts       # Utility functions
│   │   └── index.ts       # Server entry point
│   ├── prisma/
│   │   └── schema.prisma  # Database schema
│   └── package.json
└── README.md
```

-----

## Usage Examples

### Resolving a Delivery Issue

```
Agent: "Customer reports damaged food delivery for order #123 with an attached photo."

Agent Reasoning and actions:
1. Analyzes the provided photo using Gemini Vision to confirm the damage.
2. Determines the severity of the incident.
3. Issues an appropriate refund automatically.
4. Notifies the customer of the resolution via email.
5. Logs the incident for future pattern analysis.
```

### Route Optimization

```
Agent: "Find an alternative route from Indiranagar to Marathahalli due to heavy traffic."

Agent Reasoning and actions:
1. Calls the Google Maps API to check current traffic conditions.
2. Calculates the fastest alternative routes available.
3. Provides a new ETA and updated navigation instructions to the driver.
4. Proactively updates the customer with the new estimated delivery time.
```

-----

## Development

### Available Scripts

**MCP Server:** (In the `mcp-server` directory)

  - `npm run server:dev`: Run the development server with hot reload.
  - `npm run server:build`: Build TypeScript to JavaScript for production.
  - `npm run server:inspect`: Debug MCP protocol communication.

**Database:** (In the `mcp-server` directory)

  - `npx prisma studio`: Open the visual database browser.
  - `npx prisma migrate dev`: Apply database migrations.

**Agent:** (In the `agent` directory)

  - `python client.py`: Start the agent conversation.

### Tool Categories

The system organizes its server-side functionality into four main tool categories that the AI agent can invoke:

1.  **Logistics Tools**: Handle traffic, routing, and delivery optimization (powered by Google Maps).
2.  **Mediation Tools**: Manage incident resolution, escalation, and evidence analysis (powered by Gemini).
3.  **Notification Tools**: Send multi-channel communications to users (powered by SMTP, etc.).
4.  **Sampling Tools**: Generate AI-powered test data for robust simulation and testing.

-----

## Contributing

1.  Fork the repository.
2.  Create a feature branch (`git checkout -b feature/AmazingFeature`).
3.  Make your changes and commit them (`git commit -m 'Add some AmazingFeature'`).
4.  Push to the branch (`git push origin feature/AmazingFeature`).
5.  Open a Pull Request.