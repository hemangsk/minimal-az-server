const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { BlobServiceClient, generateBlobSASQueryParameters, BlobSASPermissions } = require('@azure/storage-blob');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
const requiredEnvVars = ['AZURE_STORAGE_CONNECTION_STRING', 'JWT_SECRET'];
for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}

const blobServiceClient = BlobServiceClient.fromConnectionString(
  process.env.AZURE_STORAGE_CONNECTION_STRING
);
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'Azure Upload Backend'
  });
});

app.post('/auth/login', (req, res) => {
  const { userId, email } = req.body;
  
  if (!userId || !email) {
    return res.status(400).json({ error: 'userId and email required' });
  }

  const token = jwt.sign(
    { userId, email },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.json({ 
    token,
    user: { userId, email },
    expiresIn: '24h'
  });
});

app.post('/api/upload/sas-token', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.user;
    const { fileName, containerName = 'photos' } = req.body;

    if (!fileName) {
      return res.status(400).json({ error: 'fileName is required' });
    }

    const timestamp = Date.now();
    const blobName = `${userId}/${timestamp}_${fileName}`;

    const containerClient = blobServiceClient.getContainerClient(containerName);
    const sasToken = generateBlobSASQueryParameters({
      containerName,
      blobName,
      permissions: BlobSASPermissions.parse('w'),
      startsOn: new Date(),
      expiresOn: new Date(Date.now() + 60 * 60 * 1000),
    }, blobServiceClient.credential);

    const baseUrl = blobServiceClient.url.replace(/\/$/, '');
    const sasUrl = `${baseUrl}/${containerName}/${blobName}?${sasToken}`;

    console.log(`Generated SAS token for user ${userId}: ${blobName}`);

    res.json({
      sasUrl,
      blobName,
      containerName,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      uploadMethod: 'PUT'
    });

  } catch (error) {
    console.error('Error generating SAS token:', error);
    res.status(500).json({ 
      error: 'Failed to generate SAS token',
      details: error.message 
    });
  }
});

app.get('/api/upload/status/:blobName', authenticateToken, async (req, res) => {
  try {
    const { blobName } = req.params;
    const { containerName = 'photos' } = req.query;
    
    const containerClient = blobServiceClient.getContainerClient(containerName);
    const blobClient = containerClient.getBlobClient(blobName);
    
    const exists = await blobClient.exists();
    
    if (exists) {
      const properties = await blobClient.getProperties();
      res.json({
        status: 'completed',
        blobName,
        size: properties.contentLength,
        uploadedAt: properties.lastModified,
        url: blobClient.url
      });
    } else {
      res.json({
        status: 'not_found',
        blobName
      });
    }

  } catch (error) {
    console.error('Error checking upload status:', error);
    res.status(500).json({ 
      error: 'Failed to check upload status',
      details: error.message 
    });
  }
});

app.get('/api/uploads', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.user;
    const { containerName = 'photos', limit = 50 } = req.query;
    
    const containerClient = blobServiceClient.getContainerClient(containerName);
    const blobs = [];
    
    const iterator = containerClient.listBlobsFlat({
      prefix: `${userId}/`
    });
    
    let count = 0;
    for await (const blob of iterator) {
      if (count >= limit) break;
      
      blobs.push({
        name: blob.name,
        size: blob.properties.contentLength,
        uploadedAt: blob.properties.lastModified,
        url: `${containerClient.url}/${blob.name}`
      });
      count++;
    }

    res.json({
      blobs,
      count: blobs.length,
      userId
    });

  } catch (error) {
    console.error('Error listing uploads:', error);
    res.status(500).json({ 
      error: 'Failed to list uploads',
      details: error.message 
    });
  }
});

app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ 
    error: 'Internal server error',
    details: error.message 
  });
});

app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.listen(PORT, () => {
  console.log(`Azure Upload Backend running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Auth endpoint: http://localhost:${PORT}/auth/login`);
  console.log(`SAS token endpoint: http://localhost:${PORT}/api/upload/sas-token`);
});

module.exports = app;
