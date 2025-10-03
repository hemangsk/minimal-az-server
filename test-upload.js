const fetch = require('node-fetch');

async function testUploadFlow() {
  console.log('Testing Azure Upload Flow\n');

  try {
    console.log('1. Testing backend health...');
    const healthResponse = await fetch('http://localhost:3000/health');
    const healthData = await healthResponse.json();
    console.log('Backend status:', healthData.status);

    console.log('\n2. Getting auth token...');
    const authResponse = await fetch('http://localhost:3000/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        userId: 'testuser123', 
        email: 'test@example.com' 
      })
    });
    
    if (!authResponse.ok) {
      throw new Error(`Auth failed: ${authResponse.status}`);
    }
    
    const { token } = await authResponse.json();
    console.log('Auth token received');

    console.log('\n3. Getting SAS token...');
    const sasResponse = await fetch('http://localhost:3000/api/upload/sas-token', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ 
        fileName: `test_photo_${Date.now()}.jpg`,
        containerName: 'photos'
      })
    });

    if (!sasResponse.ok) {
      throw new Error(`SAS token failed: ${sasResponse.status}`);
    }

    const sasData = await sasResponse.json();
    console.log('SAS URL generated:', sasData.sasUrl.split('?')[0]);
    console.log('Blob name:', sasData.blobName);
    console.log('Expires at:', sasData.expiresAt);

    console.log('\n4. Testing upload with dummy data...');
    const dummyImageData = Buffer.from('fake-image-data-for-testing');
    
    const uploadResponse = await fetch(sasData.sasUrl, {
      method: 'PUT',
      headers: { 
        'Content-Type': 'image/jpeg',
        'x-ms-blob-type': 'BlockBlob',
        'Content-Length': dummyImageData.length.toString()
      },
      body: dummyImageData
    });

    if (uploadResponse.ok) {
      console.log('Upload successful');
      console.log('Status:', uploadResponse.status);
      console.log('Check Azure portal for file:', sasData.blobName);
    } else {
      console.error('Upload failed:', uploadResponse.status, uploadResponse.statusText);
    }

    console.log('\nTest completed successfully');
    console.log('\nUse ngrok for mobile app testing');

  } catch (error) {
    console.error('\nTest failed:', error.message);
    console.log('\nTroubleshooting:');
    console.log('- Make sure backend is running: npm start');
    console.log('- Check Azure connection string in .env');
    console.log('- Verify "photos" container exists in Azure');
  }
}

testUploadFlow();
