# Azure Upload Backend for Capacitor Camera Multi-Capture

Minimal Node.js backend service for generating Azure Blob Storage SAS tokens to enable secure background uploads from the capacitor-camera-multicapture plugin.

## Overview

This backend service provides JWT authentication and Azure SAS token generation for secure image uploads. It integrates with the capacitor-camera-multicapture plugin's background upload functionality.

## Prerequisites

- Node.js 16+
- Azure Storage Account
- Azure Blob Storage container named "photos"

## Quick Start

### 1. Installation

```bash
git clone https://github.com/hemangsk/minimal-az-server.git
cd minimal-az-server
npm install
```

### 2. Azure Setup

#### 2.1 Create Storage Account
1. Go to [Azure Portal](https://portal.azure.com)
2. Click "Create a resource" → "Storage" → "Storage account"
3. Fill required fields:
   - **Subscription**: Select your subscription
   - **Resource group**: Create new or select existing
   - **Storage account name**: Choose unique name (lowercase, no spaces)
   - **Region**: Select closest region
   - **Performance**: Standard
   - **Redundancy**: LRS (Locally-redundant storage)
4. Click "Review + create" → "Create"

#### 2.2 Get Connection String
1. Navigate to your storage account
2. Go to "Security + networking" → "Access keys"
3. Click "Show keys" next to Key 1
4. Copy the "Connection string" value

#### 2.3 Create Container
1. In storage account, go to "Data storage" → "Containers"
2. Click "+ Container"
3. Set name as "photos"
4. Set "Public access level" to "Private (no anonymous access)"
5. Click "Create"

### 3. Environment Configuration

Copy the environment template:
```bash
cp env.example .env
```

Edit `.env` with your Azure credentials:
```env
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;AccountName=yourstorageaccount;AccountKey=youraccountkey;EndpointSuffix=core.windows.net
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
PORT=3000
```

### 4. Start Server

```bash
npm start
```

Server runs on http://localhost:3000

## API Endpoints

### Authentication
- `POST /auth/login` - Generate JWT token
- `GET /health` - Health check

### Upload Management
- `POST /api/upload/sas-token` - Generate SAS token for upload
- `GET /api/upload/status/:blobName` - Check upload status
- `GET /api/uploads` - List user uploads

## Network Configuration

### Development with ngrok (Recommended)

1. Install ngrok: `npm install -g ngrok`
2. Start your backend: `npm start`
3. In another terminal: `ngrok http 3000`
4. Copy the ngrok HTTPS URL (e.g., `https://abc123.ngrok.io`)
5. Configure in your Capacitor app:

#### Option A: Environment Configuration
Create `src/environments/environment.ts`:
```typescript
export const environment = {
  production: false,
  backendUrl: 'https://abc123.ngrok.io'
};
```

#### Option B: App Settings/Config
Create `src/app/config/app-config.ts`:
```typescript
export const AppConfig = {
  backendUrl: 'https://abc123.ngrok.io'
};
```

#### Usage in Service
```typescript
import { environment } from '../environments/environment';

await this.uploadService.initialize({
  backendUrl: environment.backendUrl,
  userId: 'user123',
  email: 'user@example.com'
});
```
